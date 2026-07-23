import type { Context, Next } from 'hono';
import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'prequal-dev-secret';

export interface AuthPayload {
  userId: string;
  tenantId: string;
}

export interface AuthContext {
  userId: string;
  tenantId: string;
}

declare module 'hono' {
  interface ContextVariableMap {
    auth: AuthContext;
  }
}

export async function authMiddleware(c: Context, next: Next) {
  const header = c.req.header('Authorization');

  if (!header || !header.startsWith('Bearer ')) {
    return c.json(
      { success: false, error: 'Missing or invalid Authorization header' },
      401,
    );
  }

  const token = header.slice(7);

  try {
    const payload = jwt.verify(token, JWT_SECRET) as AuthPayload;
    c.set('auth', {
      userId: payload.userId,
      tenantId: payload.tenantId,
    });
    await next();
  } catch (err) {
    if (err instanceof jwt.TokenExpiredError) {
      return c.json({ success: false, error: 'Token expired' }, 401);
    }
    return c.json({ success: false, error: 'Invalid token' }, 401);
  }
}

export function signToken(payload: AuthPayload): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: '7d' });
}
