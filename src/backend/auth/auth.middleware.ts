import { Request, Response, NextFunction } from 'express';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { AuthenticatedUser, UserRole } from '../types/index';

// Augment Express Request to carry the authenticated user
declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

/**
 * Lazily initialised JWKS remote key set.
 * Fetches and caches Cognito's public keys on first use,
 * then refreshes automatically when a key ID is not found.
 */
let jwks: ReturnType<typeof createRemoteJWKSet> | null = null;

function getJwks(): ReturnType<typeof createRemoteJWKSet> {
  if (!jwks) {
    const region = process.env.AWS_REGION;
    const userPoolId = process.env.COGNITO_USER_POOL_ID;
    if (!region || !userPoolId) {
      throw new Error('AWS_REGION and COGNITO_USER_POOL_ID must be set');
    }
    const jwksUrl = `https://cognito-idp.${region}.amazonaws.com/${userPoolId}/.well-known/jwks.json`;
    jwks = createRemoteJWKSet(new URL(jwksUrl));
  }
  return jwks;
}

/**
 * Express middleware that verifies the JWT Bearer token in the Authorization header.
 * Populates `req.user` with the authenticated user's ID, email, and roles on success.
 * Returns 401 if the token is missing, expired, or has an invalid signature.
 *
 * @example
 * // Attach to all protected routes:
 * app.use('/api/v1', authenticate, router);
 */
export async function authenticate(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Missing or malformed Authorization header', code: 'UNAUTHORIZED' });
    return;
  }

  const token = authHeader.slice(7); // Remove "Bearer " prefix

  // ── Dev bypass (development only) ───────────────────────────
  if (process.env.NODE_ENV === 'development' && token === 'dev-admin-token') {
    req.user = { id: 'dev-user-id', email: 'dev@localhost', roles: ['admin'] };
    return next();
  }

  try {
    const { payload } = await jwtVerify(token, getJwks(), {
      issuer: `https://cognito-idp.${process.env.AWS_REGION}.amazonaws.com/${process.env.COGNITO_USER_POOL_ID}`,
    });

    // Cognito encodes groups in the 'cognito:groups' custom claim
    const groups = (payload['cognito:groups'] as string[] | undefined) ?? [];

    req.user = {
      id: payload.sub as string,
      email: payload.email as string,
      roles: groups.filter(isValidRole),
    };

    next();
  } catch {
    // Do not expose internal JWT error details — prevents information leakage
    res.status(401).json({ error: 'Token is invalid or expired', code: 'UNAUTHORIZED' });
  }
}

/**
 * Returns an Express middleware that enforces role-based access control.
 * Rejects requests where the authenticated user does not hold at least one
 * of the required roles. Must be used after the `authenticate` middleware.
 *
 * @param allowedRoles - Array of roles permitted to access the route
 * @returns Express middleware function
 *
 * @example
 * router.post('/escalations', requireRole(['admin', 'manager']), handler);
 */
export function requireRole(allowedRoles: UserRole[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthenticated', code: 'UNAUTHORIZED' });
      return;
    }

    const hasPermission = req.user.roles.some((role) => allowedRoles.includes(role));
    if (!hasPermission) {
      res.status(403).json({
        error: 'Insufficient permissions for this action',
        code: 'FORBIDDEN',
        details: { requiredRoles: allowedRoles, userRoles: req.user.roles },
      });
      return;
    }

    next();
  };
}

/**
 * Type guard that narrows a string to a valid UserRole.
 *
 * @param value - String value to check
 * @returns True if value is a recognised UserRole
 */
function isValidRole(value: string): value is UserRole {
  const validRoles: UserRole[] = ['admin', 'manager', 'team_lead', 'member'];
  return validRoles.includes(value as UserRole);
}
