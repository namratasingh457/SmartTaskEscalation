// jest.mock is hoisted before imports by Jest's babel transform
jest.mock('jose', () => ({
  createRemoteJWKSet: jest.fn().mockReturnValue('mock-jwks-keyset'),
  jwtVerify: jest.fn(),
}));

import { Request, Response, NextFunction } from 'express';
import { jwtVerify } from 'jose';
import { authenticate, requireRole } from '../../src/backend/auth/auth.middleware';
import { AuthenticatedUser, UserRole } from '../../src/backend/types/index';

// Required by authenticate() → getJwks() before any test calls authenticate
beforeAll(() => {
  process.env.AWS_REGION = 'us-east-1';
  process.env.COGNITO_USER_POOL_ID = 'us-east-1_TestPool123';
});

// ─── Helpers ──────────────────────────────────────────────────

function makeRequest(user?: AuthenticatedUser): Partial<Request> {
  return { user };
}

function makeResponse(): { status: jest.Mock; json: jest.Mock } {
  const json = jest.fn();
  const status = jest.fn().mockReturnValue({ json });
  return { status, json };
}

const next: NextFunction = jest.fn();

// ─── Test Suite ───────────────────────────────────────────────

describe('requireRole middleware', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('when user holds a permitted role', () => {
    it('should call next() without sending a response', () => {
      // Arrange
      const user: AuthenticatedUser = { id: 'u-1', email: 'a@example.com', roles: ['admin'] };
      const req = makeRequest(user) as Request;
      const res = makeResponse() as unknown as Response;
      const middleware = requireRole(['admin', 'manager']);

      // Act
      middleware(req, res, next);

      // Assert
      expect(next).toHaveBeenCalledTimes(1);
      expect(res.status).not.toHaveBeenCalled();
    });

    it('should allow access when user holds one of multiple allowed roles', () => {
      // Arrange
      const user: AuthenticatedUser = { id: 'u-2', email: 'b@example.com', roles: ['team_lead', 'member'] };
      const req = makeRequest(user) as Request;
      const res = makeResponse() as unknown as Response;
      const middleware = requireRole(['admin', 'manager', 'team_lead']);

      // Act
      middleware(req, res, next);

      // Assert
      expect(next).toHaveBeenCalledTimes(1);
    });
  });

  describe('when user does not hold any permitted role', () => {
    it('should return 403 with FORBIDDEN code', () => {
      // Arrange
      const user: AuthenticatedUser = { id: 'u-3', email: 'c@example.com', roles: ['member'] };
      const req = makeRequest(user) as Request;
      const res = makeResponse() as unknown as Response;
      const middleware = requireRole(['admin', 'manager']);

      // Act
      middleware(req, res, next);

      // Assert
      expect(res.status).toHaveBeenCalledWith(403);
      expect(next).not.toHaveBeenCalled();
    });

    it('should include requiredRoles and userRoles in the 403 response details', () => {
      // Arrange
      const user: AuthenticatedUser = { id: 'u-4', email: 'd@example.com', roles: ['member'] };
      const req = makeRequest(user) as Request;
      const { status, json } = makeResponse();
      const res = { status } as unknown as Response;
      status.mockReturnValue({ json });
      const middleware = requireRole(['admin']);

      // Act
      middleware(req, res, next);

      // Assert
      expect(json).toHaveBeenCalledWith(
        expect.objectContaining({
          code: 'FORBIDDEN',
          details: expect.objectContaining({
            requiredRoles: ['admin'],
            userRoles: ['member'],
          }),
        }),
      );
    });
  });

  describe('when req.user is not set (unauthenticated)', () => {
    it('should return 401 with UNAUTHORIZED code', () => {
      // Arrange
      const req = makeRequest(undefined) as Request;
      const res = makeResponse() as unknown as Response;
      const middleware = requireRole(['admin']);

      // Act
      middleware(req, res, next);

      // Assert
      expect(res.status).toHaveBeenCalledWith(401);
      expect(next).not.toHaveBeenCalled();
    });
  });

  describe('role boundary cases', () => {
    it('should deny a user with an empty roles array', () => {
      // Arrange
      const user: AuthenticatedUser = { id: 'u-5', email: 'e@example.com', roles: [] };
      const req = makeRequest(user) as Request;
      const res = makeResponse() as unknown as Response;
      const middleware = requireRole(['member']);

      // Act
      middleware(req, res, next);

      // Assert
      expect(res.status).toHaveBeenCalledWith(403);
    });

    it('should allow access to admin when admin is the only permitted role', () => {
      // Arrange
      const user: AuthenticatedUser = { id: 'u-6', email: 'f@example.com', roles: ['admin'] };
      const req = makeRequest(user) as Request;
      const res = makeResponse() as unknown as Response;
      const middleware = requireRole(['admin']);

      // Act
      middleware(req, res, next);

      // Assert
      expect(next).toHaveBeenCalledTimes(1);
    });

    it('should not grant access via role substring match (e.g. "admin_viewer" vs "admin")', () => {
      // Arrange — TypeScript types prevent this at compile time, but runtime safety matters too
      const user = { id: 'u-7', email: 'g@example.com', roles: ['admin_viewer' as UserRole] };
      const req = makeRequest(user) as Request;
      const res = makeResponse() as unknown as Response;
      const middleware = requireRole(['admin']);

      // Act
      middleware(req, res, next);

      // Assert
      expect(res.status).toHaveBeenCalledWith(403);
    });
  });
});

// ─── authenticate middleware ───────────────────────────────────

describe('authenticate middleware', () => {
  const mockJwtVerify = jwtVerify as jest.Mock;

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should populate req.user and call next() with a valid JWT', async () => {
    // Arrange
    mockJwtVerify.mockResolvedValueOnce({
      payload: {
        sub: 'user-uuid-001',
        email: 'test@example.com',
        'cognito:groups': ['admin', 'manager'],
      },
    });
    const req = { headers: { authorization: 'Bearer valid.jwt.token' } } as Request;
    const res = { status: jest.fn().mockReturnThis(), json: jest.fn() } as unknown as Response;
    const next = jest.fn() as NextFunction;

    // Act
    await authenticate(req, res, next);

    // Assert
    expect(next).toHaveBeenCalledTimes(1);
    expect(req.user).toEqual({
      id: 'user-uuid-001',
      email: 'test@example.com',
      roles: ['admin', 'manager'],
    });
  });

  it('should filter out unrecognised role strings from cognito:groups', async () => {
    // Arrange — 'superuser' is not a valid UserRole
    mockJwtVerify.mockResolvedValueOnce({
      payload: {
        sub: 'user-002',
        email: 'b@example.com',
        'cognito:groups': ['admin', 'superuser', 'member'],
      },
    });
    const req = { headers: { authorization: 'Bearer tok' } } as Request;
    const res = { status: jest.fn().mockReturnThis(), json: jest.fn() } as unknown as Response;
    const next = jest.fn() as NextFunction;

    // Act
    await authenticate(req, res, next);

    // Assert — 'superuser' filtered by isValidRole()
    expect(req.user?.roles).toEqual(['admin', 'member']);
    expect(next).toHaveBeenCalledTimes(1);
  });

  it('should handle a user with no cognito:groups claim (defaults to [])', async () => {
    // Arrange
    mockJwtVerify.mockResolvedValueOnce({
      payload: { sub: 'user-003', email: 'c@example.com' },
    });
    const req = { headers: { authorization: 'Bearer tok' } } as Request;
    const res = { status: jest.fn().mockReturnThis(), json: jest.fn() } as unknown as Response;
    const next = jest.fn() as NextFunction;

    // Act
    await authenticate(req, res, next);

    // Assert
    expect(req.user?.roles).toEqual([]);
    expect(next).toHaveBeenCalledTimes(1);
  });

  it('should return 401 when Authorization header is missing', async () => {
    // Arrange
    const req = { headers: {} } as Request;
    const json = jest.fn();
    const res = { status: jest.fn().mockReturnValue({ json }) } as unknown as Response;
    const next = jest.fn() as NextFunction;

    // Act
    await authenticate(req, res, next);

    // Assert
    expect((res.status as jest.Mock)).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  it('should return 401 when Authorization header does not start with "Bearer "', async () => {
    // Arrange
    const req = { headers: { authorization: 'Basic dXNlcjpwYXNz' } } as Request;
    const json = jest.fn();
    const res = { status: jest.fn().mockReturnValue({ json }) } as unknown as Response;
    const next = jest.fn() as NextFunction;

    // Act
    await authenticate(req, res, next);

    // Assert
    expect((res.status as jest.Mock)).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  it('should return 401 when jwtVerify throws (invalid or expired token)', async () => {
    // Arrange
    mockJwtVerify.mockRejectedValueOnce(new Error('JWTExpired'));
    const req = { headers: { authorization: 'Bearer expired.jwt.token' } } as Request;
    const json = jest.fn();
    const res = { status: jest.fn().mockReturnValue({ json }) } as unknown as Response;
    const next = jest.fn() as NextFunction;

    // Act
    await authenticate(req, res, next);

    // Assert
    expect((res.status as jest.Mock)).toHaveBeenCalledWith(401);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({ code: 'UNAUTHORIZED' }),
    );
    expect(next).not.toHaveBeenCalled();
  });

  it('should not expose internal JWT error details in the 401 response', async () => {
    // Arrange — prevents information leakage
    mockJwtVerify.mockRejectedValueOnce(new Error('JWTInvalid: Signature verification failed'));
    const req = { headers: { authorization: 'Bearer bad.tok' } } as Request;
    const json = jest.fn();
    const res = { status: jest.fn().mockReturnValue({ json }) } as unknown as Response;
    const next = jest.fn() as NextFunction;

    // Act
    await authenticate(req, res, next);

    // Assert — error message must not include internal details
    const responseBody = json.mock.calls[0][0];
    expect(responseBody.error).not.toContain('Signature verification failed');
  });
});

// ─── VALID_STATUS_TRANSITIONS contract tests ─────────────────

import { VALID_STATUS_TRANSITIONS, ESCALATION_WRITE_ROLES, NOTIFICATION_TRIGGER_ROLES } from '../../src/backend/types/index';

describe('RBAC constants', () => {
  it('ESCALATION_WRITE_ROLES should include admin, manager, team_lead', () => {
    expect(ESCALATION_WRITE_ROLES).toContain('admin');
    expect(ESCALATION_WRITE_ROLES).toContain('manager');
    expect(ESCALATION_WRITE_ROLES).toContain('team_lead');
  });

  it('ESCALATION_WRITE_ROLES should not include member', () => {
    expect(ESCALATION_WRITE_ROLES).not.toContain('member');
  });

  it('NOTIFICATION_TRIGGER_ROLES should be a strict subset of ESCALATION_WRITE_ROLES', () => {
    NOTIFICATION_TRIGGER_ROLES.forEach((role) => {
      expect(ESCALATION_WRITE_ROLES).toContain(role);
    });
  });

  it('closed status should have no allowed transitions (terminal state)', () => {
    expect(VALID_STATUS_TRANSITIONS.closed).toEqual([]);
  });

  it('open status should allow acknowledgement and direct closure', () => {
    expect(VALID_STATUS_TRANSITIONS.open).toContain('acknowledged');
    expect(VALID_STATUS_TRANSITIONS.open).toContain('closed');
  });
});
