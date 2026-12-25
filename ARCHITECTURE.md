# Krikbuzz Live architecture

## Request flow

The browser uses REST for authentication, match snapshots, predictions,
leaderboard, chat and questions. A WebSocket carries sequenced
deliveries. The Cloudflare Worker entry point is `worker/index.js`.
Cloudflare D1 provides persistent storage. The browser client and
service worker live in `web/app.js` and `web/sw.js`.

## Ordering and reconnect

A client records the last applied sequence number. The socket contract
is `/ws?matchId=demo&since=N`. After a disconnect, request events after
N, apply consecutive events once and resume live updates. A gap can be
checked against `GET /api/matches/demo/balls?since=N`. The replay test
checks consecutive numbers across previously missed and new events.

## Authentication and fan actions

Login returns a bearer token. Signup cannot grant admin rights. Fan
requests to simulate a ball must return 403. Predictions target the next
over; duplicate or locked picks return 409. The chat test expects 422
for abusive text and 429 after five accepted messages in the rate
window.

## AI and reliability

Groq supports commentary and match questions. Recorded deliveries are
the source of truth for statistical answers. Unsupported questions
should be refused. Local commentary can appear when AI output is
unavailable; the feed must not depend on a successful model response.
Test local moderation separately from provider-backed checks.

## Wicket alerts

Open-tab alerts and background Web Push are separate delivery paths.
Background delivery requires a registered service worker, a valid
browser subscription and a successful server send. Verify with all site
tabs closed and the browser running.

## Scaling to 100,000 viewers (proposed)

Avoid one database poll or model call per viewer. Publish one ordered
event per match to fan-out gateways, cache snapshots and share
commentary per delivery. Bound slow-client queues and recover gaps
through replay. Monitor database contention, reconnect bursts, push
failures and end-to-end latency separately from the spread across
clients.

## Testing and secrets

Run `tests/check.mjs` only against an isolated instance: it creates
accounts and posts chat messages. Keep credentials out of source
control. Configure runtime secrets through Wrangler, never in browser
assets.

## Architecture Diagram

    Browser / PWA
          |
    REST + WebSocket
          |
    Cloudflare Worker
          |
          +---- Cloudflare D1
          +---- Groq AI
          +---- Web Push Service
                       |
                 Service Worker

## Data Model
- fans: User accounts and roles
- sessions: Authentication sessions
- balls: Cricket delivery records
- picks: Fan predictions
- chat: User messages
- cache: Commentary and summaries
- calls: AI usage tracking
- pushsubs: Push subscriptions

## Design Trade-offs
- D1 simplifies storage but may face contention at scale.
- WebSockets enable live updates but require reconnect handling.
- Cached AI responses reduce cost but limit variation.
- Local fallback improves reliability.
- On-demand simulation reduces idle resource usage.
- Push delivery depends on browser support and permissions.
