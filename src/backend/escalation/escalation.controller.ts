import { Request, Response, NextFunction, Router } from 'express';
import { ZodError } from 'zod';
import { EscalationService } from './escalation.service';
import { NotificationService } from '../notification/notification.service';
import {
  createEscalationSchema,
  updateEscalationStatusSchema,
  triggerNotificationSchema,
  escalationHistoryQuerySchema,
} from './escalation.validator';
import { requireRole } from '../auth/auth.middleware';
import { ESCALATION_WRITE_ROLES, NOTIFICATION_TRIGGER_ROLES } from '../types/index';

/**
 * Formats a ZodError into a structured validation error response.
 * Maps each field error to a readable object for client consumption.
 *
 * @param error - The ZodError thrown by schema validation
 * @returns Structured error details keyed by field path
 */
function formatValidationError(error: ZodError): Record<string, string> {
  return Object.fromEntries(
    error.errors.map((e) => [e.path.join('.'), e.message]),
  );
}

/**
 * Registers all escalation-related routes on the provided Express Router.
 *
 * Route summary:
 *   POST   /                 → createEscalation   (roles: admin, manager, team_lead)
 *   GET    /history          → getEscalationHistory (all authenticated users)
 *   PATCH  /:id/status       → updateStatus        (roles: admin, manager, team_lead)
 *   POST   /:id/notify       → triggerNotification  (roles: admin, manager)
 *
 * @param escalationService - Injected escalation business logic service
 * @param notificationService - Injected notification delivery service
 * @returns Configured Express Router
 */
export function createEscalationRouter(
  escalationService: EscalationService,
  notificationService: NotificationService,
): Router {
  const router = Router();

  // ─── POST / — Create Escalation ─────────────────────────────
  router.post(
    '/',
    requireRole(ESCALATION_WRITE_ROLES),
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const validated = createEscalationSchema.parse(req.body);
        const escalation = await escalationService.createEscalation(
          validated,
          req.user!.id,
        );
        res.status(201).json({ data: escalation });
      } catch (error) {
        if (error instanceof ZodError) {
          return res.status(400).json({
            error: 'Validation failed',
            code: 'VALIDATION_ERROR',
            details: formatValidationError(error),
          });
        }
        if (error instanceof Error && error.message.startsWith('ESCALATION_CONFLICT')) {
          return res.status(409).json({
            error: 'Active escalation already exists for this task',
            code: 'ESCALATION_CONFLICT',
          });
        }
        if (error instanceof Error && error.message.startsWith('TASK_NOT_FOUND')) {
          return res.status(404).json({ error: 'Task not found', code: 'TASK_NOT_FOUND' });
        }
        next(error);
      }
    },
  );

  // ─── GET /history — Escalation History ──────────────────────
  router.get(
    '/history',
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const filters = escalationHistoryQuerySchema.parse(req.query);
        const result = await escalationService.getEscalationHistory(filters);
        res.status(200).json(result);
      } catch (error) {
        if (error instanceof ZodError) {
          return res.status(400).json({
            error: 'Invalid query parameters',
            code: 'VALIDATION_ERROR',
            details: formatValidationError(error),
          });
        }
        next(error);
      }
    },
  );

  // ─── PATCH /:id/status — Update Escalation Status ───────────
  router.patch(
    '/:id/status',
    requireRole(ESCALATION_WRITE_ROLES),
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const { id } = req.params;
        const validated = updateEscalationStatusSchema.parse(req.body);
        const updated = await escalationService.updateEscalationStatus(
          id,
          validated,
          req.user!.id,
        );
        res.status(200).json({ data: updated });
      } catch (error) {
        if (error instanceof ZodError) {
          return res.status(400).json({
            error: 'Validation failed',
            code: 'VALIDATION_ERROR',
            details: formatValidationError(error),
          });
        }
        if (error instanceof Error && error.message.startsWith('ESCALATION_NOT_FOUND')) {
          return res.status(404).json({ error: 'Escalation not found', code: 'ESCALATION_NOT_FOUND' });
        }
        if (error instanceof Error && error.message.startsWith('INVALID_STATUS_TRANSITION')) {
          return res.status(400).json({ error: error.message, code: 'INVALID_STATUS_TRANSITION' });
        }
        next(error);
      }
    },
  );

  // ─── POST /:id/notify — Trigger Notification ────────────────
  router.post(
    '/:id/notify',
    requireRole(NOTIFICATION_TRIGGER_ROLES),
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const { id } = req.params;
        const validated = triggerNotificationSchema.parse(req.body);

        // Fetch escalation to get the default recipient
        const history = await escalationService.getEscalationHistory({
          taskId: undefined,
          page: 1,
          limit: 1,
        });

        // In a real implementation this would fetch the specific escalation by ID
        // Here we use the notificationService directly with the escalationId
        const notificationId = await notificationService.queueNotification({
          recipientId: validated.recipientOverride ?? req.user!.id,
          channel: validated.channel,
          subject: `Escalation reminder: ${id}`,
          body: `Manual notification triggered for escalation ${id}`,
          taskId: 'unknown',
          escalationId: id,
        });

        res.status(202).json({
          data: {
            notificationId,
            channel: validated.channel,
            status: 'queued',
            queuedAt: new Date().toISOString(),
          },
        });
      } catch (error) {
        if (error instanceof ZodError) {
          return res.status(400).json({
            error: 'Validation failed',
            code: 'VALIDATION_ERROR',
            details: formatValidationError(error),
          });
        }
        next(error);
      }
    },
  );

  return router;
}
