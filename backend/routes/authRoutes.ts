import crypto from 'node:crypto';
import { Router } from 'express';
import { db, toPublicUser } from '../config/repository.ts';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth.ts';
import {
  createRateLimiter,
  hashPassword,
  isValidEmail,
  isValidUsername,
  signAuthToken,
  verifyPassword,
} from '../utils/security.ts';

const router = Router();
const authRateLimiter = createRateLimiter(25, 60 * 1000);

/**
 * POST /api/auth/signup
 * Creates a new user account in the "users" collection.
 */
router.post('/signup', authRateLimiter, async (req, res, next) => {
  try {
    const { username, displayName, email, password, bio } = req.body ?? {};

    if (!isValidUsername(username)) {
      res.status(400).json({
        error: 'Username must be 3–24 characters using letters, numbers, dots, or underscores.',
      });
      return;
    }

    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }

    if (typeof password !== 'string' || password.length < 6 || password.length > 128) {
      res.status(400).json({ error: 'Password must be at least 6 characters.' });
      return;
    }

    const cleanUsername = username.trim().toLowerCase();
    const cleanEmail = email.trim().toLowerCase();
    const cleanDisplayName =
      typeof displayName === 'string' && displayName.trim().length > 0
        ? displayName.trim().slice(0, 48)
        : cleanUsername;
    const cleanBio = typeof bio === 'string' ? bio.trim().slice(0, 160) : '';

    const [existingEmail, existingUsername] = await Promise.all([
      db.findUserByEmail(cleanEmail),
      db.findUserByUsername(cleanUsername),
    ]);

    if (existingEmail) {
      res.status(409).json({ error: 'An account with that email already exists.' });
      return;
    }

    if (existingUsername) {
      res.status(409).json({ error: 'That username is already taken.' });
      return;
    }

    const passwordHash = hashPassword(password);
    const created = await db.createUser({
      username: cleanUsername,
      displayName: cleanDisplayName,
      email: cleanEmail,
      passwordHash,
      bio: cleanBio,
    });

    const token = signAuthToken(created.id, created.username);
    res.status(201).json({
      token,
      user: toPublicUser(created),
    });
  } catch (err: unknown) {
    if (
      typeof err === 'object' &&
      err !== null &&
      'code' in err &&
      (err as { code?: number }).code === 11000
    ) {
      res.status(409).json({ error: 'Email or username is already registered.' });
      return;
    }
    next(err);
  }
});

/**
 * POST /api/auth/login
 * Authenticates an existing user with email and password.
 */
router.post('/login', authRateLimiter, async (req, res, next) => {
  try {
    const { email, password } = req.body ?? {};

    if (!isValidEmail(email) || typeof password !== 'string' || password.length === 0) {
      res.status(400).json({ error: 'Please enter both email and password.' });
      return;
    }

    const user = await db.findUserByEmail(email.trim().toLowerCase());
    if (!user || !verifyPassword(password, user.passwordHash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const token = signAuthToken(user.id, user.username);
    res.json({
      token,
      user: toPublicUser(user),
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/auth/me
 * Returns the currently signed-in user profile.
 */
router.get('/me', requireAuth, (req: AuthenticatedRequest, res) => {
  res.json({ user: toPublicUser(req.currentUser!) });
});

/**
 * POST /api/auth/demo
 * Signs into a non-privileged demo member account for quick interactive testing.
 */
router.post('/demo', authRateLimiter, async (_req, res, next) => {
  try {
    let demoUser = await db.findUserByUsername('demo.member');
    if (!demoUser) {
      demoUser = await db.createUser({
        username: 'demo.member',
        displayName: 'Demo Member',
        email: 'demo@commons.example',
        passwordHash: hashPassword(crypto.randomBytes(24).toString('hex')),
        bio: 'Exploring the Commons social feed.',
      });
    }
    const token = signAuthToken(demoUser.id, demoUser.username);
    res.json({
      token,
      user: toPublicUser(demoUser),
    });
  } catch (err) {
    next(err);
  }
});

export default router;
