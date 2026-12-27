# Orbito HR

**People operations and team collaboration · v1.0.0**

Orbito HR gives growing teams one role-aware workspace to manage people, coordinate work, and stay connected. It brings HR workflows and everyday team operations together, with clear approvals, permissions, and an audit trail.

## Preview

[Explore the interactive design preview](https://alirezakar.github.io/staff.hefco.ir/). It uses sample data and simulates actions in the browser.

[Watch the walkthrough (MP4)](docs/preview/walkthrough.mp4?raw=true) to see an HR reviewer open a pending task and approve it in the seeded demo workspace.

https://github.com/user-attachments/assets/2390d772-6793-41cd-b053-b839b57fe120

| Dashboard | Task board | Task review |
| --- | --- | --- |
| ![Orbito HR dashboard with seeded demo data](docs/preview/dashboard.png) | ![Task board with a contractor onboarding task pending approval](docs/preview/task-board.png) | ![Task detail showing the approval controls](docs/preview/task-review.png) |

## What it offers

- **People and organization management** — staff directory, reporting structure, teams, and memberships.
- **Structured work** — task ownership, team-lead approvals, completion reports, and a versioned activity history.
- **Team collaboration** — group conversations, announcement channels, mentions, searchable history, and scheduled or instant video meetings.
- **People operations** — company policies, notifications and email digests, plus HR-assisted password recovery with an auditable reset history.
- **Visibility and choice** — team analytics, permission-aware access, seven interface languages (English, Persian, French, Arabic, Chinese, German, and Japanese), RTL support, and dark mode.

## Try the demo

The local Docker stack needs Docker Compose v2. Copy the example environment file once, then build and start the services:

```bash
cp -n .env.example .env
docker compose up -d --build
docker compose exec backend python manage.py seed_demo
```

Open <http://localhost:8080>. Seeded demo accounts use `demo1234` as the password (`aria` for CEO, `samira` for HR, `lina` for team lead, or `diego` for member). These credentials are for local demonstration only; do not use them in a deployed environment. The local email backend writes messages to the backend logs.

## Technology

React, TypeScript, and Vite power the web app. The API and realtime services use Django REST Framework, Django Channels, and Uvicorn. MySQL stores application data; Redis supports realtime messaging and Celery jobs. Nginx provides the same-origin gateway, and Jitsi powers video meetings.

## Deployment notes

The Compose production override assumes TLS is terminated by a trusted reverse proxy in front of the gateway:

```bash
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build
```

Before deploying, set a unique Django secret, strong database and Jitsi credentials, the public host/origins, `SECURE_COOKIES=True`, and a public `FRONTEND_BASE_URL`. For real email delivery, configure the SMTP variables in `.env` (`EMAIL_BACKEND`, host, port, TLS/SSL mode, credentials, and verified `DEFAULT_FROM_EMAIL`). The root `.env` is ignored by Git; never commit deployment credentials. See `.env.example` for the available settings.

## Codebase and checks

- `backend/apps/` — Django domains and API behavior.
- `frontend/src/features/` and `frontend/src/pages/` — feature APIs/components and routed product screens.
- `docs/` — product specification and architecture notes.
- `docker-compose*.yml`, `nginx/`, and the service Dockerfiles — local and production container setup.

To run the main checks locally:

```bash
python3 -m venv backend/.venv
backend/.venv/bin/pip install -r backend/requirements/dev.txt
(cd frontend && npm ci)
(cd backend && DJANGO_SETTINGS_MODULE=config.settings.test .venv/bin/python manage.py test)
(cd frontend && npm test && npm run build)
```
