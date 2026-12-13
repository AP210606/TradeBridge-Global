import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { db } from '../db/store.ts';
import type { BusinessRole, UserRecord } from '../../src/types/trade.ts';

const EPHEMERAL_ACCESS_SECRET = crypto.randomBytes(32).toString('hex');
const EPHEMERAL_REFRESH_SECRET = crypto.randomBytes(32).toString('hex');

export function getAccessSecret(): string {
  return process.env.JWT_SECRET?.trim() || EPHEMERAL_ACCESS_SECRET;
}

export function getRefreshSecret(): string {
  return process.env.JWT_REFRESH_SECRET?.trim() || EPHEMERAL_REFRESH_SECRET;
}

export interface AuthPayload {
  userId: string;
  email: string;
  role: BusinessRole;
  companyId?: string;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthPayload;
}

export function signAccessToken(payload: AuthPayload): string {
  return jwt.sign(payload, getAccessSecret(), { expiresIn: '2h' });
}

export function signRefreshToken(payload: AuthPayload): string {
  return jwt.sign(payload, getRefreshSecret(), { expiresIn: '7d' });
}

export function verifyAccessToken(token: string): AuthPayload {
  return jwt.verify(token, getAccessSecret()) as AuthPayload;
}

export function verifyRefreshToken(token: string): AuthPayload {
  return jwt.verify(token, getRefreshSecret()) as AuthPayload;
}

export async function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    const token = authHeader.slice(7).trim();
    const decoded = verifyAccessToken(token);
    const user = await db.findById<UserRecord>('Users', decoded.userId);
    if (!user || !user.active) {
      return res.status(401).json({ error: 'User account inactive or not found' });
    }
    req.user = {
      userId: user.id,
      email: user.email,
      role: user.role,
      companyId: user.companyId,
    };
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired access token' });
  }
}

export async function optionalAuth(req: AuthenticatedRequest, _res: Response, next: NextFunction) {
  try {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.slice(7).trim();
      const decoded = verifyAccessToken(token);
      const user = await db.findById<UserRecord>('Users', decoded.userId);
      if (user && user.active) {
        req.user = {
          userId: user.id,
          email: user.email,
          role: user.role,
          companyId: user.companyId,
        };
      }
    }
  } catch {
    // ignore invalid optional token
  }
  next();
}

export function requireRole(...roles: BusinessRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    if (req.user.role === 'super_admin' || roles.includes(req.user.role)) {
      return next();
    }
    return res.status(403).json({ error: 'Insufficient role permissions' });
  };
}
