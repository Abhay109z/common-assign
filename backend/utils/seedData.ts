import crypto from 'node:crypto';
import type { StoredPost, StoredUser } from '../types.ts';
import { hashPassword } from './security.ts';

function hoursAgo(hours: number): string {
  return new Date(Date.now() - hours * 60 * 60 * 1000).toISOString();
}

export function buildSeedData(): { users: StoredUser[]; posts: StoredPost[] } {
  // Seeded community accounts use unique random unreachable passwords; visitors create their own account via Sign Up.
  const lockedHash = () => hashPassword(crypto.randomBytes(24).toString('hex'));

  const users: StoredUser[] = [
    {
      id: 'u_rohan',
      username: 'rohan.k',
      displayName: 'Rohan Kulkarni',
      email: 'rohan@commons.example',
      passwordHash: lockedHash(),
      avatarUrl: '/src/assets/images/avatar_rohan_1798296533848.jpg',
      bio: 'Backend engineer writing about APIs, systems, and quiet desk setups.',
      createdAt: hoursAgo(420),
    },
    {
      id: 'u_maya',
      username: 'maya_chen',
      displayName: 'Maya Chen',
      email: 'maya@commons.example',
      passwordHash: lockedHash(),
      avatarUrl: '/src/assets/images/avatar_maya_1798296536999.jpg',
      bio: 'Product designer focused on readable interfaces and dark-mode ergonomics.',
      createdAt: hoursAgo(380),
    },
    {
      id: 'u_kabir',
      username: 'kabir.s',
      displayName: 'Kabir Sharma',
      email: 'kabir@commons.example',
      passwordHash: lockedHash(),
      avatarUrl: '',
      bio: 'Full-stack developer, weekend hiker, and amateur 35mm shooter.',
      createdAt: hoursAgo(310),
    },
    {
      id: 'u_ananya',
      username: 'ananya.r',
      displayName: 'Ananya Rao',
      email: 'ananya@commons.example',
      passwordHash: lockedHash(),
      avatarUrl: '',
      bio: 'Mobile & web engineer exploring performance and accessible typography.',
      createdAt: hoursAgo(260),
    },
    {
      id: 'u_daniel',
      username: 'daniel.o',
      displayName: 'Daniel Okafor',
      email: 'daniel@commons.example',
      passwordHash: lockedHash(),
      avatarUrl: '',
      bio: 'Street photographer and frontend craft enthusiast.',
      createdAt: hoursAgo(220),
    },
    {
      id: 'u_priya',
      username: 'priya_nair',
      displayName: 'Priya Nair',
      email: 'priya@commons.example',
      passwordHash: lockedHash(),
      avatarUrl: '',
      bio: 'Data engineer who drinks way too much pour-over coffee.',
      createdAt: hoursAgo(180),
    },
    {
      id: 'u_vikram',
      username: 'vikram.m',
      displayName: 'Vikram Mehta',
      email: 'vikram@commons.example',
      passwordHash: lockedHash(),
      avatarUrl: '',
      bio: 'DevOps engineer keeping small deploys boring, fast, and reliable.',
      createdAt: hoursAgo(170),
    },
    {
      id: 'u_nisha',
      username: 'nisha.d',
      displayName: 'Nisha Desai',
      email: 'nisha@commons.example',
      passwordHash: lockedHash(),
      avatarUrl: '',
      bio: 'QA lead and accessibility advocate who notices every broken tab stop.',
      createdAt: hoursAgo(166),
    },
  ];

  const posts: StoredPost[] = [
    {
      id: 'p_01',
      authorId: 'u_rohan',
      username: 'rohan.k',
      displayName: 'Rohan Kulkarni',
      avatarUrl: '/src/assets/images/avatar_rohan_1798296533848.jpg',
      content:
        'Switched to a single 27-inch monitor and a warm desk lamp for evening coding sessions. Fewer open windows, faster context switching, and my eyes finally stop straining after 8 PM.',
      imageUrl: '/src/assets/images/post_workspace_desk_1798296533356.jpg',
      likes: [
        { userId: 'u_maya', username: 'maya_chen' },
        { userId: 'u_kabir', username: 'kabir.s' },
        { userId: 'u_ananya', username: 'ananya.r' },
        { userId: 'u_daniel', username: 'daniel.o' },
      ],
      comments: [
        {
          id: 'c_01',
          userId: 'u_maya',
          username: 'maya_chen',
          displayName: 'Maya Chen',
          avatarUrl: '/src/assets/images/avatar_maya_1798296536999.jpg',
          text: 'That warm bulb next to cool twilight outside is a great balance. What keycaps are those?',
          createdAt: hoursAgo(1.5),
        },
        {
          id: 'c_02',
          userId: 'u_rohan',
          username: 'rohan.k',
          displayName: 'Rohan Kulkarni',
          avatarUrl: '/src/assets/images/avatar_rohan_1798296533848.jpg',
          text: 'Matte PBT black-on-black. Zero shine even after a year of daily use.',
          createdAt: hoursAgo(1.1),
        },
      ],
      createdAt: hoursAgo(2),
    },
    {
      id: 'p_02',
      authorId: 'u_ananya',
      username: 'ananya.r',
      displayName: 'Ananya Rao',
      avatarUrl: '',
      content:
        'Unpopular opinion for side projects: keeping your MongoDB schema to two clean collections beats premature normalization every single time. Ship the feature, measure actual query patterns, and split only when data demands it.',
      imageUrl: '',
      likes: [
        { userId: 'u_rohan', username: 'rohan.k' },
        { userId: 'u_priya', username: 'priya_nair' },
        { userId: 'u_kabir', username: 'kabir.s' },
      ],
      comments: [
        {
          id: 'c_03',
          userId: 'u_priya',
          username: 'priya_nair',
          displayName: 'Priya Nair',
          avatarUrl: '',
          text: 'Agreed. Embedded likes and comments on a post document make feed reads practically instantaneous.',
          createdAt: hoursAgo(40),
        },
      ],
      createdAt: hoursAgo(42),
    },
    {
      id: 'p_03',
      authorId: 'u_maya',
      username: 'maya_chen',
      displayName: 'Maya Chen',
      avatarUrl: '/src/assets/images/avatar_maya_1798296536999.jpg',
      content:
        'Quiet twenty minutes before standup: Ethiopian single origin, paper notebook, and sketching out the mobile bottom navigation states before touching Figma.',
      imageUrl: '/src/assets/images/post_coffee_morning_1798296534742.jpg',
      likes: [
        { userId: 'u_priya', username: 'priya_nair' },
        { userId: 'u_daniel', username: 'daniel.o' },
        { userId: 'u_rohan', username: 'rohan.k' },
        { userId: 'u_ananya', username: 'ananya.r' },
        { userId: 'u_kabir', username: 'kabir.s' },
      ],
      comments: [
        {
          id: 'c_04',
          userId: 'u_daniel',
          username: 'daniel.o',
          displayName: 'Daniel Okafor',
          avatarUrl: '',
          text: 'Sketching flows on paper always catches awkward thumb-reach issues faster than jumping straight to code.',
          createdAt: hoursAgo(4.1),
        },
      ],
      createdAt: hoursAgo(5),
    },
    {
      id: 'p_04',
      authorId: 'u_daniel',
      username: 'daniel.o',
      displayName: 'Daniel Okafor',
      avatarUrl: '',
      content:
        'Walked home ten minutes after a heavy downpour. Wet cobblestones turn ordinary streetlamps into the cleanest leading lines.',
      imageUrl: '/src/assets/images/post_city_night_1798296537392.jpg',
      likes: [
        { userId: 'u_maya', username: 'maya_chen' },
        { userId: 'u_kabir', username: 'kabir.s' },
      ],
      comments: [],
      createdAt: hoursAgo(12),
    },
    {
      id: 'p_05',
      authorId: 'u_priya',
      username: 'priya_nair',
      displayName: 'Priya Nair',
      avatarUrl: '',
      content:
        'Small pagination tip for React feeds: always render an explicit count alongside your Load More control and avoid resetting scroll position when appending page 2+. Feels way calmer than jittery infinite scroll.',
      imageUrl: '',
      likes: [
        { userId: 'u_rohan', username: 'rohan.k' },
        { userId: 'u_maya', username: 'maya_chen' },
        { userId: 'u_ananya', username: 'ananya.r' },
      ],
      comments: [
        {
          id: 'c_05',
          userId: 'u_rohan',
          username: 'rohan.k',
          displayName: 'Rohan Kulkarni',
          avatarUrl: '/src/assets/images/avatar_rohan_1798296533848.jpg',
          text: 'Plus you can actually reach the footer when needed.',
          createdAt: hoursAgo(48),
        },
      ],
      createdAt: hoursAgo(52),
    },
    {
      id: 'p_06',
      authorId: 'u_kabir',
      username: 'kabir.s',
      displayName: 'Kabir Sharma',
      avatarUrl: '',
      content:
        'Cleared the treeline just before sunrise and the entire valley was sitting under a solid blanket of fog. Cold hands, zero cell signal, best morning of the month.',
      imageUrl: '/src/assets/images/post_mountain_trail_1798296535419.jpg',
      likes: [
        { userId: 'u_rohan', username: 'rohan.k' },
        { userId: 'u_maya', username: 'maya_chen' },
        { userId: 'u_daniel', username: 'daniel.o' },
        { userId: 'u_priya', username: 'priya_nair' },
        { userId: 'u_ananya', username: 'ananya.r' },
      ],
      comments: [
        {
          id: 'c_06',
          userId: 'u_kabir',
          username: 'kabir.s',
          displayName: 'Kabir Sharma',
          avatarUrl: '',
          text: 'For anyone asking, this was roughly 45 minutes above the north trailhead.',
          createdAt: hoursAgo(16),
        },
        {
          id: 'c_07',
          userId: 'u_ananya',
          username: 'ananya.r',
          displayName: 'Ananya Rao',
          avatarUrl: '',
          text: 'The ridge line above the cloud bank looks unreal. Definitely adding this to my weekend list.',
          createdAt: hoursAgo(14),
        },
      ],
      createdAt: hoursAgo(18),
    },
    {
      id: 'p_07',
      authorId: 'u_rohan',
      username: 'rohan.k',
      displayName: 'Rohan Kulkarni',
      avatarUrl: '/src/assets/images/avatar_rohan_1798296533848.jpg',
      content:
        'Optimistic UI updates for likes make a social feed feel twice as responsive. Update the heart and counter immediately, call the API in the background, and gracefully roll back if the request fails.',
      imageUrl: '',
      likes: [
        { userId: 'u_ananya', username: 'ananya.r' },
        { userId: 'u_priya', username: 'priya_nair' },
      ],
      comments: [],
      createdAt: hoursAgo(64),
    },
    {
      id: 'p_08',
      authorId: 'u_maya',
      username: 'maya_chen',
      displayName: 'Maya Chen',
      avatarUrl: '/src/assets/images/avatar_maya_1798296536999.jpg',
      content:
        'Dark mode checklist I actually use on every project: skip pure #000000 backgrounds, keep borders subtle at 1px, avoid glowing accents, and bump muted label contrast past 4.5:1 so timestamps remain readable.',
      imageUrl: '',
      likes: [
        { userId: 'u_rohan', username: 'rohan.k' },
        { userId: 'u_daniel', username: 'daniel.o' },
        { userId: 'u_kabir', username: 'kabir.s' },
        { userId: 'u_priya', username: 'priya_nair' },
      ],
      comments: [
        {
          id: 'c_08',
          userId: 'u_daniel',
          username: 'daniel.o',
          displayName: 'Daniel Okafor',
          avatarUrl: '',
          text: 'Graphite neutrals over pure black makes such a big difference for photo feeds.',
          createdAt: hoursAgo(62),
        },
      ],
      createdAt: hoursAgo(68),
    },
    {
      id: 'p_09',
      authorId: 'u_kabir',
      username: 'kabir.s',
      displayName: 'Kabir Sharma',
      avatarUrl: '',
      content:
        'Reminder to test your mobile layout with one thumb before shipping: bottom navigation actions should sit within comfortable reach and every tap target should stay at least 44px tall.',
      imageUrl: '',
      likes: [
        { userId: 'u_maya', username: 'maya_chen' },
        { userId: 'u_ananya', username: 'ananya.r' },
        { userId: 'u_rohan', username: 'rohan.k' },
      ],
      comments: [
        {
          id: 'c_09',
          userId: 'u_maya',
          username: 'maya_chen',
          displayName: 'Maya Chen',
          avatarUrl: '/src/assets/images/avatar_maya_1798296536999.jpg',
          text: 'Especially critical for the Like and Comment buttons on feed cards.',
          createdAt: hoursAgo(76),
        },
      ],
      createdAt: hoursAgo(82),
    },
    {
      id: 'p_10',
      authorId: 'u_daniel',
      username: 'daniel.o',
      displayName: 'Daniel Okafor',
      avatarUrl: '',
      content:
        'Clean pure CSS with custom properties feels refreshing on smaller apps. Zero build-plugin surprises, easy dark-theme palette tuning, and super readable component stylesheets.',
      imageUrl: '',
      likes: [
        { userId: 'u_priya', username: 'priya_nair' },
        { userId: 'u_rohan', username: 'rohan.k' },
      ],
      comments: [],
      createdAt: hoursAgo(96),
    },
    {
      id: 'p_11',
      authorId: 'u_vikram',
      username: 'vikram.m',
      displayName: 'Vikram Mehta',
      avatarUrl: '',
      content:
        'Deployment checklist that saved me from three late-night bugs this month: normalize trailing slashes in ALLOWED_ORIGIN, expose a lightweight /api/health route, and verify your build with NODE_ENV=production locally before pushing.',
      imageUrl: '',
      likes: [
        { userId: 'u_rohan', username: 'rohan.k' },
        { userId: 'u_ananya', username: 'ananya.r' },
        { userId: 'u_nisha', username: 'nisha.d' },
        { userId: 'u_priya', username: 'priya_nair' },
      ],
      comments: [
        {
          id: 'c_10',
          userId: 'u_rohan',
          username: 'rohan.k',
          displayName: 'Rohan Kulkarni',
          avatarUrl: '/src/assets/images/avatar_rohan_1798296533848.jpg',
          text: 'Trailing slash mismatches in CORS headers trip up almost every first Render + Vercel deploy.',
          createdAt: hoursAgo(2.2),
        },
      ],
      createdAt: hoursAgo(3),
    },
    {
      id: 'p_12',
      authorId: 'u_nisha',
      username: 'nisha.d',
      displayName: 'Nisha Desai',
      avatarUrl: '',
      content:
        'Tested a friend’s feed app with keyboard only yesterday. Focus rings on the Like, Comment, and Load More buttons took ten minutes to add and made the whole page feel noticeably sharper.',
      imageUrl: '',
      likes: [
        { userId: 'u_maya', username: 'maya_chen' },
        { userId: 'u_kabir', username: 'kabir.s' },
        { userId: 'u_vikram', username: 'vikram.m' },
      ],
      comments: [
        {
          id: 'c_11',
          userId: 'u_maya',
          username: 'maya_chen',
          displayName: 'Maya Chen',
          avatarUrl: '/src/assets/images/avatar_maya_1798296536999.jpg',
          text: 'Also checking Escape key dismissal on modals and lightboxes catches so many small snags.',
          createdAt: hoursAgo(6.5),
        },
      ],
      createdAt: hoursAgo(8),
    },
    {
      id: 'p_13',
      authorId: 'u_ananya',
      username: 'ananya.r',
      displayName: 'Ananya Rao',
      avatarUrl: '',
      content:
        'Quick note on Express upload handlers: validate the actual file magic bytes instead of trusting the Content-Type header alone. Takes about twelve lines of Node Buffer checks and avoids a whole class of bad uploads.',
      imageUrl: '',
      likes: [
        { userId: 'u_vikram', username: 'vikram.m' },
        { userId: 'u_rohan', username: 'rohan.k' },
        { userId: 'u_nisha', username: 'nisha.d' },
      ],
      comments: [],
      createdAt: hoursAgo(24),
    },
    {
      id: 'p_14',
      authorId: 'u_priya',
      username: 'priya_nair',
      displayName: 'Priya Nair',
      avatarUrl: '',
      content:
        'Added a compound index on { createdAt: -1 } for latest posts and noticed feed queries stayed flat even after loading hundreds of test entries. Simple indexes beat clever caching early on.',
      imageUrl: '',
      likes: [
        { userId: 'u_rohan', username: 'rohan.k' },
        { userId: 'u_vikram', username: 'vikram.m' },
        { userId: 'u_kabir', username: 'kabir.s' },
        { userId: 'u_daniel', username: 'daniel.o' },
      ],
      comments: [
        {
          id: 'c_12',
          userId: 'u_vikram',
          username: 'vikram.m',
          displayName: 'Vikram Mehta',
          avatarUrl: '',
          text: 'Always check explain() once before reaching for Redis.',
          createdAt: hoursAgo(28),
        },
      ],
      createdAt: hoursAgo(30),
    },
    {
      id: 'p_15',
      authorId: 'u_vikram',
      username: 'vikram.m',
      displayName: 'Vikram Mehta',
      avatarUrl: '',
      content:
        'Friday desk reset complete: wiped the dust off the mechanical board, archived old terminal tabs, and closed every PR older than a week. Ready to start Monday with a clean slate.',
      imageUrl: '',
      likes: [
        { userId: 'u_nisha', username: 'nisha.d' },
        { userId: 'u_maya', username: 'maya_chen' },
      ],
      comments: [],
      createdAt: hoursAgo(36),
    },
  ];

  return { users, posts };
}
