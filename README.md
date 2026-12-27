# Commons — Mini Social Post Application

A full-stack dark-theme social post application built with **React**, **pure CSS** (no TailwindCSS), **Node.js + Express**, and **MongoDB** using strictly two collections (`users` and `posts`).

## Features

- **Account Creation & Login**: Email and password authentication with salted `scrypt` password hashing and signed Bearer session tokens.
- **One-Click Demo Access**: Try posting, liking, commenting, and deleting immediately with the **Try Demo** button (`POST /api/auth/demo`).
- **Create Posts**: Publish text-only, image-only, or combined text + image posts. Supports direct file uploads (`JPEG`, `PNG`, `GIF`, `WebP`, up to 5 MB) and external `http(s)` image URLs with live preview.
- **Public Social Feed**: View posts from all users with display name, `@username`, relative timestamp, likes count, comments count, and click-to-zoom image lightbox.
- **Instant Likes & Comments**: Optimistic UI updates when liking/unliking posts. Stores the usernames of every user who liked (`likes`) or commented (`comments`) inside the post document. Click the `"Liked by ..."` summary on any post to view all usernames who liked it.
- **Filtering, Search & Pagination**: Switch between `Latest`, `Popular`, `Photos`, and `My Posts`, filter by clicking any author or top contributor, search by keyword/username, and load additional pages cleanly with `Load More Posts`.
- **Responsive Layout**: Three-column desktop layout and a sticky bottom navigation bar on mobile screens inspired by TaskPlanet's social feed navigation.
- **Owner Controls**: Post authors can delete their own posts (inline confirmation) and remove comments on their posts.

## Project Structure

```
├── backend/                  # Standalone Node.js + Express + MongoDB API (Render-ready)
│   ├── config/
│   │   └── repository.ts     # MongoDB adapter (users & posts) + local JSON fallback
│   ├── middleware/
│   │   └── auth.ts           # Bearer token authentication middleware
│   ├── models/
│   │   ├── User.ts           # Mongoose schema for "users" collection
│   │   └── Post.ts           # Mongoose schema for "posts" collection
│   ├── routes/
│   │   ├── authRoutes.ts     # /api/auth/signup, /login, /me, /demo
│   │   ├── postRoutes.ts     # /api/posts, /stats, /:id/like, /:id/comments
│   │   └── uploadRoutes.ts   # /api/uploads (validated image storage)
│   ├── utils/
│   │   ├── security.ts       # Hashing, HMAC tokens, validation, rate limiting
│   │   └── seedData.ts       # 10 sample posts and 6 community members
│   ├── app.ts                # Express app factory (CORS, headers, static /uploads)
│   ├── server.ts             # Standalone API entrypoint (port 5000)
│   ├── package.json          # Standalone backend dependencies for Render
│   └── .env.example
├── src/                      # React + pure CSS frontend (Vercel / Netlify-ready)
│   ├── components/           # Avatar, AuthModal, PostComposer, PostCard, LikesModal, LightboxModal
│   ├── data/
│   │   └── sampleSeed.ts     # Matching sample dataset for static-only previews
│   ├── services/
│   │   ├── api.ts            # REST API client (supports VITE_API_URL)
│   │   └── localFallback.ts  # Resilient two-collection browser fallback for static previews
│   ├── styles/               # Modular dark-theme pure CSS (tokens, layout, components)
│   ├── types/
│   └── utils/
├── server.ts                 # Combined Express + Vite server (port 3000)
├── vercel.json               # SPA rewrite config for Vercel
└── index.html
```

## Database Schema (Strictly 2 Collections)

1. **`users`**: `username` (unique), `displayName`, `email` (unique), `passwordHash`, `avatarUrl`, `bio`, `createdAt`
2. **`posts`**: `authorId`, `username`, `displayName`, `avatarUrl`, `content`, `imageUrl`, `likes: [{ userId, username }]`, `comments: [{ _id, userId, username, displayName, avatarUrl, text, createdAt }]`, `createdAt`

When `MONGODB_URI` is configured with a valid `mongodb://` or `mongodb+srv://` URI, data persists directly to MongoDB / MongoDB Atlas via Mongoose and seeds the 10 sample posts automatically if the database is empty.

## Running Locally

### Option 1: Combined Full-Stack Server (Recommended)
```bash
npm install
npm run dev
```
Open `http://localhost:3000`.

### Option 2: Separate Backend + Frontend
```bash
# Terminal 1 — Backend (port 5000)
cd backend
npm install
npm run dev

# Terminal 2 — Frontend (port 5173, proxies /api -> localhost:5000)
npx vite
```

## Deployment Guide

### 1. Database (MongoDB Atlas)
1. Create a free M0 cluster on MongoDB Atlas.
2. Create a database user and allow network access (`0.0.0.0/0` for Render).
3. Copy your full connection string starting with `mongodb+srv://...`.

### 2. Backend (Render)
1. Create a new **Web Service** pointing to your GitHub repo.
2. **Root Directory**: `backend`
3. **Build Command**: `npm install`
4. **Start Command**: `npm start`
5. **Environment Variables**:
   - `MONGODB_URI`: your full `mongodb+srv://...` connection string
   - `ALLOWED_ORIGIN`: your deployed frontend URL (e.g., `https://your-app.vercel.app`)

### 3. Frontend (Vercel / Netlify)
1. Import your GitHub repo into Vercel (keep Root Directory as repo root).
2. **Build Command**: `npm run build`
3. **Output Directory**: `dist`
4. **Environment Variable**:
   - `VITE_API_URL`: your deployed Render backend URL (e.g., `https://commons-api.onrender.com`)
