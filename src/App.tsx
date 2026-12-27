import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Flame,
  Home,
  Image as ImageIcon,
  LogOut,
  PlusSquare,
  Search,
  User as UserIcon,
  X,
} from 'lucide-react';
import { AuthModal } from './components/AuthModal.tsx';
import { Avatar } from './components/Avatar.tsx';
import { LightboxModal } from './components/LightboxModal.tsx';
import { LikesModal } from './components/LikesModal.tsx';
import { PostCard } from './components/PostCard.tsx';
import { PostComposer } from './components/PostComposer.tsx';
import { api, setAuthToken } from './services/api.ts';
import type {
  AuthMode,
  CommunityStats,
  FeedFilter,
  Post,
  User,
} from './types/social.ts';

const PAGE_LIMIT = 5;

const FILTER_TITLES: Record<FeedFilter, { title: string; subtitle: string }> = {
  latest: {
    title: 'Social Feed',
    subtitle: 'Recent updates and photos from everyone',
  },
  popular: {
    title: 'Popular Posts',
    subtitle: 'Most liked posts across the community',
  },
  media: {
    title: 'Photos',
    subtitle: 'Posts shared with attached photography',
  },
  mine: {
    title: 'My Posts',
    subtitle: 'Updates published from your account',
  },
};

export default function App() {
  const composerRef = useRef<HTMLTextAreaElement | null>(null);

  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [filter, setFilter] = useState<FeedFilter>('latest');
  const [selectedAuthor, setSelectedAuthor] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  const [posts, setPosts] = useState<Post[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [feedError, setFeedError] = useState('');

  const [stats, setStats] = useState<CommunityStats | null>(null);
  const [authModalMode, setAuthModalMode] = useState<AuthMode | null>(null);
  const [likesModalPost, setLikesModalPost] = useState<Post | null>(null);
  const [lightbox, setLightbox] = useState<{ src: string; alt: string } | null>(null);
  const [toast, setToast] = useState<{ message: string; kind: 'success' | 'error' } | null>(
    null
  );

  const showToast = useCallback((message: string, kind: 'success' | 'error' = 'success') => {
    setToast({ message, kind });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2800);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Debounce search input so typing doesn't spam the API.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearchQuery(searchInput.trim());
    }, 280);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const fetchStats = useCallback(async () => {
    try {
      const data = await api.getStats();
      setStats(data);
    } catch {
      // Right rail stats are secondary; avoid blocking feed on transient failures.
    }
  }, []);

  const fetchPosts = useCallback(
    async (targetPage: number, append: boolean) => {
      if (append) {
        setLoadingMore(true);
      } else {
        setLoading(true);
      }
      setFeedError('');

      try {
        const res = await api.getPosts({
          page: targetPage,
          limit: PAGE_LIMIT,
          filter,
          search: searchQuery,
          author: selectedAuthor,
        });

        setPosts((prev) => {
          if (!append) return res.posts;
          const seen = new Set(prev.map((p) => p.id));
          return [...prev, ...res.posts.filter((p) => !seen.has(p.id))];
        });
        setPage(res.page);
        setTotal(res.total);
        setHasMore(res.hasMore);
      } catch (err) {
        setFeedError(err instanceof Error ? err.message : 'Unable to load posts.');
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [filter, searchQuery, selectedAuthor]
  );

  useEffect(() => {
    void fetchPosts(1, false);
  }, [fetchPosts]);

  useEffect(() => {
    void fetchStats();
  }, [fetchStats]);

  const handleAuthenticated = (token: string, user: User) => {
    setAuthToken(token);
    setCurrentUser(user);
    setAuthModalMode(null);
    showToast(`Signed in as @${user.username}`);
    void fetchPosts(1, false);
    void fetchStats();
  };

  const handleDemoLogin = async () => {
    try {
      const res = await api.demoLogin();
      handleAuthenticated(res.token, res.user);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to start demo session', 'error');
    }
  };

  const handleSeedSampleData = async () => {
    setSeeding(true);
    try {
      const res = await api.seedSampleData();
      if (res.seeded) {
        showToast(`Loaded ${res.totalPosts} sample posts`);
      } else {
        showToast('Sample posts are already loaded');
      }
      await Promise.all([fetchPosts(1, false), fetchStats()]);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to load sample posts', 'error');
    } finally {
      setSeeding(false);
    }
  };

  const handleSignOut = () => {
    setAuthToken(null);
    setCurrentUser(null);
    if (filter === 'mine') {
      setFilter('latest');
    }
    showToast('Signed out');
    void fetchPosts(1, false);
  };

  const handleSelectNav = (nextFilter: FeedFilter) => {
    if (nextFilter === 'mine' && !currentUser) {
      setAuthModalMode('login');
      return;
    }
    setSelectedAuthor('');
    setFilter(nextFilter);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectAuthor = (username: string) => {
    if (selectedAuthor === username) {
      setSelectedAuthor('');
      return;
    }
    setFilter('latest');
    setSelectedAuthor(username);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleFocusComposer = () => {
    if (!currentUser) {
      setAuthModalMode('signup');
      return;
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
    window.setTimeout(() => composerRef.current?.focus(), 160);
  };

  const handlePostCreated = (newPost: Post) => {
    const matchesCurrentView =
      (filter === 'latest' || filter === 'mine' || (filter === 'media' && newPost.imageUrl)) &&
      (!selectedAuthor || selectedAuthor === newPost.username) &&
      (!searchQuery ||
        newPost.content.toLowerCase().includes(searchQuery.toLowerCase()) ||
        newPost.username.toLowerCase().includes(searchQuery.toLowerCase()));

    if (matchesCurrentView) {
      setPosts((prev) => [newPost, ...prev]);
      setTotal((prev) => prev + 1);
    } else {
      setFilter('latest');
      setSelectedAuthor('');
      setSearchInput('');
    }
    showToast('Post published');
    void fetchStats();
  };

  // Instant optimistic like update with rollback on error.
  const handleToggleLike = async (target: Post) => {
    if (!currentUser) {
      setAuthModalMode('login');
      return;
    }

    const wasLiked = target.likedByMe;
    const optimisticLikes = wasLiked
      ? target.likes.filter((l) => l.userId !== currentUser.id)
      : [...target.likes, { userId: currentUser.id, username: currentUser.username }];

    const optimisticPost: Post = {
      ...target,
      likes: optimisticLikes,
      likesCount: optimisticLikes.length,
      likedByMe: !wasLiked,
    };

    setPosts((prev) => prev.map((p) => (p.id === target.id ? optimisticPost : p)));

    try {
      const res = await api.toggleLike(target.id);
      setPosts((prev) => prev.map((p) => (p.id === target.id ? res.post : p)));
      void fetchStats();
    } catch (err) {
      setPosts((prev) => prev.map((p) => (p.id === target.id ? target : p)));
      showToast(err instanceof Error ? err.message : 'Could not update like', 'error');
    }
  };

  const handleAddComment = async (postId: string, text: string) => {
    const res = await api.addComment(postId, text);
    setPosts((prev) => prev.map((p) => (p.id === postId ? res.post : p)));
    showToast('Comment added');
    void fetchStats();
  };

  const handleDeleteComment = async (postId: string, commentId: string) => {
    try {
      const res = await api.deleteComment(postId, commentId);
      setPosts((prev) => prev.map((p) => (p.id === postId ? res.post : p)));
      showToast('Comment removed');
      void fetchStats();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not remove comment', 'error');
    }
  };

  const handleDeletePost = async (postId: string) => {
    try {
      await api.deletePost(postId);
      setPosts((prev) => prev.filter((p) => p.id !== postId));
      setTotal((prev) => Math.max(0, prev - 1));
      showToast('Post deleted');
      void fetchStats();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not delete post', 'error');
    }
  };

  const headerMeta = selectedAuthor
    ? {
        title: `@${selectedAuthor}`,
        subtitle: `Showing posts shared by @${selectedAuthor}`,
      }
    : FILTER_TITLES[filter];

  return (
    <div className="app-shell">
      {/* Desktop Left Sticky Navigation */}
      <aside className="sidebar" aria-label="Primary navigation">
        <div className="sidebar-top">
          <a
            href="#top"
            className="brand-mark"
            onClick={(e) => {
              e.preventDefault();
              handleSelectNav('latest');
            }}
          >
            Commons
          </a>

          <nav className="sidebar-nav">
            <button
              type="button"
              className={`nav-item ${filter === 'latest' && !selectedAuthor ? 'is-active' : ''}`}
              onClick={() => handleSelectNav('latest')}
            >
              <Home size={19} />
              <span>Feed</span>
            </button>
            <button
              type="button"
              className={`nav-item ${filter === 'popular' && !selectedAuthor ? 'is-active' : ''}`}
              onClick={() => handleSelectNav('popular')}
            >
              <Flame size={19} />
              <span>Popular</span>
            </button>
            <button
              type="button"
              className={`nav-item ${filter === 'media' && !selectedAuthor ? 'is-active' : ''}`}
              onClick={() => handleSelectNav('media')}
            >
              <ImageIcon size={19} />
              <span>Photos</span>
            </button>
            <button
              type="button"
              className={`nav-item ${filter === 'mine' && !selectedAuthor ? 'is-active' : ''}`}
              onClick={() => handleSelectNav('mine')}
            >
              <UserIcon size={19} />
              <span>My Posts</span>
            </button>

            <button
              type="button"
              className="btn btn-primary sidebar-cta"
              onClick={handleFocusComposer}
            >
              <PlusSquare size={17} />
              <span>{currentUser ? 'New Post' : 'Join & Post'}</span>
            </button>
          </nav>
        </div>

        <div className="sidebar-footer">
          {currentUser ? (
            <>
              <div className="sidebar-user">
                <Avatar name={currentUser.displayName} src={currentUser.avatarUrl} size="md" />
                <div className="sidebar-user-meta">
                  <span className="sidebar-user-name">{currentUser.displayName}</span>
                  <span className="sidebar-user-handle">@{currentUser.username}</span>
                </div>
              </div>
              <button
                type="button"
                className="nav-item"
                onClick={handleSignOut}
              >
                <LogOut size={18} />
                <span>Sign Out</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setAuthModalMode('login')}
            >
              Sign In
            </button>
          )}
        </div>
      </aside>

      {/* Mobile Compact Top Bar */}
      <header className="mobile-topbar">
        <a
          href="#top"
          className="brand-mark"
          onClick={(e) => {
            e.preventDefault();
            handleSelectNav('latest');
          }}
        >
          Commons
        </a>
        {currentUser ? (
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={handleSignOut}
          >
            <LogOut size={15} />
            <span>Sign Out</span>
          </button>
        ) : (
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => setAuthModalMode('login')}
          >
            Sign In
          </button>
        )}
      </header>

      {/* Main Public Feed Column */}
      <main id="top" className="feed-column">
        <div className="feed-header">
          <div className="feed-title-wrap">
            <h1 className="feed-title">{headerMeta.title}</h1>
            <p className="feed-subtitle">
              {headerMeta.subtitle}
              {!selectedAuthor && filter === 'latest' && !searchQuery && stats
                ? ` · ${stats.totalPosts} posts · ${stats.totalMembers} members`
                : ''}
            </p>
          </div>

          <div className="feed-search">
            <Search size={16} className="feed-search-icon" aria-hidden="true" />
            <input
              type="search"
              className="feed-search-input"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search posts or users"
              aria-label="Search posts or usernames"
            />
            {searchInput && (
              <button
                type="button"
                className="feed-search-clear"
                aria-label="Clear search"
                onClick={() => setSearchInput('')}
              >
                <X size={14} />
              </button>
            )}
          </div>
        </div>

        <PostComposer
          user={currentUser}
          onPostCreated={handlePostCreated}
          onOpenAuth={(mode) => setAuthModalMode(mode)}
          onDemoLogin={() => void handleDemoLogin()}
          textareaRef={composerRef}
        />

        <div className="filter-bar">
          <div className="filter-tabs" role="tablist" aria-label="Filter feed posts">
            <button
              type="button"
              role="tab"
              aria-selected={filter === 'latest'}
              className={`filter-tab ${filter === 'latest' ? 'is-active' : ''}`}
              onClick={() => setFilter('latest')}
            >
              Latest
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={filter === 'popular'}
              className={`filter-tab ${filter === 'popular' ? 'is-active' : ''}`}
              onClick={() => setFilter('popular')}
            >
              Popular
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={filter === 'media'}
              className={`filter-tab ${filter === 'media' ? 'is-active' : ''}`}
              onClick={() => setFilter('media')}
            >
              Photos
            </button>
            {currentUser && (
              <button
                type="button"
                role="tab"
                aria-selected={filter === 'mine'}
                className={`filter-tab ${filter === 'mine' ? 'is-active' : ''}`}
                onClick={() => setFilter('mine')}
              >
                My Posts
              </button>
            )}
          </div>

          {selectedAuthor && (
            <div className="active-author-note">
              <span>Filtered by @{selectedAuthor}</span>
              <button
                type="button"
                className="active-author-clear"
                onClick={() => setSelectedAuthor('')}
              >
                Show all
              </button>
            </div>
          )}
        </div>

        {feedError && (
          <div className="inline-error feed-error-row" role="alert">
            <span>{feedError}</span>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                void fetchPosts(1, false);
                void fetchStats();
              }}
            >
              Retry
            </button>
          </div>
        )}

        {loading ? (
          <div className="post-list" aria-busy="true" aria-label="Loading posts">
            {[0, 1, 2].map((item) => (
              <div key={item} className="skeleton-card">
                <div className="skeleton-row">
                  <div
                    className="skeleton-block"
                    style={{ width: 40, height: 40, borderRadius: '9999px' }}
                  />
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6, flex: 1 }}>
                    <div className="skeleton-block" style={{ width: 140, height: 14 }} />
                    <div className="skeleton-block" style={{ width: 96, height: 12 }} />
                  </div>
                </div>
                <div className="skeleton-block" style={{ width: '92%', height: 14 }} />
                <div className="skeleton-block" style={{ width: '68%', height: 14 }} />
              </div>
            ))}
          </div>
        ) : posts.length === 0 ? (
          <div className="empty-state">
            <h2 className="empty-state-title">No posts found</h2>
            <p className="empty-state-desc">
              {selectedAuthor || searchQuery
                ? 'Try clearing your filter or searching for a different keyword.'
                : filter === 'mine'
                ? 'You have not shared any posts yet. Write your first update above.'
                : 'Be the first member to publish a post in the community feed.'}
            </p>
            {selectedAuthor || searchQuery ? (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  setSelectedAuthor('');
                  setSearchInput('');
                  setFilter('latest');
                }}
              >
                Reset Filters
              </button>
            ) : (
              filter !== 'mine' && (
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={seeding}
                  onClick={() => void handleSeedSampleData()}
                >
                  {seeding ? 'Loading sample posts...' : 'Load Sample Posts'}
                </button>
              )
            )}
          </div>
        ) : (
          <div className="post-list">
            {posts.map((post) => (
              <PostCard
                key={post.id}
                post={post}
                currentUser={currentUser}
                onToggleLike={(p) => void handleToggleLike(p)}
                onAddComment={handleAddComment}
                onDeleteComment={handleDeleteComment}
                onDeletePost={handleDeletePost}
                onSelectAuthor={handleSelectAuthor}
                onOpenLikes={(p) => setLikesModalPost(p)}
                onOpenImage={(src, alt) => setLightbox({ src, alt })}
                onRequireAuth={() => setAuthModalMode('login')}
              />
            ))}
          </div>
        )}

        {!loading && total > 0 && (
          <div className="pagination-bar">
            {hasMore && (
              <button
                type="button"
                className="btn btn-secondary"
                disabled={loadingMore}
                onClick={() => void fetchPosts(page + 1, true)}
              >
                {loadingMore ? 'Loading more...' : 'Load More Posts'}
              </button>
            )}
            <p className="pagination-count">
              Showing {posts.length} of {total} {total === 1 ? 'post' : 'posts'}
            </p>
          </div>
        )}
      </main>

      {/* Desktop Right Sticky Rail */}
      <aside className="right-rail" aria-label="Community overview">
        <section className="rail-panel">
          <h2 className="rail-title">Community Activity</h2>
          <div className="stats-grid">
            <div className="stat-cell">
              <span className="stat-value">{stats ? stats.totalPosts : '—'}</span>
              <span className="stat-label">Posts</span>
            </div>
            <div className="stat-cell">
              <span className="stat-value">{stats ? stats.totalMembers : '—'}</span>
              <span className="stat-label">Members</span>
            </div>
            <div className="stat-cell">
              <span className="stat-value">{stats ? stats.totalLikes : '—'}</span>
              <span className="stat-label">Likes</span>
            </div>
          </div>
        </section>

        {stats && stats.contributors.length > 0 && (
          <section className="rail-panel">
            <h2 className="rail-title">Top Contributors</h2>
            <div className="contributor-list">
              {stats.contributors.map((member) => (
                <button
                  key={member.username}
                  type="button"
                  className={`contributor-row ${
                    selectedAuthor === member.username ? 'is-active' : ''
                  }`}
                  onClick={() => handleSelectAuthor(member.username)}
                >
                  <Avatar name={member.displayName} src={member.avatarUrl} size="sm" />
                  <div className="contributor-meta">
                    <span className="contributor-name">{member.displayName}</span>
                    <span className="contributor-sub tabular">
                      {member.postsCount} {member.postsCount === 1 ? 'post' : 'posts'} ·{' '}
                      {member.likesReceived} {member.likesReceived === 1 ? 'like' : 'likes'}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}

        {!currentUser && (
          <section className="rail-panel">
            <h2 className="rail-title">Join Commons</h2>
            <p className="rail-desc">
              Sign up with your email to post text or images, like updates, and join comment
              threads.
            </p>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setAuthModalMode('signup')}
            >
              Create Account
            </button>
          </section>
        )}
      </aside>

      {/* TaskPlanet-inspired Mobile Bottom Navigation */}
      <nav className="mobile-bottomnav" aria-label="Mobile navigation">
        <button
          type="button"
          className={`bottomnav-btn ${filter === 'latest' && !selectedAuthor ? 'is-active' : ''}`}
          onClick={() => handleSelectNav('latest')}
        >
          <Home size={20} />
          <span>Feed</span>
        </button>
        <button
          type="button"
          className={`bottomnav-btn ${filter === 'popular' && !selectedAuthor ? 'is-active' : ''}`}
          onClick={() => handleSelectNav('popular')}
        >
          <Flame size={20} />
          <span>Popular</span>
        </button>
        <button
          type="button"
          className="bottomnav-btn is-create"
          onClick={handleFocusComposer}
        >
          <PlusSquare size={22} />
          <span>Post</span>
        </button>
        <button
          type="button"
          className={`bottomnav-btn ${filter === 'media' && !selectedAuthor ? 'is-active' : ''}`}
          onClick={() => handleSelectNav('media')}
        >
          <ImageIcon size={20} />
          <span>Photos</span>
        </button>
        <button
          type="button"
          className={`bottomnav-btn ${filter === 'mine' ? 'is-active' : ''}`}
          onClick={() => (currentUser ? handleSelectNav('mine') : setAuthModalMode('login'))}
        >
          <UserIcon size={20} />
          <span>{currentUser ? 'Mine' : 'Account'}</span>
        </button>
      </nav>

      {/* Modals */}
      {authModalMode && (
        <AuthModal
          initialMode={authModalMode}
          onClose={() => setAuthModalMode(null)}
          onAuthenticated={handleAuthenticated}
        />
      )}

      {likesModalPost && (
        <LikesModal
          post={likesModalPost}
          onClose={() => setLikesModalPost(null)}
          onSelectUsername={handleSelectAuthor}
        />
      )}

      {lightbox && (
        <LightboxModal
          src={lightbox.src}
          alt={lightbox.alt}
          onClose={() => setLightbox(null)}
        />
      )}

      {toast && (
        <div
          className={`toast ${toast.kind === 'error' ? 'is-error' : 'is-success'}`}
          role="status"
          aria-live="polite"
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}
