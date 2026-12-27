import type { Request, Response, NextFunction } from 'express';
import { db } from '../config/repository.ts';
import type { StoredUser } from '../types.ts';
import { verifyAuthToken } from '../utils/security.ts';

export interface AuthenticatedRequest extends Request {
  currentUser?: StoredUser;
}

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || typeof header !== 'string') return null;
  if (!header.startsWith('Bearer ')) return null;
  const token = header.slice('Bearer '.length).trim();
  return token.length > 0 ? token : null;
}

/**
 * Attaches currentUser when a valid Authorization Bearer token is present.
 * Leaves request unauthenticated otherwise (useful for public feed endpoints).
 */
export async function optionalAuth(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      next();
      return;
    }
    const payload = verifyAuthToken(token);
    if (!payload) {
      next();
      return;
    }
    const user = await db.findUserById(payload.sub);
    if (user) {
      req.currentUser = user;
    }
    next();
  } catch (err) {
    next(err);
  }
}

/**
 * Requires a valid Authorization Bearer token belonging to an existing user.
 */
export async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      res.status(401).json({ error: 'Please sign in to continue.' });
      return;
    }
    const payload = verifyAuthToken(token);
    if (!payload) {
      res.status(401).json({ error: 'Session expired. Please sign in again.' });
      return;
    }
    const user = await db.findUserById(payload.sub);
    if (!user) {
      res.status(401).json({ error: 'Account not found. Please sign in again.' });
      return;
    }
    req.currentUser = user;
    next();
  } catch (err) {
    next(err);
  }
}
