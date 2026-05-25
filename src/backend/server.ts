import 'dotenv/config';
import express, { Request, Response, NextFunction } from 'express';
import { Pool } from 'pg';
import { SQSClient } from '@aws-sdk/client-sqs';
import { SESClient } from '@aws-sdk/client-ses';

import { AuditService } from './audit/audit.service';
import { NotificationService } from './notification/notification.service';
import { EscalationService } from './escalation/escalation.service';
import { createEscalationRouter } from './escalation/escalation.controller';
import { authenticate } from './auth/auth.middleware';

// ─── Database ────────────────────────────────────────────────
const db = new Pool({
  host: process.env.DB_HOST ?? 'localhost',
  port: Number(process.env.DB_PORT ?? 5432),
  database: process.env.DB_NAME ?? 'escalation_engine',
  user: process.env.DB_USER ?? 'postgres',
  password: process.env.DB_PASSWORD,
  max: 10,
});

// ─── AWS Clients ─────────────────────────────────────────────
const sqsClient = new SQSClient({ region: process.env.AWS_REGION ?? 'us-east-1' });
const sesClient = new SESClient({ region: process.env.AWS_REGION ?? 'us-east-1' });

// ─── Services ────────────────────────────────────────────────
const auditService = new AuditService(db);
const notificationService = new NotificationService(db, sqsClient, sesClient, auditService);
const escalationService = new EscalationService(db, notificationService, auditService);

// ─── Express App ─────────────────────────────────────────────
const app = express();

app.use(express.json());

// Health check (unauthenticated)
app.get('/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// All routes below require a valid JWT
app.use('/api/v1', authenticate);
app.use('/api/v1/escalations', createEscalationRouter(escalationService, notificationService));

// 404 handler
app.use((_req: Request, res: Response) => {
  res.status(404).json({ error: 'Not found', code: 'NOT_FOUND' });
});

// Global error handler
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error('[server] Unhandled error:', err);
  res.status(500).json({ error: 'Internal server error', code: 'INTERNAL_ERROR' });
});

// ─── Start ───────────────────────────────────────────────────
const PORT = Number(process.env.PORT ?? 3000);

app.listen(PORT, () => {
  console.log(`[server] Smart Task Escalation Engine running on port ${PORT}`);
});

export { app };
