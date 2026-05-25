import { z } from 'zod';
import { EscalationLevel, EscalationStatus } from '../types/index';

const escalationLevels: [EscalationLevel, ...EscalationLevel[]] = ['L1', 'L2', 'L3'];
const escalationStatuses: [EscalationStatus, ...EscalationStatus[]] = [
  'open', 'acknowledged', 'resolved', 'closed',
];

/**
 * Zod schema for validating the Create Escalation request body.
 * Applied by the controller before passing data to the service layer.
 */
export const createEscalationSchema = z.object({
  taskId: z
    .string({ required_error: 'taskId is required' })
    .uuid({ message: 'taskId must be a valid UUID' }),

  reason: z
    .string({ required_error: 'reason is required' })
    .min(10, { message: 'reason must be at least 10 characters' })
    .max(500, { message: 'reason must not exceed 500 characters' })
    .trim(),

  level: z.enum(escalationLevels, {
    errorMap: () => ({ message: `level must be one of: ${escalationLevels.join(', ')}` }),
  }),

  escalatedToId: z
    .string()
    .uuid({ message: 'escalatedToId must be a valid UUID' })
    .optional(),
});

/**
 * Zod schema for validating the Update Escalation Status request body.
 */
export const updateEscalationStatusSchema = z.object({
  status: z.enum(escalationStatuses, {
    errorMap: () => ({ message: `status must be one of: ${escalationStatuses.join(', ')}` }),
  }),

  resolutionNote: z
    .string()
    .max(500, { message: 'resolutionNote must not exceed 500 characters' })
    .trim()
    .optional(),
});

/**
 * Zod schema for validating the Trigger Notification request body.
 */
export const triggerNotificationSchema = z.object({
  channel: z.enum(['email', 'in_app', 'webhook'] as const, {
    errorMap: () => ({ message: "channel must be one of: 'email', 'in_app', 'webhook'" }),
  }),

  recipientOverride: z
    .string()
    .uuid({ message: 'recipientOverride must be a valid UUID' })
    .optional(),
});

/**
 * Zod schema for validating escalation history query parameters.
 */
export const escalationHistoryQuerySchema = z.object({
  page: z
    .string()
    .optional()
    .transform((v) => (v ? parseInt(v, 10) : 1))
    .pipe(z.number().int().min(1, { message: 'page must be at least 1' })),

  limit: z
    .string()
    .optional()
    .transform((v) => (v ? parseInt(v, 10) : 20))
    .pipe(z.number().int().min(1).max(100, { message: 'limit must not exceed 100' })),

  status: z.enum(escalationStatuses).optional(),
  level: z.enum(escalationLevels).optional(),

  taskId: z
    .string()
    .uuid({ message: 'taskId must be a valid UUID' })
    .optional(),

  from: z
    .string()
    .datetime({ message: 'from must be a valid ISO 8601 datetime' })
    .transform((v) => new Date(v))
    .optional(),

  to: z
    .string()
    .datetime({ message: 'to must be a valid ISO 8601 datetime' })
    .transform((v) => new Date(v))
    .optional(),
});

export type CreateEscalationInput = z.infer<typeof createEscalationSchema>;
export type UpdateEscalationStatusInput = z.infer<typeof updateEscalationStatusSchema>;
export type TriggerNotificationInput = z.infer<typeof triggerNotificationSchema>;
export type EscalationHistoryQuery = z.infer<typeof escalationHistoryQuerySchema>;
