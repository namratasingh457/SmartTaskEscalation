import { NotificationService } from '../../src/backend/notification/notification.service';

// ─── Mocks ────────────────────────────────────────────────────

const mockDb = { query: jest.fn() };
const mockSqs = { send: jest.fn() };
const mockSes = { send: jest.fn() };
const mockAuditService = { log: jest.fn() };

// Prevent missing env var errors during construction
process.env.SQS_NOTIFICATION_QUEUE_URL = 'https://sqs.us-east-1.amazonaws.com/123456/test-queue';
process.env.SES_SENDER_EMAIL = 'noreply@example.com';

function makeService(): NotificationService {
  return new NotificationService(
    mockDb as any,
    mockSqs as any,
    mockSes as any,
    mockAuditService as any,
  );
}

// ─── Test Suite ───────────────────────────────────────────────

describe('NotificationService', () => {
  let service: NotificationService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = makeService();
  });

  // ─── queueNotification ───────────────────────────────────────

  describe('queueNotification', () => {
    const payload = {
      recipientId: 'user-001',
      channel: 'email' as const,
      subject: '[Escalation L1] Task overdue: Fix login bug',
      body: 'Task overdue by 48 hours',
      taskId: 'task-001',
      escalationId: 'esc-001',
    };

    it('should insert a pending notification record and publish to SQS', async () => {
      // Arrange
      mockDb.query.mockResolvedValueOnce({ rows: [] });
      mockSqs.send.mockResolvedValueOnce({ MessageId: 'msg-001' });

      // Act
      const notificationId = await service.queueNotification(payload);

      // Assert
      expect(notificationId).toBeTruthy();
      expect(mockDb.query).toHaveBeenCalledWith(
        expect.stringContaining("INSERT INTO notifications"),
        expect.arrayContaining([payload.escalationId, payload.recipientId, payload.channel]),
      );
      expect(mockSqs.send).toHaveBeenCalledTimes(1);
    });

    it('should use escalationId as SQS message group and deduplication ID', async () => {
      // Arrange
      mockDb.query.mockResolvedValueOnce({ rows: [] });
      mockSqs.send.mockResolvedValueOnce({});

      // Act
      await service.queueNotification(payload);

      // Assert
      const sqsInput = mockSqs.send.mock.calls[0][0].input;
      expect(sqsInput.MessageGroupId).toBe('esc-001');
      expect(sqsInput.MessageDeduplicationId).toBe('esc-001:email');
    });

    it('should persist the notification record before publishing to SQS', async () => {
      // Arrange — track call order
      const callOrder: string[] = [];
      mockDb.query.mockImplementation(() => { callOrder.push('db'); return Promise.resolve({ rows: [] }); });
      mockSqs.send.mockImplementation(() => { callOrder.push('sqs'); return Promise.resolve({}); });

      // Act
      await service.queueNotification(payload);

      // Assert — DB write must come before SQS publish
      expect(callOrder).toEqual(['db', 'sqs']);
    });
  });

  // ─── processNotification ─────────────────────────────────────

  describe('processNotification', () => {
    const emailPayload = {
      recipientId: 'user-001',
      channel: 'email' as const,
      subject: 'Escalation Alert',
      body: 'Your task is overdue',
      taskId: 'task-001',
      escalationId: 'esc-001',
    };

    it('should send email, update status to sent, and audit log on success', async () => {
      // Arrange
      mockDb.query
        .mockResolvedValueOnce({ rows: [{ email: 'user@example.com' }] })  // resolveEmailAddress
        .mockResolvedValueOnce({ rows: [] });                               // UPDATE status = 'sent'
      mockSes.send.mockResolvedValueOnce({ MessageId: 'ses-msg-001' });

      // Act
      await service.processNotification('notif-001', emailPayload);

      // Assert
      expect(mockSes.send).toHaveBeenCalledTimes(1);
      expect(mockDb.query).toHaveBeenCalledWith(
        expect.stringContaining("status = 'sent'"),
        expect.arrayContaining(['notif-001']),
      );
      expect(mockAuditService.log).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'notification.sent' }),
      );
    });

    it('should mark notification as failed and audit log on SES error', async () => {
      // Arrange
      mockDb.query.mockResolvedValueOnce({ rows: [{ email: 'user@example.com' }] });
      mockSes.send.mockRejectedValueOnce(new Error('SES throttling'));
      mockDb.query.mockResolvedValueOnce({ rows: [] }); // UPDATE status = 'failed'

      // Act & Assert
      await expect(service.processNotification('notif-001', emailPayload)).rejects.toThrow(
        'SES throttling',
      );
      expect(mockDb.query).toHaveBeenCalledWith(
        expect.stringContaining("status = 'failed'"),
        expect.arrayContaining(['notif-001']),
      );
      expect(mockAuditService.log).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'notification.failed' }),
      );
    });

    it('should throw UNSUPPORTED_CHANNEL for unknown notification channels', async () => {
      // Arrange
      const badPayload = { ...emailPayload, channel: 'sms' as any };

      // Act & Assert
      await expect(service.processNotification('notif-001', badPayload)).rejects.toThrow(
        'UNSUPPORTED_CHANNEL',
      );
    });

    it('should create in_app notification record for in_app channel', async () => {
      // Arrange
      const inAppPayload = { ...emailPayload, channel: 'in_app' as const };
      mockDb.query
        .mockResolvedValueOnce({ rows: [] })  // INSERT in_app_notifications
        .mockResolvedValueOnce({ rows: [] }); // UPDATE status = 'sent'

      // Act
      await service.processNotification('notif-001', inAppPayload);

      // Assert
      expect(mockDb.query).toHaveBeenCalledWith(
        expect.stringContaining('INSERT INTO in_app_notifications'),
        expect.arrayContaining([inAppPayload.recipientId]),
      );
    });

    it('should throw EMAIL_NOT_FOUND when user has no email address', async () => {
      // Arrange
      mockDb.query.mockResolvedValueOnce({ rows: [] }); // no email found

      // Act & Assert
      await expect(service.processNotification('notif-001', emailPayload)).rejects.toThrow(
        'EMAIL_NOT_FOUND',
      );
    });

    it('should deliver webhook notification and update status to sent', async () => {
      // Arrange
      const webhookPayload = { ...emailPayload, channel: 'webhook' as const };
      const mockFetch = jest.fn().mockResolvedValue({ ok: true });
      global.fetch = mockFetch;

      mockDb.query
        .mockResolvedValueOnce({ rows: [{ webhookUrl: 'https://hooks.example.com/notify' }] })
        .mockResolvedValueOnce({ rows: [] }); // UPDATE status = 'sent'

      // Act
      await service.processNotification('notif-001', webhookPayload);

      // Assert
      expect(mockFetch).toHaveBeenCalledWith(
        'https://hooks.example.com/notify',
        expect.objectContaining({ method: 'POST' }),
      );
      expect(mockDb.query).toHaveBeenCalledWith(
        expect.stringContaining("status = 'sent'"),
        expect.arrayContaining(['notif-001']),
      );
    });

    it('should throw WEBHOOK_FAILED when the webhook endpoint returns a non-ok status', async () => {
      // Arrange
      const webhookPayload = { ...emailPayload, channel: 'webhook' as const };
      global.fetch = jest.fn().mockResolvedValue({ ok: false, status: 503 });
      mockDb.query
        .mockResolvedValueOnce({ rows: [{ webhookUrl: 'https://hooks.example.com/notify' }] })
        .mockResolvedValueOnce({ rows: [] }); // UPDATE status = 'failed'

      // Act & Assert
      await expect(service.processNotification('notif-001', webhookPayload)).rejects.toThrow(
        'WEBHOOK_FAILED',
      );
      expect(mockAuditService.log).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'notification.failed' }),
      );
    });

    it('should throw WEBHOOK_NOT_CONFIGURED when user has no webhook URL set', async () => {
      // Arrange
      const webhookPayload = { ...emailPayload, channel: 'webhook' as const };
      mockDb.query.mockResolvedValueOnce({ rows: [{ webhookUrl: null }] }); // no webhook URL

      // Act & Assert
      await expect(service.processNotification('notif-001', webhookPayload)).rejects.toThrow(
        'WEBHOOK_NOT_CONFIGURED',
      );
    });
  });

  // ─── constructor ─────────────────────────────────────────────

  describe('constructor', () => {
    it('should throw when SQS_NOTIFICATION_QUEUE_URL env var is not set', () => {
      // Arrange
      const saved = process.env.SQS_NOTIFICATION_QUEUE_URL;
      delete process.env.SQS_NOTIFICATION_QUEUE_URL;

      // Act & Assert
      expect(
        () => new NotificationService(mockDb as any, mockSqs as any, mockSes as any, mockAuditService as any),
      ).toThrow('SQS_NOTIFICATION_QUEUE_URL');

      // Restore
      process.env.SQS_NOTIFICATION_QUEUE_URL = saved;
    });
  });
});
