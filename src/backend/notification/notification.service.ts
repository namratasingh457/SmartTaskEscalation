import { SQSClient, SendMessageCommand } from '@aws-sdk/client-sqs';
import { SESClient, SendEmailCommand } from '@aws-sdk/client-ses';
import { Pool } from 'pg';
import { v4 as uuidv4 } from 'uuid';
import { NotificationPayload, NotificationChannel } from '../types/index';
import { AuditService } from '../audit/audit.service';

/**
 * NotificationService handles delivery of escalation notifications across
 * multiple channels: email (AWS SES), in-app (database record), and webhook.
 *
 * All notifications are queued via AWS SQS to decouple delivery from the
 * API request lifecycle. A separate SQS consumer processes the queue.
 */
export class NotificationService {
  private readonly sqsQueueUrl: string;

  constructor(
    private readonly db: Pool,
    private readonly sqs: SQSClient,
    private readonly ses: SESClient,
    private readonly auditService: AuditService,
  ) {
    // SQS queue URL is required — fail fast at construction time
    const queueUrl = process.env.SQS_NOTIFICATION_QUEUE_URL;
    if (!queueUrl) {
      throw new Error('SQS_NOTIFICATION_QUEUE_URL environment variable is not set');
    }
    this.sqsQueueUrl = queueUrl;
  }

  /**
   * Queues a notification for async delivery via AWS SQS.
   * Creates a pending notification record in the database before queuing,
   * ensuring the notification is tracked even if SQS delivery is delayed.
   *
   * @param payload - Notification content and routing information
   * @returns The ID of the created notification record
   */
  async queueNotification(payload: NotificationPayload): Promise<string> {
    const notificationId = uuidv4();

    // Persist pending record first — this ensures we don't lose track of notifications
    // if the SQS publish succeeds but the DB write fails (idempotency handled by notificationId)
    await this.db.query(
      `INSERT INTO notifications (id, escalation_id, recipient_id, channel, status, created_at)
       VALUES ($1, $2, $3, $4, 'pending', NOW())`,
      [notificationId, payload.escalationId, payload.recipientId, payload.channel],
    );

    await this.sqs.send(
      new SendMessageCommand({
        QueueUrl: this.sqsQueueUrl,
        MessageBody: JSON.stringify({ notificationId, ...payload }),
        // Use escalationId as deduplication key to prevent duplicate SQS messages
        MessageGroupId: payload.escalationId,
        MessageDeduplicationId: `${payload.escalationId}:${payload.channel}`,
      }),
    );

    return notificationId;
  }

  /**
   * Processes a notification pulled from the SQS queue.
   * Routes to the correct delivery method based on the channel type,
   * then updates the notification status and writes an audit entry.
   *
   * @param notificationId - The ID of the pending notification record
   * @param payload - Notification content and channel routing
   */
  async processNotification(notificationId: string, payload: NotificationPayload): Promise<void> {
    try {
      await this.deliverByChannel(payload);

      await this.db.query(
        `UPDATE notifications SET status = 'sent', sent_at = NOW() WHERE id = $1`,
        [notificationId],
      );

      await this.auditService.log({
        entityType: 'notification',
        entityId: notificationId,
        action: 'notification.sent',
        performedBy: 'system',
        metadata: { channel: payload.channel, recipientId: payload.recipientId },
      });
    } catch (error) {
      // Mark as failed and log — the SQS consumer will retry based on visibility timeout
      await this.db.query(
        `UPDATE notifications SET status = 'failed' WHERE id = $1`,
        [notificationId],
      );

      await this.auditService.log({
        entityType: 'notification',
        entityId: notificationId,
        action: 'notification.failed',
        performedBy: 'system',
        metadata: {
          channel: payload.channel,
          error: error instanceof Error ? error.message : 'Unknown error',
        },
      });

      throw error;
    }
  }

  /**
   * Routes the notification payload to the appropriate delivery channel.
   * Supported channels: email, in_app, webhook.
   *
   * @param payload - Notification routing and content data
   */
  private async deliverByChannel(payload: NotificationPayload): Promise<void> {
    const deliveryMap: Record<NotificationChannel, () => Promise<void>> = {
      email: () => this.sendEmail(payload),
      in_app: () => this.sendInAppNotification(payload),
      webhook: () => this.sendWebhook(payload),
    };

    const deliver = deliveryMap[payload.channel];
    if (!deliver) {
      throw new Error(`UNSUPPORTED_CHANNEL: '${payload.channel}' is not a valid notification channel`);
    }

    await deliver();
  }

  /**
   * Sends an email notification via AWS SES.
   * The sender address must be a verified SES identity.
   *
   * @param payload - Notification content including subject and body
   */
  private async sendEmail(payload: NotificationPayload): Promise<void> {
    const senderAddress = process.env.SES_SENDER_EMAIL;
    if (!senderAddress) {
      throw new Error('SES_SENDER_EMAIL environment variable is not set');
    }

    const recipientEmail = await this.resolveEmailAddress(payload.recipientId);

    await this.ses.send(
      new SendEmailCommand({
        Source: senderAddress,
        Destination: { ToAddresses: [recipientEmail] },
        Message: {
          Subject: { Data: payload.subject, Charset: 'UTF-8' },
          Body: { Text: { Data: payload.body, Charset: 'UTF-8' } },
        },
      }),
    );
  }

  /**
   * Creates an in-app notification record visible in the user's notification centre.
   *
   * @param payload - Notification content for display in the frontend
   */
  private async sendInAppNotification(payload: NotificationPayload): Promise<void> {
    await this.db.query(
      `INSERT INTO in_app_notifications
         (id, user_id, title, body, escalation_id, is_read, created_at)
       VALUES ($1, $2, $3, $4, $5, FALSE, NOW())`,
      [uuidv4(), payload.recipientId, payload.subject, payload.body, payload.escalationId],
    );
  }

  /**
   * Delivers a notification payload to a configured external webhook URL.
   * Uses the native fetch API (Node.js 18+).
   *
   * @param payload - Notification content to serialize as JSON POST body
   */
  private async sendWebhook(payload: NotificationPayload): Promise<void> {
    const webhookUrl = await this.resolveWebhookUrl(payload.recipientId);

    const response = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      throw new Error(`WEBHOOK_FAILED: HTTP ${response.status} from webhook endpoint`);
    }
  }

  // ─── Private helpers ────────────────────────────────────────

  private async resolveEmailAddress(userId: string): Promise<string> {
    const result = await this.db.query<{ email: string }>(
      `SELECT email FROM users WHERE id = $1`,
      [userId],
    );
    if (!result.rows[0]) {
      throw new Error(`EMAIL_NOT_FOUND: No email address found for user ${userId}`);
    }
    return result.rows[0].email;
  }

  private async resolveWebhookUrl(userId: string): Promise<string> {
    const result = await this.db.query<{ webhookUrl: string }>(
      `SELECT webhook_url AS "webhookUrl" FROM user_preferences WHERE user_id = $1`,
      [userId],
    );
    if (!result.rows[0]?.webhookUrl) {
      throw new Error(`WEBHOOK_NOT_CONFIGURED: No webhook URL configured for user ${userId}`);
    }
    return result.rows[0].webhookUrl;
  }
}
