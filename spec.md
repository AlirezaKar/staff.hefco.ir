# HR Platform — Technical Specification

| | |
|---|---|
| **Document** | `spec.md` |
| **Version** | 0.1 — requirements clarified |
| **Date** | 2026-12-01 |
| **UI reference** | `index.html` — the "Orbito HR" template (attached to this project; keep it in the repo, e.g. under `design/`) |
| **Decision log** | Appendix A — 14 clarifications (D1–D14) resolved with the stakeholder |
| **Original notes** | Appendix B — preserved verbatim, unmodified |

---

## 1. Introduction

The product is a **web application for managing company HR and staff members, their teams and tasks, and for giving them a means of communication**. One platform combines:

- **People & HR** — employee directory, org chart, memberships, positions, permissions
- **Teams & tasks** — team creation and lead management, task approval workflow, immutable task history, per-task completion reports
- **Communication** — per-team group chats and announcement channels, @mentions, notifications
- **Meetings** — embedded Jitsi video meetings for team discussion and presentations

Working title: **HR Platform**. The UI reference template ships branded as *Orbito HR*; the final product name is an open choice (the template's brand mark and name can be kept or replaced).

### 1.1 How this document was produced

This specification reorganizes the stakeholder's handwritten requirements **without altering their meaning**. Wherever the notes were ambiguous or confusing, a clarifying question was asked; all 14 answers are recorded in **Appendix A — Decision Log** and integrated into the sections below (referenced as `D1`–`D14`). The original text is preserved **verbatim** in Appendix B. Nothing in this document silently overrides the original notes; the only additions beyond the notes and the decision log are the clearly-marked *proposed conventions* in §12.3.

---

## 2. Glossary

| Term | Meaning |
|---|---|
| **Position** | A user's organizational title: Team Member, Team Leader, HR, CEO. |
| **Permission** | A granular capability granted to a user (e.g. `task.edit_any`), scoped globally (staff) or to a team membership. Position and permission are not one single thing — a user may hold a position and also hold permissions inside or outside that position's typical scope. |
| **Team** | A group of team members led by a Team Leader. |
| **Membership** | A user's membership in a team, carrying their position/role in that team, their team-scoped permissions, and lifecycle dates. |
| **Team membership lifecycle** | The concept tracking the duration a member has been inside a team and how long they have been working on a task. |
| **Task** | A unit of work with assignees, dates, a status, immutable history, and (on completion) a report. |
| **TaskEvent** | Immutable, append-only record created for every edit or update of a task: version, who, what, when. |
| **Group chat** | Team-scoped chat in which everyone can write and read. |
| **Channel** | Team-scoped chat for announcements and news; only admins, Team Leaders and the CEO can write and post; everyone else can only read. |
| **Chat admin** | Administrator of a specific chat; the only role allowed to delete a post in groups or channels. |
| **Report** | Per-task completion report on the progress and results of a task, written by the head of the team members (the Team Lead himself or someone else holding the permission). |
| **Meeting** | A Jitsi video conference — scheduled or instant. |
| **Higher-up** | Anyone above a user in the hierarchy (`team member << team leader << ceo`). |

---

## 3. Roles, Hierarchy & Permissions

### 3.1 Hierarchy

The hierarchy is: **team member << team leader << CEO** *(for now)* — the notes explicitly mark it as "for now", so the model should tolerate additional levels being introduced later without breaking the position/permission split.

- **CEO** — the head leader of all teams; can assign people as Team Leaders; the "king" of all roles and positions — nothing outranks the CEO.
- **Team Leader** — has the permissions to manage their team.
- **Team Member** — belongs to teams and has their own set of permissions.

### 3.2 Position and permission are not one single thing

Verbatim clarification: *a user can have a position of team leader but have other permissions that might be outside or inside the team lead position — meaning position and permission are not one single thing.*

Consequences for the model:

- Positions are organizational titles (Team Member, Team Leader, HR, CEO).
- Positions carry their baseline capabilities (e.g. the Team Leader manages the team; the CEO is head of all teams; HR creates and manages teams).
- Beyond that baseline, **permissions are individual grants** attached to users (globally, or scoped to a team membership), and they may fall inside or outside the holder's position.

### 3.3 HR

- In addition to the CEO there is an **HR position** with the permission to **create and manage teams**.
- Scope (**D4**): HR is a **global staff role under the CEO** — it creates and manages all teams, memberships and positions across the platform.
- HR has **no access to private task details** unless the corresponding permission is separately granted (see §3.5).
- The CEO is still the **"king" of all roles and positions**; HR does not outrank the CEO.

### 3.4 Task action permissions — the four actions

There are exactly **four actions distributed among users via permissions**:

| Action | Scope | Notes |
|---|---|---|
| `create` | Create tasks | Member-created tasks go through approval (§5.3); tasks created by higher ups enter the list directly. |
| `edit_own` | Edit one's own tasks | "their higher ups or themselves can create and edit". |
| `edit_any` | Edit any task within permission scope | Distributed via the permission system. |
| `delete` | Delete tasks | **Only the higher ups can delete** — this action is granted only at Team Leader level and above. |

### 3.5 Task detail visibility — per-field permissions (**D3**)

There must be permissions controlling how much of a task's details team staff can see — some of the information about a task may be private, and not all members are allowed to see it. Per **D3**, visibility is controlled **per field**: each of the following task fields is gated by its own permission —

- `description`
- `assignees` (who and how many people are working on it)
- `deadline`
- `attachments`
- `report` (§6)

A user without the permission for a given field sees that field withheld/redacted; the minimal card (title + status) always remains visible. The field list may be extended during implementation — the **per-field principle** is the requirement.

### 3.6 Permission evaluation

From the architecture notes: every Django REST Framework view applies **custom `permission_classes` that check Membership scope** — a permission is evaluated in the context of the user's membership in the target team (or via a global staff grant, e.g. HR / CEO).

---

## 4. Teams & Membership

### 4.1 Team creation and management

- Teams must be able to be created. **HR holds the permission to create and manage teams**; the CEO, as head leader of all teams, can as well.
- A **Team Lead has the permissions to manage their team**.
- The **CEO can assign people as Team Leaders**.
- Each team contains **team members who have their own set of permissions** (§3.2, §3.6).

### 4.2 Membership

A Membership links a user to a team and carries: the user's position/role within that team, their team-scoped permissions, and the lifecycle dates below.

### 4.3 Team membership lifecycle

The notes define a concept called **team membership lifecycle**, which shows:

- the **duration a member has been inside a team** (join date → leave date / present), and
- **how long the member has been working on a task**.

Both must be tracked and surfaced in the UI (e.g. member profile / directory rows and task views).

---

## 5. Tasks

### 5.1 Task details

Every task has its own details:

- **Assignees** — how many people and who are working on it
- **Opened** — when the task opened
- **Deadline** — when it is due, if any (optional)
- **Status** — one of the five states in §5.2
- Content fields (title, description), attachments, and a completion report (§6), all subject to per-field visibility (§3.5)

### 5.2 Statuses (**D1**)

The task status field has exactly **five values**:

| Status | Meaning |
|---|---|
| `pending_approval` | Created by a member; awaiting Team Leader approval before it can be added to the list. |
| `active` | Work in progress. |
| `on_hold` | Paused — covers the notes' "suspended or on-hold" (merged into a single status per D1). |
| `canceled` | Abandoned / cancelled. |
| `completed` | Finished (completion report expected — §6). |

Board mapping (per the UI template): *To review* = `pending_approval` · *In progress* = `active` · *On hold* = `on_hold` · *Done* = `completed`; `canceled` tasks are reached via filters.

### 5.3 Creation & approval workflow (**D2**)

- Each team member, **including the leader**, has tasks — created **by their higher ups or by themselves** (via the `create` permission).
- **Tasks created by normal team members must first be approved by the Team Leader and only then can be added to the list.** Tasks created by higher ups enter the list directly.
- **Only the Team Leader decides** on approval or rejection (**D2**).
- **On rejection:** the task **returns to its creator as an editable draft that can be resubmitted**.
- Draft handling (D1+D2 reconciliation, Appendix A): "draft" is the pre-listing phase of a member-created task — visible and editable only by its creator until submitted. It is tracked as a **lifecycle flag**, so the status field keeps exactly the five agreed values.

### 5.4 Assigning people (**D5**)

- **Only Team Leaders and above assign people to tasks.** Members never assign — not even on tasks they created.
- Consequence (logged in Appendix A): a member-created task carries **no assignees until a Team Leader (or above) assigns them** — including tasks the member intends to work on personally.

### 5.5 Editing & deleting

- Higher ups or the task owner can create and edit tasks — `edit_own` for one's own tasks, `edit_any` for any task in permission scope.
- **Only the higher ups can delete** tasks (`delete` action, granted only at Team Leader level and above — §3.4).

### 5.6 TaskEvent — immutable history

For **every edit or update a task has**, it must have an **immutable TaskEvent record** storing:

- **version** — the task's version
- **who** — the user who made the change
- **what** — what changed
- **when** — when it happened

TaskEvents are **append-only**: they are never modified and never deleted. Together they form the task's auditable version history.

---

## 6. Task Reports (the review part)

- A **review part for the leaders of the teams** must be available for each task, so they can review the task results.
- **When a task is finished, the head of the team members — maybe the Team Lead himself or someone else with the permission — is supposed to write a report on the progress and the results of the task.**
- The report experience provides:
  - **File uploads** — for presentations or the actual results/code
  - **An advanced rich-text editor** — for a full-featured report writing experience
- Report visibility is gated by its own per-field permission (§3.5).

---

## 7. Communication

### 7.1 Per-team chats, fully separated

Each team has:

- a **group chat** — everyone in the team can **write and read**; and
- a **channel for announcements and news** inside that specific team — **only admins, Team Leaders and the CEO can write and post; others can only read it**.

Each chat is **separated from the other ones** — a team's chats are isolated to that team.

### 7.2 Chat permissions

- Group chats: everyone can write and read, **plus Telegram-style permissions that can be set for the specific group chat** (per-chat configurable permissions).
- **Editing (D6):** authors can **always edit their own messages**; edited messages are shown with an **"edited" marker**.
- **Deletion:** **only chat admins can delete a post** in groups or channels.

### 7.3 @mentions

**@mentions must trigger a notification even if the user is not currently viewing that chat.** Mentions are treated as urgent, real-time notifications (§9.2).

### 7.4 Retention, archiving, search

- **Message retention policy is permanent** — chats are kept.
- **Archiving** of chats is supported.
- **Search** within chats is supported.

---

## 8. Meetings

- A **meetings section for conferences and meetings**, where team members **discuss their tasks and present themselves**.
- **Inspiration for UI/UX, features and capabilities:** SkyRoom, BigBlueButton, Zoom, Adobe Connect.
- **Engine — Jitsi**, per the notes:
  - open-source
  - **self-hostable via Docker Compose**
  - exposes the **IFrame/External API** that lets a full meeting experience be embedded into the React frontend **with a single `<iframe>` and a `JitsiMeetExternalAPI` constructor**
- Scope (**D8**):
  - **Scheduled meetings** — with invitees and reminders (presented like the template's meetings list, with Join buttons)
  - **Instant "start now" rooms**
- The backend `meetings` app owns the **Meeting model and JWT generation** (per the project structure's `meetings/ # Meeting, JWT generation`) — i.e. server-side generation of the Jitsi JWT tokens used by the secured, self-hosted Jitsi stack.

---

## 9. Platform-wide Features

### 9.1 Global search

**Global search across tasks, people, teams.** (Chat search, §7.4, is a separate per-chat capability.)

### 9.2 Notifications

- **Preferences: in-app + email digest.**
- **Do not send a WebSocket push for every minor task edit — batch non-urgent notifications.**
- **@mentions are the exception**: delivered in real time even when the user is not viewing the chat (§7.3).
- **Digest cadence (D7):** per-user preference — **off / daily / weekly, defaulting to daily**.
- **Delivery mechanism (D9):** **Celery** workers with **Redis** as the broker; scheduled digest sends run via **Celery Beat**.
- The template's Settings page maps directly to these preferences: *In-app notifications · Email digest · Mentions · Minor task edits*.

### 9.3 Theming, layout, languages

- **Dark mode**
- **Responsive layout**
- **Bilingual UI (D13): English + Persian** with full **RTL mirroring**, exactly as the template ships (Manrope for EN, Vazirmatn for FA, EN/FA toggle).

### 9.4 Employee directory / org chart

- **Add the employee directory / org chart early.** It is the **highest-value HR feature relative to its build cost** and makes the platform feel like an HR tool, not just a team task board.
- Template reference: the *People & teams* page — directory table (Person, Team, Position, Access, Manage) plus the organization chart.

### 9.5 Reports section (**D14**)

The Reports section contains **both**:

- the **analytics dashboard** shown in the template (task completion trend, workload by team), and
- the **per-task completion reports** described in §6.

---

## 10. UI/UX — the `index.html` template ("Orbito HR")

**Use the attached `index.html` template as the reference point and implement it accordingly.**

### 10.1 Layout

- Left **sidebar** (deep green) with the brand mark and navigation; profile block (avatar, name, position) pinned at the bottom.
- **Top bar**: breadcrumb, global search box, language switcher (EN / FA), avatar.
- Content area of **cards** on a light background (12px card radius, lime accent, compact typography).
- The **language toggle** flips the entire app between LTR English and **mirrored RTL Persian**.

### 10.2 Navigation → app areas

| Template nav | Maps to |
|---|---|
| **Overview** | Dashboard: metric cards (organization health, active people, tasks in progress, pending approvals), priority tasks list, "Up next" meeting card, recent activity feed. |
| **My tasks** | Task board (§5): columns *To review / In progress / On hold / Done*, with *Board / All teams / Status* filters. |
| **People & teams** | Employee directory + org chart (§9.4). |
| **Messages** | Channels sidebar + conversation view + composer (§7). |
| **Meetings** | Meetings list with time and Join buttons (§8). |
| **Reports** | Analytics dashboard + task reports (§9.5). |
| **Settings** | Notification preference switches, language, dark mode (§9.2, §9.3). |

### 10.3 Design tokens (extracted from the template)

| Token | Value |
|---|---|
| Ink (text) | `#18231f` |
| Deep (sidebar / dark cards) | `#17362e` |
| Green (primary) | `#116b54` |
| Lime (accent) | `#d8ef4c` |
| Background | `#f5f7f4` |
| Lines / borders | `#e2e8e3` |
| Muted text | `#718079` |
| Fonts | Manrope (EN) / Vazirmatn (FA) |

Responsive breakpoints (≤800px, ≤550px) and RTL mirroring rules follow the template. The template ships **light mode only** — dark mode (§9.3) is added as a theme extension of these tokens.

---

## 11. Architecture & Tech Stack

### 11.1 Stack

| Layer | Choice |
|---|---|
| Backend framework | **Django** |
| REST API | **Django REST Framework** for CRUD APIs |
| Realtime | **Django Channels** (chat consumers, WebSocket) |
| Frontend | **React** SPA with the `src/features/` architecture (§11.5) |
| Database | **MySQL** |
| Cache & broker | **Redis** — caching, Channels layer backend, Celery broker |
| ASGI server | **Uvicorn as the ASGI server, not Gunicorn** |
| Async jobs | **Celery + Celery Beat** (D9) |
| Meetings | **Jitsi**, self-hosted in the Compose stack (§8) |
| Auth | JWT via `djangorestframework-simplejwt` |
| Deployment | **Docker Compose** + Nginx reverse proxy |

### 11.2 Authentication

- **JWT authentication for the React SPA** (via `djangorestframework-simplejwt`):
  - **store the access token in memory**
  - **store the refresh token in an httpOnly cookie**
- **WebSocket authentication:** reuse the existing **JWT/session auth in a custom `WebsocketConsumer.connect()`** method. **Do not allow unauthenticated WebSocket connections.**

### 11.3 API permissions

- **Django REST Framework for CRUD APIs, with custom `permission_classes` per view that checks Membership scope** (§3.6).

### 11.4 CORS & reverse proxy

- **CORS:** configure **`django-cors-headers` to allow only the frontend origin**.
- **Production:** in Docker Compose, use an **internal network** and **Nginx as a reverse proxy** so **the frontend and backend share an origin in production**.

### 11.5 Frontend architecture principle (verbatim)

**Adopt the `src/features/` architecture now.** Retrofitting it later is painful; starting with it costs nothing and keeps chat, tasks, and meetings independent.

### 11.6 Docker Compose topology (expected services)

`backend` (Uvicorn) · `frontend` · `mysql` · `redis` · `celery-worker` (D9) · `celery-beat` (D9) · `jitsi` (self-hosted Jitsi Meet stack) · `nginx` (reverse proxy). Secrets and environment configuration (DB credentials, Django `SECRET_KEY`, Jitsi JWT key, etc.) live in **`.env`**.

---

## 12. Project Structure

The code is written in a **clean and organized manner**, with `/frontend`, `/backend` and the other required folders. The tree below is the stakeholder's **recommended project structure**; additions coming from the decision log are marked `← D# / §x` and explained underneath. The original tree, unmodified, is preserved in Appendix B.

```text
hr-platform/
├── backend/
│   ├── config/                  # Django project settings
│   │   ├── settings/            #   (proposed split: base / dev / prod — §12.3)
│   │   ├── urls.py
│   │   ├── asgi.py              # Channels ASGI entry
│   │   ├── wsgi.py
│   │   └── celery.py            # ← added per D9: Celery app entry
│   ├── apps/
│   │   ├── accounts/            # User, auth, profiles (+ directory endpoints ← D10)
│   │   ├── teams/               # Team, Membership, permissions
│   │   ├── tasks/               # Task, TaskEvent (+ task reports ← D10)
│   │   ├── chat/                # ChatMessage, consumers
│   │   ├── meetings/            # Meeting, JWT generation
│   │   ├── notifications/       # ← added per D10: in-app notifications, email digests
│   │   └── leave/               # LeaveRequest (optional)  ← Phase 2 per D11
│   ├── requirements/            #   (proposed split: base / dev / prod — §12.3)
│   └── manage.py
├── frontend/
│   ├── public/
│   └── src/
│       ├── app/                 # Router, store, providers
│       ├── features/            # ← feature-based architecture
│       │   ├── auth/
│       │   │   ├── components/
│       │   │   ├── hooks/
│       │   │   ├── api/
│       │   │   └── index.ts
│       │   ├── teams/
│       │   ├── tasks/
│       │   ├── chat/
│       │   ├── meetings/
│       │   ├── directory/       # ← addition: employee directory & org chart (§9.4)
│       │   ├── notifications/   # ← addition: notification center & preferences (§9.2)
│       │   ├── reports/         # ← addition: analytics + task reports UI (§9.5)
│       │   └── settings/        # ← addition: settings page (§10.2)
│       ├── components/          # Shared UI (Button, Modal, Layout)
│       ├── hooks/               # Shared hooks
│       ├── lib/                 # axios instance, queryClient
│       └── pages/               # Route-level page components
├── nginx/
│   └── default.conf
├── docker-compose.yml
├── docker-compose.prod.yml
├── start.bat                    # ← §13
└── .env
```

### 12.1 Backend apps & responsibilities

| App | Responsibility |
|---|---|
| `accounts` | User, auth, profiles — plus the **employee directory endpoints** (D10). |
| `teams` | Team, Membership, permissions. |
| `tasks` | Task, TaskEvent — plus **task reports** (D10). |
| `chat` | ChatMessage, consumers. |
| `meetings` | Meeting, **JWT generation** (Jitsi). |
| `notifications` | **In-app notifications and email digests** — added per D10. |
| `leave` | LeaveRequest — **Phase 2, kept out of v1** (D11). |

**Search (D10)** is implemented as endpoints inside the relevant apps (tasks, people/teams, chat) rather than a dedicated app.

### 12.2 Frontend feature folders

`auth`, `teams`, `tasks`, `chat`, `meetings` — each with `components/`, `hooks/`, `api/`, `index.ts`, as in the recommended tree. Additional UI areas required by this spec follow the **same pattern** (annotated in the tree): `directory` (§9.4), `notifications` (§9.2), `reports` (§9.5), `settings` (§10.2). These additions are not part of the original recommended tree; the **pattern is the requirement** — folder names can be renamed or merged freely.

### 12.3 Naming & tooling conventions (proposed — not decisions)

The following are **implementation conventions proposed to make the structure runnable**. They were **not** fixed in the original notes and can be swapped freely:

- **Vite** as the React dev server / build tool (the template is framework-agnostic HTML; the SPA needs a bundler)
- `backend/requirements/{base,dev,prod}.txt` split
- `config/settings/{base,dev,prod}.py` split
- Python virtual environment at `backend/.venv`
- Dev servers: `uvicorn config.asgi:application --reload` (backend) and `npm run dev` (frontend)
- The UI reference `index.html` kept in the repo (e.g. `design/index.html`)

---

## 13. Startup Script — `start.bat`

A **single `start.bat`** runs both frontend and backend. Mode (**D12**): a **menu** —

1. **Local development** — create/activate the venv, install requirements, apply migrations, then start the backend and frontend **in separate windows** (assumes MySQL and Redis are already running on the host)
2. **Docker Compose** — `docker compose up --build` for the full stack

```bat
@echo off
setlocal EnableExtensions
title HR Platform - Start
cd /d "%~dp0"

:menu
echo.
echo  ==================================================
echo    HR PLATFORM - STARTUP
echo  ==================================================
echo.
echo    [1] Local development   (Django backend + React frontend)
echo    [2] Docker Compose      (full stack: backend, frontend,
echo                             MySQL, Redis, Celery, Jitsi, Nginx)
echo    [3] Exit
echo.
set "MODE="
set /p "MODE=Select mode [1-3]: "
if "%MODE%"=="1" goto dev
if "%MODE%"=="2" goto compose
if "%MODE%"=="3" goto end
echo  Invalid selection, please try again.
goto menu

:dev
if not exist ".env" (
    echo  [warn] .env not found - copy .env.example to .env and fill it in first.
)
set "DJANGO_SETTINGS_MODULE=config.settings.dev"

rem ---------- backend ----------
if not exist "backend\.venv" (
    echo  [backend] creating virtual environment...
    python -m venv "backend\.venv" || goto error
)
call "backend\.venv\Scripts\activate.bat"
python -m pip install --upgrade pip
pip install -r "backend\requirements\base.txt" -r "backend\requirements\dev.txt"

echo  [backend] applying database migrations...
python "backend\manage.py" migrate

rem ---------- frontend ----------
if not exist "frontend\node_modules" (
    echo  [frontend] installing npm dependencies...
    pushd "frontend"
    call npm install
    popd
)

echo.
echo  [backend]   http://127.0.0.1:8000
echo  [frontend]  http://127.0.0.1:5173
echo  (both open in separate windows; MySQL and Redis must be running)
echo.
start "HR Platform - Backend" /D "%~dp0backend" cmd /k "set DJANGO_SETTINGS_MODULE=config.settings.dev && call .venv\Scripts\activate.bat && uvicorn config.asgi:application --reload --host 0.0.0.0 --port 8000"
start "HR Platform - Frontend" /D "%~dp0frontend" cmd /k "npm run dev"
echo  Both servers launched.
goto end

:compose
echo  Starting the full stack with Docker Compose...
docker compose up --build
goto end

:error
echo  [error] startup failed - see the messages above.
pause

:end
endlocal
```

Prerequisites: mode 1 needs Python, Node, and **MySQL + Redis already running** (per D12); mode 2 needs Docker. The production stack is started with the override file: `docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d`.

The script is also delivered as a standalone `start.bat` alongside this spec.

---

## 14. Scope & Phasing

### 14.1 v1 (this specification)

- Teams, memberships, positions, permissions (§3–§4)
- Tasks: approval workflow, five statuses, TaskEvent history, per-field visibility, reports (§5–§6)
- Chat: group chats + channels, per-chat permissions, mentions, retention, archiving, search (§7)
- Meetings via Jitsi: scheduled + instant rooms (§8)
- Global search, notifications + digest, dark mode, responsive layout, EN/FA, employee directory / org chart, reports & insights (§9)
- UI/UX per the `index.html` template (§10)
- Stack, architecture, project structure, `start.bat` (§11–§13)

### 14.2 Phase 2 (explicitly deferred)

- **Leave management** (`apps/leave/`, LeaveRequest) — the folder is kept, the feature is **not in v1** (D11).

### 14.3 Open for future extension

- The hierarchy is `team member << team leader << ceo` **"for now"** — additional levels may be introduced later; the position/permission split (§3.2) must survive that extension.

---

## Appendix A — Decision Log

All 14 ambiguous points were asked to the stakeholder and answered on 2026-12-01. These decisions are binding for this specification.

| # | Topic | Decision (as confirmed by the stakeholder) |
|---|---|---|
| D1 | Task statuses | **Five states**: `pending_approval`, `active`, `on_hold` ("suspended" merged into on-hold), `canceled`, `completed`. |
| D2 | Task approval | **Only the Team Leader** approves/rejects member-created tasks; a rejected task **returns to its creator as an editable draft** that can be resubmitted. |
| D3 | Task privacy | **Per-field permissions** — description, assignees, deadline, attachments and report are each gated by their own permission. |
| D4 | HR powers | **Global staff role under the CEO**: creates and manages all teams, memberships and positions; **no private-task access** unless the permission is separately granted. |
| D5 | Task assignment | **Only Team Leaders and above** assign people to tasks; members never assign, not even on tasks they created. |
| D6 | Message editing | Authors can **always edit their own messages**, shown with an "edited" marker; deletion stays **admin-only**. |
| D7 | Digest cadence | **Per-user preference**: off / daily / weekly, **defaulting to daily**. |
| D8 | Meetings scope | **Scheduled meetings** (invitees, reminders) **plus instant "start now" rooms**. |
| D9 | Background jobs | **Celery** workers with **Redis** as broker; scheduled digest sends via **Celery Beat**. |
| D10 | Structure additions | Add **`apps/notifications/`** only; task reports live in `tasks/`, the directory in `accounts/`, search as endpoints inside each app. |
| D11 | Leave app | Keep the `leave/` folder; the feature is **planned, not in v1** (Phase 2). |
| D12 | `start.bat` | **Menu mode**: (1) local dev — venv, migrate, backend + frontend in separate windows; (2) `docker compose up`. |
| D13 | Languages | **English + Persian (EN/FA) with full RTL mirroring** in v1, exactly as the template ships. |
| D14 | Reports section | **Both** the analytics dashboard (task completion trend, workload by team) **and** per-task completion reports. |

**Reconciliation notes** (interactions between decisions, recorded for transparency):

1. **D1 + D2 — draft vs. the five statuses:** a rejected task "returns to its creator as an editable draft". To keep the status field at exactly five values (D1), **draft is modeled as a lifecycle phase/flag** of a member-created task (visible and editable only by its creator until submitted) rather than as a sixth status.
2. **D5 + member task creation:** since only Team Leaders and above assign people (D5), **a member-created task has no assignees until a higher-up assigns them** — including tasks the member intends to work on personally.

---

## Appendix B — Original Handwritten Requirements (verbatim)

> The complete original requirement text, reproduced exactly as written (spelling included). Only the chat meta-instructions to the assistant are omitted; all requirement content — including the recommended project structure — is preserved unmodified.

> here is a full hand written specification file for my project.
> please organize it and write a proper spec.md file using it. don't change anything i've said [if needed ask me before changing it] [for any part that is vague or confusing ask me a claer clarifying question]
>
> I want to develop a web app for managing company HR and staff members and also their teams and tasks and give them a mean of communication.
> in the app, teams must be able to be created and a team lead will have permissions to manage the team.
> each team contains team members who will have their own set of permissions.
> the CEO will be the head leader of all teams and will be able to assign people as team leaders.
> each team we'll have a group chat and a channel for announcements and news inside that specific team [meaning each chat is seperated from the other ones]
> alongside that each team member including the leader we'll have some tasks which their higher ups or themselves can create and edit [but only the higher ups can delete] --> there are 4 actions: create, edit_own, edit_any and delete which are distributed among users via permissions
> the heirarchy is team member << team leader << ceo [for now]
> clariffication on heirarchy: a user can have a possition of team leader but have other permissions that might be outside or inside the team lead possition. meaning position and permission are not one single thing
> clariffication2: tasks created by normal team membders must first be approved by the team leader and then can be added to the list
> there must be permissions for how much team staff can see tasks details. maybe some of the information about it is private and not all members are allowed to be able to see it.
> for every edit or update a task has it must have a immutable TaskEvent record to store it's version, who, what and when did it
> in addition to ceo there is a hr position who has the permission to create and manage teams. but ceo is still the "king" of all roles and positions
> there is a comcept called "team membership lifecycle " which shows the duration a member has been inside a team and how long has been working on a task.
> the tasks will have their own details. how many people and who are working on it. when did it open and when is the deadline [if any]. what's its staut s[active, suspended or on-hold, canceled , completed].
>
> a part for the leaders of the teams must be available for each task so they can review the task results. becuase when a task is finished the head of the team membders [maybe the team lead himself or someone else with the permission] is suppose to write a report on the progress and the results of the task. and they can uploads files for presentation or the actual results/code. plus there would be a advanced text editor for full-feature report writing experience.
> in channel chats only admins and team leades and ceos can write and post and others can only read it. for group chats everyone can write and read but just like telegram group cahts there are also permissions that we can set for the specific group chat.
> some features regarding the chat experience:
> @mentions should trigger a notification even if the user is not currently viewing that chat.
> Message retention policy is permenant and chats will be kept. only chat admins can delete a post in group or channels.  archiving and search feature are also expected
>
> there is a also a meetings section for confrences and meetings for team members to dicuss about thier tasks and present themselves. for that we can take some inspiration from pre-built meeting apps like SkyRoom, BigBlueButton, Zoom and adobe connnect [for the UI/UX and aslo features and capabilities]
> as for the UI/UX use the index.html template I gave you as reference point and implement it accordingly.
> for this use "Jitsi" which is open-source, self-hostable via Docker Compose, and exposes an IFrame/External API that lets you embed a full meeting experience into your React frontend with a single \<iframe\> and a JitsiMeetExternalAPI constructor .
>
> - Global search across tasks, people, teams
> - Notification preferences: in-app + email digest. Do not send a WebSocket push for every minor task edit; batch non-urgent notifications.
> - Dark mode and responsive layout
> - Authentication: Reuse your existing JWT/session auth in a custom WebsocketConsumer connect() method. Do not allow unauthenticated WebSocket connections .
> - Django REST Framework for CRUD APIs, with a custom permission_classes per view that checks Membership scope.
> - JWT authentication for the React SPA (via djangorestframework-simplejwt). Store the access token in memory and the refresh token in an httpOnly cookie.
> - CORS: Configure django-cors-headers to allow only your frontend origin. In Docker Compose, use an internal network and Nginx as a reverse proxy so the frontend and backend share an origin in production.
> - Uvicorn as the ASGI server not gunicorn
> Adopt the src/features/ architecture now. Retrofitting it later is painful; starting with it costs nothing and keeps chat, tasks, and meetings independent.
> Add an employee directory / org chart early. It is the highest-value HR feature relative to its build cost and makes the platform feel like an HR tool, not just a team task board.
>
> for the tech stack we'll go with Django and react. for database we'll use MySQL. for deployment we'll also use docker compose. Redis for caching.
> please write the code in a clean and organized manner [having a /frontend, /backend and other required folders for organization]
> also check the "src" folder feature in react [include it in the architecture]
>
> recommended project structure:
>
> ```text
> hr-platform/
> ├── backend/
> │   ├── config/                  # Django project settings
> │   │   ├── settings/
> │   │   ├── urls.py
> │   │   ├── asgi.py              # Channels ASGI entry
> │   │   └── wsgi.py
> │   ├── apps/
> │   │   ├── accounts/            # User, auth, profiles
> │   │   ├── teams/               # Team, Membership, permissions
> │   │   ├── tasks/               # Task, TaskEvent
> │   │   ├── chat/                # ChatMessage, consumers
> │   │   ├── meetings/            # Meeting, JWT generation
> │   │   └── leave/               # LeaveRequest (optional)
> │   ├── requirements/
> │   └── manage.py
> ├── frontend/
> │   ├── public/
> │   └── src/
> │       ├── app/                 # Router, store, providers
> │       ├── features/            # ← feature-based architecture
> │       │   ├── auth/
> │       │   │   ├── components/
> │       │   │   ├── hooks/
> │       │   │   ├── api/
> │       │   │   └── index.ts
> │       │   ├── teams/
> │       │   ├── tasks/
> │       │   ├── chat/
> │       │   └── meetings/
> │       ├── components/          # Shared UI (Button, Modal, Layout)
> │       ├── hooks/               # Shared hooks
> │       ├── lib/                 # axios instance, queryClient
> │       └── pages/               # Route-level page components
> ├── nginx/
> │   └── default.conf
> ├── docker-compose.yml
> ├── docker-compose.prod.yml
> └── .env
> ```
>
> at the end write a single bat file for running both frontend and backend using a single start.bat
