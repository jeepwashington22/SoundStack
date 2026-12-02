# SoundStack

SoundStack is a Vue 3 + TypeScript music and social listening app backed by a modular Express, MongoDB, and Socket.IO API.

## Requirements

- Node.js 20+
- npm 10+
- MongoDB 6+

## Local development

1. Copy `server/.env.example` to `server/.env` and set `MONGODB_URI` and a random `JWT_SECRET` of at least 32 characters. Register a Jamendo developer application at https://devportal.jamendo.com and set its client ID as `JAMENDO_CLIENT_ID` to enable the licensed music catalog. If Node cannot resolve MongoDB Atlas SRV records through the system DNS, optionally set `MONGODB_DNS_SERVERS` to a comma-separated DNS server list, such as `1.1.1.1,1.0.0.1`. To enable password recovery, also configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, and `SMTP_FROM` for your email provider. `CLIENT_ORIGIN` must point to the client URL users open.
2. From this directory, install dependencies with `npm install`.
3. Start both apps with `npm run dev`.
4. Open `http://localhost:5173` for the public SoundStack introduction or `http://localhost:5173/app` to go directly to the listening experience. The API health check is at `http://localhost:4000/health`.

Useful scripts: `npm run typecheck`, `npm test`, and `npm run build`.

## Implemented foundation

- Domain models: User, Song, Album, Friendship, Message, JamSession, and PlayHistory.
- Registration/login with password hashing, short-lived JWT access tokens, and rotating HttpOnly refresh cookies.
- Responsive sign-in and account creation pages, plus a rate-limited email password-reset flow with single-use, hashed, expiring reset tokens. SMTP is required only when a reset is requested.
- Jamendo catalog search and playback use the server-side `JAMENDO_CLIENT_ID`, with Jamendo track attribution and license links. Follow Jamendo's API and each track's license terms.
- A public landing page introduces SoundStack, its overview, features, and platform background before the app.
- The client includes original, locally generated demo audio loops as a fallback when Jamendo is not configured or available.
- Public music search and genre listing; authenticated album CRUD and track management.
- Searchable friend discovery, incoming/outgoing request management, friend removal, live listening presence, friend-only messaging with typing/read receipts, and shareable public song/album cards.
- Authenticated Socket.IO with runtime-validated event payloads for friend presence, host-controlled Jam playback, shared queues, direct messages, typing state, and read receipts.
- Play-history ingestion, personal/global most-played rankings, and `GET /api/v1/analytics/wrapped?year=2026` aggregation of qualifying (>30 second) listens.
- Responsive dark Vue experience with a demo library, local player controls, friend activity, and Jam/chat entry points.

The Jamendo catalog is queried through `GET /api/v1/music/catalog`; its client ID stays in the server environment. In development the HTTP API can start while MongoDB is unavailable so catalog browsing remains usable; database-dependent routes return `503` and the server retries the connection. Production startup still requires MongoDB. User-uploaded media/storage needs a production object-storage adapter. For multi-instance Socket.IO, add a shared adapter (such as Redis) and durable presence coordination; in-memory adapter behavior is only suitable for a single server instance. Network conditions cannot guarantee a hard <200 ms sync bound; Jam events include server timestamps for client-side drift correction.

## API outline

- `POST /api/v1/auth/register`, `POST /api/v1/auth/login`, `POST /api/v1/auth/forgot-password`, `POST /api/v1/auth/reset-password`, `POST /api/v1/auth/refresh`, `POST /api/v1/auth/logout`, `GET/PATCH /api/v1/auth/me`
- `GET /api/v1/music/catalog` (Jamendo search with `q`, `genre`, `page`, and `limit`), `GET /api/v1/music/genres`, `GET /api/v1/music/songs`
- `GET/POST /api/v1/albums`; album detail, update, delete, and track management are under `/api/v1/albums/:albumId`
- Search people at `GET /api/v1/social/users?q=...`; manage friends at `/api/v1/social/friends`; send, accept, decline, list, or cancel requests under `/api/v1/social/requests`
- Friend-only direct-message history under `/api/v1/chat/:friendId`; real-time text, track/album sharing, typing, and read receipts use Socket.IO
- Jam creation and room management under `/api/v1/jams`; playback and queue updates use Socket.IO
- `POST /api/v1/analytics/plays`, `GET /api/v1/analytics/most-played/personal`, `GET /api/v1/analytics/most-played/trending`
- `GET /api/v1/analytics/wrapped?year=2026`

The Wrapped API aggregates play history for the requested UTC calendar year. Each history record represents one qualifying play and stores listened seconds. The report includes total minutes, qualifying plays, top five tracks, top three genres, top artist, and a simple listening-personality badge.

`JWT_SECRET` is a server-only secret. Never put it in the client environment or commit real `.env` files. Refresh tokens are stored in HttpOnly cookies; access tokens are returned in the JSON response.
