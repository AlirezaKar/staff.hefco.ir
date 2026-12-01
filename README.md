# Orbito HR — People Operations Platform

A complete HR / team-operations platform: hierarchy-aware teams, a task approval
workflow with an immutable audit log, per-field task visibility, team chat with
announcement channels, scheduled and instant Jitsi meetings, a global search,
notifications with an email digest, analytics, a bilingual EN/FA RTL UI and a
dark mode.

The UI follows the supplied **Orbito HR** design template (`design/index.html`):
ink `#18231f`, deep green `#17362e`, accent lime `#d8ef4c`, Manrope + Vazirmatn.

---

## Stack

| Layer      | Technology |
|------------|------------|
| Backend    | Django 5 + DRF + Channels + SimpleJWT, served by **Uvicorn** (ASGI) |
| Frontend   | React 18 + TypeScript + Vite, `src/features/*` architecture |
| Database   | MySQL 8 (SQLite automatically used for local dev & tests) |
| Realtime   | Channels + Redis channel layer, WebSocket chat with JWT auth |
| Async jobs | Celery worker + Celery Beat (daily / weekly digests) |
| Meetings   | Self-hosted Jitsi Meet (web + prosody + jicofo + jvb) |
| Gateway    | Nginx: one origin serving the SPA, `/api`, `/ws`, `/media` |
| Launcher   | `start.bat` (Windows, menu mode) + `start.sh` (Unix) |

---

## Quick start (Windows)

```bat
start.bat
```

Menu options: **1** local dev (SQLite + Vite + Uvicorn), **2** Docker Compose
full stack, **3** tests, **4** seed demo data, **5** stop local servers,
**6** URLs/credentials.

### Quick start (macOS / Linux / WSL)

```bash
./start.sh          # same menu
```

### Manual local development

On Windows, run `start-dev-server.bat` to launch Django and Vite in separate
windows. It reads server bind and port settings (`SERVER_IP`, `BACKEND_PORT`,
`FRONTEND_PORT`, `DEV_PROXY_HOST`) from the root `.env.example`; values in a
local root `.env` override those defaults. It activates `backend/.venv` and
points Vite at the configured API port. `cli.bat` uses the same settings for
its server stop/info shortcuts. The backend uses
`backend/.env` (created from `backend/.env.example` on first run); startup
runs `manage.py migrate --noinput` before Django so newly added fields are
present in existing databases. The root `.env` remains reserved for Docker Compose.

```bash
# backend
cd backend
python3 -m venv .venv && .venv/bin/pip install -r requirements/dev.txt
cp .env.example .env
.venv/bin/python manage.py migrate
.venv/bin/python manage.py seed_demo
.venv/bin/python manage.py runserver 0.0.0.0:8000

# frontend (second terminal)
cd frontend
npm install
npm run dev            # http://localhost:5173, proxies /api and /ws to :8000
```

The Windows `start.bat` menu also provides backend/frontend tests, demo seeding,
`migrate`, `makemigrations`, `createsuperuser`, `collectstatic`, `check`, and
`shell` shortcuts.

### Docker Compose

```bash
cp .env.example .env
docker compose up -d --build
docker compose exec backend python manage.py seed_demo
```

Gateway → <http://localhost:8080> · Jitsi → the host in `JITSI_DOMAIN`
(`https://meet.localhost` by default; point a real DNS name and TLS at it for
production and set `JITSI_SECRET` to enable signed JWT rooms).

---

## Demo accounts

Password for all accounts: **`demo1234`**

| Username | Role | Notes |
|----------|------|-------|
| `aria`   | CEO | Global visibility, approves, can assign |
| `samira` | HR | Global staff role under CEO — **no** private task access unless granted |
| `lina`   | Team Leader (Product) | Approves/rejects tasks of the Product team |
| `omid`   | Team Leader (Engineering) | |
| `diego`  | Team Member | Creates tasks that need approval, cannot assign |
| `sara`   | Team Member | |

---

## Domain model

```
User(position: member|leader|hr|ceo, manager)
Team(lead, created_by) ──< Membership(role, joined_at, left_at, is_active)
    └── PermissionGrant(user, team|global, permission)
Task(team, creator, assignees, status, is_draft, deadline, attachments, report_text, version)
    └── TaskEvent  (immutable append-only audit log, one per version change)
    └── TaskReport (one-to-one completion report)
ChatRoom(team, kind: group|channel, admins, permissions) ──< ChatMessage(mentions, is_edited, is_deleted)
Meeting(team, organizer, invitees, scheduled_at, jitsi_room, is_instant)
Notification(kind, is_urgent) · NotificationPreference(digest_cadence)
```

### Task lifecycle (decisions D1–D5)

Five statuses: `pending_approval`, `active`, `on_hold`, `canceled`, `completed`.

* A **Team Member** creates a task → `pending_approval`, with **no assignees**
  (only Team Leaders and above may assign people).
* The **Team Leader** approves → `active`, or rejects → the task returns to its
  creator as an editable **draft** (`is_draft=True`, a lifecycle flag, not a sixth
  status) with a reviewer note.
* Higher-ups create tasks that go straight to `active`.
* `TaskEvent` rows are append-only: attempts to `save()` an existing row or
  `delete()` one raise. Each edit bumps `version`.
* **Per-field visibility**: `description`, `assignees`, `deadline`, `attachments`
  and `report` are redacted per viewer unless they are the creator, an assignee,
  a leader, or hold the matching `task.view.*` grant for that team.
* HR is a global staff role: directory and reports, but no private task content
  without an explicit grant (D4).

### Permissions

`apps/teams/models.py::has_permission(user, code, team)` is the single source of
truth, backed by `PermissionGrant` rows plus position baselines:
`task.create`, `task.edit_own`, `task.edit_any`, `task.delete`, `task.view.*`,
`team.manage`, `team.create`, `chat.admin`, `report.write`.

### Auth

* Access token (60 min) kept **in memory only** in the SPA — never in
  localStorage.
* Refresh token (7 days) in an **httpOnly, SameSite=Lax cookie** scoped to
  `/api/auth/`; every request refreshes silently on a 401.
* WebSocket auth: `?token=<access>` validated inside the consumer before the
  handshake succeeds — unauthenticated sockets get closed with code 4401.
* CORS allows only the dev frontend origin; in production everything shares one
  Nginx origin.

---

## API surface

| Method | Endpoint | Purpose |
|--------|----------|---------|
| POST | `/api/auth/login/` | username+password → access token + refresh cookie |
| POST | `/api/auth/refresh/` | rotate refresh cookie → new access token |
| POST | `/api/auth/logout/` | clear the cookie |
| GET  | `/api/auth/me/` | current user |
| GET  | `/api/accounts/`, `/api/accounts/org-chart/` | directory, org chart |
| CRUD | `/api/teams/teams/`, `/memberships/`, `/permissions/` | teams & grants |
| CRUD | `/api/tasks/` | tasks (filter `?team=&status=&is_draft=`, search `?search=`) |
| POST | `/api/tasks/{id}/approve/`, `/reject/`, `/resubmit/` | approval workflow |
| GET  | `/api/tasks/{id}/events/` | immutable activity log |
| POST | `/api/tasks/{id}/report/` | completion report |
| GET  | `/api/reports/analytics/` | completion trend + workload |
| CRUD | `/api/chat/rooms/`, `/api/chat/messages/` | group chats & channels |
| GET  | `/api/chat/search/?q=` | searchable history |
| WS   | `/ws/chat/{room_id}/?token=…` | realtime chat |
| CRUD | `/api/meetings/` + `/api/meetings/{id}/join/` | Jitsi rooms & JWT |
| CRUD | `/api/notifications/` + `mark_all_read/` | inbox |
| GET/PUT | `/api/notifications/preferences/mine/`, `update_mine/` | digest cadence |
| GET  | `/api/search/?q=` | global search (tasks, people, teams) |
| GET  | `/api/health/` | liveness probe |

---

## Project layout

```
backend/
  config/            settings (base/dev/prod/test), urls, asgi, celery
  apps/accounts/     User model, auth views, directory, search, org chart
  apps/teams/        Team, Membership, PermissionGrant, has_permission()
  apps/tasks/        Task, TaskEvent, TaskReport, workflow actions, analytics
  apps/chat/         ChatRoom, ChatMessage, DRF views, Channels consumer
  apps/meetings/     Meeting model + Jitsi JWT helper
  apps/notifications/ Notification, preferences, Celery digest tasks
  apps/leave/        Phase 2 placeholder (folder only, per decision D11)
frontend/
  src/features/{auth,tasks,teams,chat,meetings,directory,notifications,reports,settings}
      api/   hooks/   components/
  src/pages/         one page per nav item
  src/lib/           api client, i18n (EN/FA + RTL), types, formatters
  src/app/           App shell, router, sidebar
nginx/default.conf   single-origin gateway (SPA + /api + /ws + /media)
docker-compose.yml   mysql, redis, backend, celery, celery-beat, frontend,
                     nginx, jitsi (web/prosody/jicofo/jvb)
start.bat / start.sh menu launcher
design/index.html    original Orbito HR UI reference
spec.md              the specification this implementation follows
```

## Tests

```bash
cd backend && DJANGO_SETTINGS_MODULE=config.settings.test .venv/bin/python -m pytest
cd frontend && npm test
python3 scripts/e2e_check.py        # black-box run against a live stack (docker gateway :8080)
```

Backend tests cover the approval workflow, assignee rules, per-field
redaction, immutable events, channel write rules, @mention notifications,
Jitsi tokens, global search and analytics. Frontend tests cover the API client
contract, formatting and the position-hierarchy helpers.

## Chat permissions (spec §7)

* Channels are read-only for members; leaders, the team lead, room admins and
  `chat.admin` holders can post. Group chats are writable by default.
* Admins can flip Telegram-style per-chat switches from the Messages page
  (`can_send`, `can_edit`, `can_add_members`, `can_pin`) and archive a chat.
  Archiving is presentation only — messages are retained permanently and stay
  searchable.
* Authors may always edit their own messages (shown with an *edited* marker);
  **deletion is admin-only, including for the author**.
* `@mentions` are parsed server-side on write and create an urgent notification
  even if the mentioned person has the room closed.

## Interface languages

The web client includes English, Persian, French, Arabic, Simplified Chinese,
German, and Japanese catalogs under `frontend/src/languages/`. Chinese and
Japanese use Noto Sans SC / Noto Sans JP with local system fallbacks; Arabic
and Persian use RTL layout. The browser's locale data formats dates and times
for each selected language. UI catalogs are separate from user-created names,
tasks, and messages, which remain as entered.

## Production notes

```bash
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build
```

Uses `nginx/prod.conf` (security headers, 4 Uvicorn workers, gzip, long-lived
WebSocket timeouts) and `config.settings.prod`. Set `DJANGO_SECRET_KEY`,
`ALLOWED_HOSTS`, `CSRF_TRUSTED_ORIGINS`, `JITSI_DOMAIN`, `JITSI_SECRET` in
`.env`; enable `SECURE_COOKIES=True` once TLS terminates in front of Nginx.
`docs.md` explains the architecture decisions in detail.

## Recent activity & notifications

Every task mutation writes a `TaskEvent` and creates notifications for the
affected people: approval requests go to the team leader, approval/rejection
outcomes to the creator, `@mentions` create urgent notifications, and meeting
invites notify invitees. Celery Beat runs `send_daily_digest` and
`send_weekly_digest`, which email unread summaries according to each person's
`digest_cadence` (off / daily / weekly, default daily).
