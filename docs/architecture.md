# Architecture notes

This file explains the non-obvious design choices behind Orbito HR. The
README covers setup; this covers *why*.

## 1. Authentication across three transports

| Transport | Token | Storage | Lifetime |
|---|---|---|---|
| REST (`/api/*`) | access JWT | **JavaScript memory only** | 60 min |
| REST refresh | refresh JWT | httpOnly, SameSite=Lax cookie scoped to `/api/auth/` | 7 days, rotated on every use |
| WebSocket (`/ws/chat/<room>/`) | a freshly issued access JWT in `?token=` | query string of the socket URL | same as access |

* The SPA bootstraps with `POST /api/auth/refresh/`; because the refresh cookie
  is httpOnly, an XSS payload cannot exfiltrate it, and because the access token
  lives only in a module-scoped variable, a page reload forgets it by design.
* `lib/api.ts` retries a single 401 after silently refreshing; a failed refresh
  emits a `logout` event that clears the auth context.
* The Channels consumer validates the JWT **inside `connect()`** before calling
  `accept()`. Browsers cannot attach an `Authorization` header to a WebSocket
  handshake, so the short-lived access token in the query string is the
  pragmatic option; an unauthenticated socket is closed with code 4401 and never
  joins a channel group. Team membership is re-checked per room.

## 2. Where permissions live

`apps/teams/models.py::has_permission(user, code, team)` is the only place that
answers "may this person do that?". `PermissionGrant` rows (optionally scoped to
a team) are checked first, then position baselines, then membership roles.
`apps/teams/permissions.py` exposes DRF permission classes
(`IsTeamMember`, `IsTeamLeader`, `HasPermission`) for membership-scoped
objects, per spec §11.3.

The hierarchy is `team member << team leader << CEO` *for now*; HR is a global
staff role parallel to leaders. Because checks are code-based and grants are
rows, adding a level later only means extending the baselines — the split
between **position** and **permission** survives it.

## 3. Task visibility redaction

`TaskSerializer.to_representation` is the enforcement point for D3/D4. A viewer
who is not the creator, not an assignee and not a leader/CEO gets
`task.view.<field>` checked for:

`description`, `assignees`, `deadline`, `attachments`, `report`

Redacted fields are blanked and a `_redacted` flag is added so the UI can say
"hidden" instead of showing an empty string. HR is deliberately *not* privileged
(D4): it can read the directory and reports, but private task content requires
an explicit grant.

Draft tasks (`is_draft=True`, returned to the creator after a rejection) never
appear in anyone else's queryset, which is why a leader resubmitting somebody
else's draft gets a 404 rather than a 403.

## 4. The approval workflow

```
member creates ──▶ pending_approval ──approve──▶ active ──▶ completed
                         │                        │  ▲
                      reject                  on_hold  │
                         ▼                        └───┘
                    draft (creator)          canceled
                         │
                    resubmit ──▶ pending_approval
```

* Only a Team Leader (or CEO) can approve/reject.
* Members never send assignees: `perform_create` drops them and the API returns
  403 on later assignment attempts by anyone below leader.
* `on_hold` / `canceled` are leader-only transitions; members can mark their own
  active task `completed`.
* Every mutation bumps `version` and appends a `TaskEvent`, whose model refuses
  to update or delete itself — the audit trail is append-only at the ORM level,
  not merely by convention.

## 5. Chat semantics (spec §7)

* One **group** and one **channel** are auto-created per team when the team is
  created.
* Channels are read-only for members; leaders, the team lead, room admins and
  `chat.admin` holders can post.
* Group chats are writable unless a Telegram-style switch
  (`ChatRoom.permissions.can_send`) is turned off by an admin.
* Editing: the author always may edit; the message is flagged `is_edited`.
* Deletion: **admin-only, including for the author** (D6).
* Retention is permanent — deletion is a soft `is_deleted` flag, archiving only
  flips `is_archived`, and history stays searchable.
* `@mention` parsing happens server-side on write, creates an urgent
  `Notification` and adds to `mentions`, so it fires even when the target has
  the room closed.

## 6. Notifications and Celery

Immediate, low-volume events (approval requested, mention, meeting invite) are
written straight to `Notification`. Anything that could become noisy is
batched instead of pushed — the meeting reminder job sends one reminder per
meeting in a 15-minute lookahead window every 5 minutes, and digests are
produced by `notifications.tasks.send_{daily,weekly}_digest` on the Celery Beat
schedule. Each user's `digest_cadence` (off/daily/weekly, default **daily**)
decides whether they receive one.

## 7. One origin in production

In development the SPA calls `/api` on Vite, which proxies to Uvicorn
(`vite.config.ts`), and CORS allows only the Vite origin. In Docker, Nginx is
the single origin: `/` → frontend container, `/api` + `/admin` + `/ws` →
backend, `/media` + `/static` → volumes. That makes the refresh cookie
same-site, keeps WebSockets upgradeable (`map $http_upgrade`), and means no
CORS rules are needed in production at all.

## 8. Frontend architecture

`src/features/<area>/{api,hooks,components,index.ts}` mirrors the spec's
required layout. Pages are thin: they compose feature modules and never talk to
`fetch` directly — only `lib/api.ts` does, which is what makes the JWT
refresh/retry logic a single implementation instead of one per screen.

i18n is a tiny typed dictionary (`lib/i18n.tsx`): `t('tasks')` is checked at
compile time, and the provider writes `lang` + `dir` onto `<html>`, which is all
the CSS needs for full RTL mirroring (fonts swap to Vazirmatn automatically).

## 9. Testing strategy

* Backend: pytest + DRF `APIClient`, exercising the rules that are easy to break
  — approval/assignee hierarchy, per-field redaction with and without a grant,
  immutable events, channel write rules, admin-only deletion, mention urgency,
  chat search scoping, meeting JWT. All run on SQLite in memory.
* Frontend: Vitest with a stubbed `fetch`, asserting the API contract (DRF
  pagination unwrapping, POST vs PATCH endpoints) and the hierarchy helpers.
* `serve_preview.py` is a small development-only proxy that serves the built SPA
  and reverse-proxies `/api` and `/ws`, used to smoke-test the same-origin
  behaviour (including websocket frames) without Docker. Nginx is the real
  implementation in both compose files.
