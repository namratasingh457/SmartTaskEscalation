import { EscalationService } from '../../src/backend/escalation/escalation.service';
import { VALID_STATUS_TRANSITIONS, EscalationStatus } from '../../src/backend/types/index';

// ─── Mocks ────────────────────────────────────────────────────

const mockDb = {
  query: jest.fn(),
};

const mockNotificationService = {
  queueNotification: jest.fn(),
};

const mockAuditService = {
  log: jest.fn(),
};

function makeService(): EscalationService {
  return new EscalationService(
    mockDb as any,
    mockNotificationService as any,
    mockAuditService as any,
  );
}

// ─── Test Suite ───────────────────────────────────────────────

describe('EscalationService', () => {
  let service: EscalationService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = makeService();
  });

  // ─── detectOverdueTasks ──────────────────────────────────────

  describe('detectOverdueTasks', () => {
    it('should return overdue tasks from the database', async () => {
      // Arrange
      const expectedTasks = [
        { id: 'task-1', title: 'Fix login bug', status: 'open', dueDate: new Date('2026-05-01') },
        { id: 'task-2', title: 'Deploy release', status: 'in_progress', dueDate: new Date('2026-05-10') },
      ];
      mockDb.query.mockResolvedValueOnce({ rows: expectedTasks });

      // Act
      const result = await service.detectOverdueTasks();

      // Assert
      expect(result).toEqual(expectedTasks);
      expect(mockDb.query).toHaveBeenCalledTimes(1);
      expect(mockDb.query.mock.calls[0][0]).toContain('due_date < NOW()');
    });

    it('should return empty array when no tasks are overdue', async () => {
      // Arrange
      mockDb.query.mockResolvedValueOnce({ rows: [] });

      // Act
      const result = await service.detectOverdueTasks();

      // Assert
      expect(result).toEqual([]);
    });

    it('should use FOR UPDATE SKIP LOCKED to prevent race conditions', async () => {
      // Arrange
      mockDb.query.mockResolvedValueOnce({ rows: [] });

      // Act
      await service.detectOverdueTasks();

      // Assert
      expect(mockDb.query.mock.calls[0][0]).toContain('FOR UPDATE SKIP LOCKED');
    });
  });

  // ─── createEscalation ────────────────────────────────────────

  describe('createEscalation', () => {
    const validInput = {
      taskId: 'task-uuid-001',
      reason: 'Task has been overdue for 48 hours',
      level: 'L1' as const,
    };
    const actorId = 'user-actor-001';

    const mockTask = {
      id: 'task-uuid-001',
      title: 'Implement login flow',
      assigneeId: 'user-assignee-001',
      projectId: 'project-001',
      priority: 'high',
    };

    const mockEscalation = {
      id: 'esc-uuid-001',
      taskId: 'task-uuid-001',
      level: 'L1',
      status: 'open',
      assigneeId: 'user-assignee-001',
      escalatedToId: 'user-lead-001',
      reason: validInput.reason,
      triggeredAt: new Date(),
      resolvedAt: null,
      createdAt: new Date(),
    };

    it('should create an escalation and return the new record', async () => {
      // Arrange
      mockDb.query
        .mockResolvedValueOnce({ rows: [] })                   // findOpenEscalation → no conflict
        .mockResolvedValueOnce({ rows: [mockTask] })           // getTaskById
        .mockResolvedValueOnce({ rows: [{ targetId: 'user-lead-001' }] }) // resolveTarget
        .mockResolvedValueOnce({ rows: [mockEscalation] })     // INSERT escalation
        .mockResolvedValueOnce({ rows: [] });                  // UPDATE task status

      // Act
      const result = await service.createEscalation(validInput, actorId);

      // Assert
      expect(result).toMatchObject({ taskId: 'task-uuid-001', level: 'L1', status: 'open' });
      expect(mockNotificationService.queueNotification).toHaveBeenCalledTimes(1);
      expect(mockAuditService.log).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'escalation.created', performedBy: actorId }),
      );
    });

    it('should throw ESCALATION_CONFLICT when an open escalation already exists', async () => {
      // Arrange
      mockDb.query.mockResolvedValueOnce({ rows: [{ id: 'existing-esc' }] });

      // Act & Assert
      await expect(service.createEscalation(validInput, actorId)).rejects.toThrow(
        'ESCALATION_CONFLICT',
      );
      expect(mockNotificationService.queueNotification).not.toHaveBeenCalled();
    });

    it('should throw TASK_NOT_FOUND when the task does not exist', async () => {
      // Arrange
      mockDb.query
        .mockResolvedValueOnce({ rows: [] })   // no conflict
        .mockResolvedValueOnce({ rows: [] });  // task not found

      // Act & Assert
      await expect(service.createEscalation(validInput, actorId)).rejects.toThrow(
        'TASK_NOT_FOUND',
      );
    });

    it('should use provided escalatedToId override instead of routing lookup', async () => {
      // Arrange
      const inputWithOverride = { ...validInput, escalatedToId: 'override-user-001' };
      mockDb.query
        .mockResolvedValueOnce({ rows: [] })
        .mockResolvedValueOnce({ rows: [mockTask] })
        .mockResolvedValueOnce({ rows: [mockEscalation] })
        .mockResolvedValueOnce({ rows: [] });

      // Act
      await service.createEscalation(inputWithOverride, actorId);

      // Assert — routing lookup query should NOT have been called
      const insertCall = mockDb.query.mock.calls.find((c) => c[0].includes('INSERT INTO escalations'));
      expect(insertCall).toBeDefined();
      // escalatedToId override should be 'override-user-001' passed as param
      expect(insertCall![1]).toContain('override-user-001');
    });
  });

  // ─── assertValidTransition ───────────────────────────────────

  describe('assertValidTransition', () => {
    it.each([
      ['open', 'acknowledged'],
      ['open', 'closed'],
      ['acknowledged', 'resolved'],
      ['acknowledged', 'closed'],
      ['resolved', 'closed'],
    ] as [EscalationStatus, EscalationStatus][])(
      'should allow valid transition: %s → %s',
      (from, to) => {
        // Arrange / Act / Assert
        expect(() => service.assertValidTransition(from, to)).not.toThrow();
      },
    );

    it.each([
      ['closed', 'open'],
      ['closed', 'acknowledged'],
      ['resolved', 'open'],
      ['acknowledged', 'open'],
    ] as [EscalationStatus, EscalationStatus][])(
      'should throw for invalid transition: %s → %s',
      (from, to) => {
        expect(() => service.assertValidTransition(from, to)).toThrow(
          'INVALID_STATUS_TRANSITION',
        );
      },
    );

    it('should list allowed transitions in the error message', () => {
      // Arrange
      const from: EscalationStatus = 'resolved';
      const to: EscalationStatus = 'open';

      // Act & Assert
      expect(() => service.assertValidTransition(from, to)).toThrow(
        expect.objectContaining({ message: expect.stringContaining('closed') }),
      );
    });
  });

  // ─── updateEscalationStatus ──────────────────────────────────

  describe('updateEscalationStatus', () => {
    it('should update status and write audit log', async () => {
      // Arrange
      const currentEscalation = { id: 'esc-001', status: 'open' as EscalationStatus };
      const updatedEscalation = { ...currentEscalation, status: 'acknowledged' as EscalationStatus };
      mockDb.query
        .mockResolvedValueOnce({ rows: [currentEscalation] })  // findEscalationById
        .mockResolvedValueOnce({ rows: [updatedEscalation] }); // UPDATE

      // Act
      const result = await service.updateEscalationStatus(
        'esc-001',
        { status: 'acknowledged' },
        'actor-001',
      );

      // Assert
      expect(result.status).toBe('acknowledged');
      expect(mockAuditService.log).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'escalation.status_updated',
          metadata: expect.objectContaining({ previousStatus: 'open', newStatus: 'acknowledged' }),
        }),
      );
    });

    it('should throw ESCALATION_NOT_FOUND when escalation does not exist', async () => {
      // Arrange
      mockDb.query.mockResolvedValueOnce({ rows: [] });

      // Act & Assert
      await expect(
        service.updateEscalationStatus('nonexistent', { status: 'acknowledged' }, 'actor'),
      ).rejects.toThrow('ESCALATION_NOT_FOUND');
    });
  });

  // ─── getEscalationHistory ────────────────────────────────────

  describe('getEscalationHistory', () => {
    it('should return paginated escalation history', async () => {
      // Arrange
      mockDb.query
        .mockResolvedValueOnce({ rows: [] })                              // SELECT 1 health check
        .mockResolvedValueOnce({ rows: [{ count: '42' }] })
        .mockResolvedValueOnce({ rows: [{ id: 'esc-1' }, { id: 'esc-2' }] });

      // Act
      const result = await service.getEscalationHistory({ page: 1, limit: 20 });

      // Assert
      expect(result.data).toHaveLength(2);
      expect(result.meta).toEqual({ total: 42, page: 1, limit: 20, totalPages: 3 });
    });

    it('should apply status filter to the query', async () => {
      // Arrange
      mockDb.query
        .mockResolvedValueOnce({ rows: [] })                              // SELECT 1 health check
        .mockResolvedValueOnce({ rows: [{ count: '5' }] })
        .mockResolvedValueOnce({ rows: [] });

      // Act
      await service.getEscalationHistory({ page: 1, limit: 10, status: 'open' });

      // Assert — calls[0] is the SELECT 1 health check; calls[1] is the count query
      const countQuery = mockDb.query.mock.calls[1][0] as string;
      expect(countQuery).toContain('e.status');
      expect(mockDb.query.mock.calls[1][1]).toContain('open');
    });

    it('should calculate totalPages correctly', async () => {
      // Arrange
      mockDb.query
        .mockResolvedValueOnce({ rows: [] })                              // SELECT 1 health check
        .mockResolvedValueOnce({ rows: [{ count: '45' }] })
        .mockResolvedValueOnce({ rows: [] });

      // Act
      const result = await service.getEscalationHistory({ page: 1, limit: 10 });

      // Assert
      expect(result.meta.totalPages).toBe(5); // ceil(45/10)
    });
  });
});
