import { Router } from 'express';
import { db } from '../config/repository.ts';
import { optionalAuth, requireAuth, type AuthenticatedRequest } from '../middleware/auth.ts';
import type { FeedFilter } from '../types.ts';
import { sanitizeImageUrl } from '../utils/security.ts';

const router = Router();
const VALID_FILTERS = new Set<FeedFilter>(['latest', 'popular', 'media', 'mine']);

/**
 * GET /api/posts/stats
 * Aggregated community totals and top contributors derived from users & posts collections.
 */
router.get('/stats', async (_req, res, next) => {
  try {
    const stats = await db.getStats();
    res.json(stats);
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/posts/seed
 * Idempotently populates sample members and posts when the posts collection is empty.
 */
router.post('/seed', async (_req, res, next) => {
  try {
    const result = await db.seedSampleData();
    res.json(result);
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/posts
 * Paginated public feed with optional filter, search, and author username filter.
 */
router.get('/', optionalAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const rawPage = Number(req.query.page ?? 1);
    const rawLimit = Number(req.query.limit ?? 5);
    const rawFilter = typeof req.query.filter === 'string' ? req.query.filter : 'latest';
    const filter: FeedFilter = VALID_FILTERS.has(rawFilter as FeedFilter)
      ? (rawFilter as FeedFilter)
      : 'latest';
    const search = typeof req.query.search === 'string' ? req.query.search.slice(0, 100) : '';
    const author = typeof req.query.author === 'string' ? req.query.author.slice(0, 40) : '';

    const result = await db.listPosts({
      page: Number.isFinite(rawPage) ? rawPage : 1,
      limit: Number.isFinite(rawLimit) ? rawLimit : 5,
      filter,
      search,
      author,
      currentUserId: req.currentUser?.id,
    });

    res.json(result);
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/posts
 * Creates a post with text, image, or both (at least one required).
 */
router.post('/', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const { content, imageUrl } = req.body ?? {};

    const cleanContent = typeof content === 'string' ? content.trim() : '';
    if (cleanContent.length > 2000) {
      res.status(400).json({ error: 'Post text must be 2,000 characters or fewer.' });
      return;
    }

    const sanitizedImage = sanitizeImageUrl(imageUrl);
    if (sanitizedImage === null) {
      res.status(400).json({
        error: 'Image URL must be a valid http(s) address or uploaded image path.',
      });
      return;
    }

    if (!cleanContent && !sanitizedImage) {
      res.status(400).json({ error: 'Please write some text or attach an image to post.' });
      return;
    }

    const created = await db.createPost({
      user: req.currentUser!,
      content: cleanContent,
      imageUrl: sanitizedImage,
    });

    res.status(201).json({ post: created });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/posts/:id/like
 * Toggles like for the current user and stores their username on the post document.
 */
router.post('/:id/like', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const postId = String(req.params.id);
    const updated = await db.toggleLike(postId, req.currentUser!);
    if (!updated) {
      res.status(404).json({ error: 'Post not found.' });
      return;
    }
    res.json({ post: updated });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/posts/:id/comments
 * Appends a comment with author username to the post document.
 */
router.post('/:id/comments', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const postId = String(req.params.id);
    const { text } = req.body ?? {};
    if (typeof text !== 'string' || text.trim().length === 0) {
      res.status(400).json({ error: 'Comment cannot be empty.' });
      return;
    }
    const cleanText = text.trim();
    if (cleanText.length > 500) {
      res.status(400).json({ error: 'Comment must be 500 characters or fewer.' });
      return;
    }

    const updated = await db.addComment(postId, req.currentUser!, cleanText);
    if (!updated) {
      res.status(404).json({ error: 'Post not found.' });
      return;
    }
    res.status(201).json({ post: updated });
  } catch (err) {
    next(err);
  }
});

/**
 * DELETE /api/posts/:id/comments/:commentId
 * Deletes a comment authored by the signed-in user (or by the post owner).
 */
router.delete(
  '/:id/comments/:commentId',
  requireAuth,
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const result = await db.deleteComment(
        String(req.params.id),
        String(req.params.commentId),
        req.currentUser!.id
      );
      if (result.status !== 'ok') {
        if (result.status === 'not_found') {
          res.status(404).json({ error: 'Comment or post not found.' });
        } else {
          res.status(403).json({ error: 'You cannot delete this comment.' });
        }
        return;
      }
      res.json({ post: result.post });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * DELETE /api/posts/:id
 * Deletes a post owned by the signed-in user.
 */
router.delete('/:id', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const result = await db.deletePost(String(req.params.id), req.currentUser!.id);
    if (result === 'not_found') {
      res.status(404).json({ error: 'Post not found.' });
      return;
    }
    if (result === 'forbidden') {
      res.status(403).json({ error: 'You can only delete your own posts.' });
      return;
    }
    res.json({ deleted: true, id: String(req.params.id) });
  } catch (err) {
    next(err);
  }
});

export default router;
