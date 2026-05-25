import { AuditService } from '../../src/backend/audit/audit.service';

// ─── Mocks ────────────────────────────────────────────────────

const mockDb = { query: jest.fn() };

function makeService(): AuditService {
  return new AuditService(mockDb as any);
}

// ─── Test Suite ───────────────────────────────────────────────

describe('AuditService', () => {
  let service: AuditService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = makeService();
  });

  // ─── log ─────────────────────────────────────────────────────

  describe('log', () => {
    const validEntry = {
      entityType: 'escalation' as const,
      entityId: 'esc-uuid-001',
      action: 'escalation.created',
      performedBy: 'user-001',
      metadata: { level: 'L1', taskId: 'task-001' },
    };

    it('should insert an audit log entry and return its generated ID', async () => {
      // Arrange
      mockDb.query.mockResolvedValueOnce({ rows: [] });

      // Act
      const id = await service.log(validEntry);

      // Assert
      expect(id).toBeTruthy();
      expect(typeof id).toBe('string');
      expect(mockDb.query).toHaveBeenCalledWith(
        expect.stringContaining('INSERT INTO audit_logs'),
        expect.arrayContaining([
          validEntry.entityType,
          validEntry.entityId,
          validEntry.action,
          validEntry.performedBy,
        ]),
      );
    });

    it('should serialise metadata as JSON in the database INSERT', async () => {
      // Arrange
      mockDb.query.mockResolvedValueOnce({ rows: [] });

      // Act
      await service.log(validEntry);

      // Assert
      const insertParams = mockDb.query.mock.calls[0][1] as unknown[];
      const metadataParam = insertParams.find((p) => typeof p === 'string' && p.includes('{'));
      expect(metadataParam).toBe(JSON.stringify(validEntry.metadata));
    });

    it('should generate a unique UUID for each log entry', async () => {
      // Arrange
      mockDb.query.mockResolvedValue({ rows: [] });

      // Act
      const id1 = await service.log(validEntry);
      const id2 = await service.log(validEntry);

      // Assert
      expect(id1).not.toBe(id2);
    });

    it('should accept complex nested metadata objects', async () => {
      // Arrange
      mockDb.query.mockResolvedValueOnce({ rows: [] });
      const complexEntry = {
        ...validEntry,
        metadata: {
          nested: { deep: { value: 42 } },
          array: [1, 2, 3],
          bool: true,
        },
      };

      // Act & Assert
      await expect(service.log(complexEntry)).resolves.not.toThrow();
    });
  });

  // ─── getAuditTrail ────────────────────────────────────────────

  describe('getAuditTrail', () => {
    it('should return audit entries for a specific entity in chronological order', async () => {
      // Arrange
      const mockEntries = [
        { id: 'log-1', action: 'escalation.created', timestamp: new Date('2026-05-21T09:00:00Z') },
        { id: 'log-2', action: 'escalation.status_updated', timestamp: new Date('2026-05-21T10:00:00Z') },
      ];
      mockDb.query.mockResolvedValueOnce({ rows: mockEntries });

      // Act
      const result = await service.getAuditTrail('escalation', 'esc-001');

      // Assert
      expect(result).toHaveLength(2);
      expect(result[0].action).toBe('escalation.created');
      expect(mockDb.query).toHaveBeenCalledWith(
        expect.stringContaining('ORDER BY timestamp ASC'),
        ['escalation', 'esc-001'],
      );
    });

    it('should return an empty array when no audit entries exist', async () => {
      // Arrange
      mockDb.query.mockResolvedValueOnce({ rows: [] });

      // Act
      const result = await service.getAuditTrail('task', 'nonexistent-task');

      // Assert
      expect(result).toEqual([]);
    });
  });

  // ─── getRecentActivity ────────────────────────────────────────

  describe('getRecentActivity', () => {
    it('should return recent audit entries with default limit of 50', async () => {
      // Arrange
      mockDb.query.mockResolvedValueOnce({ rows: [{ id: 'log-1' }] });

      // Act
      await service.getRecentActivity();

      // Assert
      expect(mockDb.query).toHaveBeenCalledWith(
        expect.stringContaining('ORDER BY timestamp DESC'),
        [50],
      );
    });

    it('should cap the limit at 200 to prevent unbounded queries', async () => {
      // Arrange
      mockDb.query.mockResolvedValueOnce({ rows: [] });

      // Act
      await service.getRecentActivity(9999);

      // Assert
      const params = mockDb.query.mock.calls[0][1] as number[];
      expect(params[0]).toBe(200);
    });

    it('should respect custom limit values under the 200 cap', async () => {
      // Arrange
      mockDb.query.mockResolvedValueOnce({ rows: [] });

      // Act
      await service.getRecentActivity(75);

      // Assert
      const params = mockDb.query.mock.calls[0][1] as number[];
      expect(params[0]).toBe(75);
    });
  });
});
