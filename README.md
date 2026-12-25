# Krikbuzz Live
Node 24 and npm ci. Run bash scripts/build.sh and bash tests/test.sh for an isolated Worker database, API contract and 50 WebSockets. For local use run node_modules/.bin/wrangler d1 execute DB --local --file drizzle/0000_match.sql then npm run dev. Set ADMIN_PASSWORD (12+ chars), GROQ_API_KEY and PUSH_PRIVATE/PUSH_PUBLIC as runtime secrets only. The default uses local moderation and grounded templates.

## Private match centre

The private deployment uses platform identity for the owner setup dialog. The hosting gateway must strip caller-supplied identity headers. Do not trust those headers on a direct self-hosted server. Leave OWNER_EMAIL and VAULT_KEY unset there. Public signup never grants admin rights. The owner may explicitly switch to a separate admin session to call POST /api/matches/demo/simulate. For self-hosting use ADMIN_PASSWORD and the admin@krikbuzz.local login.

For private hosting configure OWNER_EMAIL and VAULT_KEY (32 random bytes encoded as hex) in the host's secret manager. The owner may verify a Groq key in AI setup. The app encrypts this credential with AES-GCM before storage. Disconnect removes the encrypted credential. Existing match history stays intact. Rotation of the vault key requires reconnecting Groq. Chat and questions may be transmitted to Groq. The app limits calls to 6/minute and 80/day, caches templates by delivery type and falls back to local commentary, a local abuse classifier and deterministic stats. Output intent identifiers select code-computed stats. No generated numbers are used for Q&A.

While spectators are connected the match uses a 2700 ms clock. When idle, elapsed balls are materialized on demand in transactional groups, up to 3840 per request. Socket replay starts after the last acknowledged seq. The browser switches to HTTP sync during socket failures. A gateway must support WebSocket upgrade for the full realtime contract. For large deployments split writers by match, share event streams across replica hubs, limit replay and cache aggregate queries.

Run node tests/controls.mjs and node tests/integration.mjs after build for UI event tests and SQLite with mocked Groq. bash tests/test.sh runs isolated local contract and WebSocket tests. No hosted credentials are in the repository.

## Live Demo
https://krikbuzz.krikbuzz-live-11.workers.dev/

## Environment Setup
Copy .env.example to .dev.vars and configure runtime credentials. Never commit actual secrets.

## Test Logins
- Fan: Create an account using signup.
- Local Admin: admin@krikbuzz.local
- Password: Configure ADMIN_PASSWORD locally with 12 or more characters.

## Feature Status
- Authentication and authorization: Implemented
- Live match simulation: Implemented
- WebSocket and reconnect: Locally tested
- Predictions and leaderboard: Locally tested
- Chat and moderation: Implemented
- AI commentary and Ask Match: Implemented
- AI innings summary: Implemented
- Offline PWA: Implemented
- Voice input: Browser dependent
- Wicket alerts: Open-tab verified
- Closed-tab notifications: Unresolved

## AI Usage Log
- ChatGPT assisted with development, debugging, documentation and deployment.
- Groq supports commentary, moderation, match questions and highlights.
- Statistical answers use recorded match data.
- Local fallback maintains availability.

## Testing and Limitations
50 concurrent WebSocket clients tested locally. Production latency exceeded the one-second target during testing. Production reconnect and scoring require further verification.
