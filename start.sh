#!/usr/bin/env bash
# Unix counterpart of start.bat (same menu, no Windows-specific commands).
set -euo pipefail
cd "$(dirname "$0")"
API_PORT=${API_PORT:-8001}

menu() {
  echo "=========================================================="
  echo "   ORBITO HR  -  People Operations Platform"
  echo "=========================================================="
  echo "   [1] Local development  (SQLite + Vite + Uvicorn)"
  echo "   [2] Docker Compose     (MySQL + Redis + Jitsi + Nginx)"
  echo "   [3] Run tests          (backend pytest + frontend vitest)"
  echo "   [4] Seed demo data"
  echo "   [5] Stop local servers"
  echo "   [0] Exit"
}

local_dev() {
  [ -d backend/.venv ] || python3 -m venv backend/.venv
  backend/.venv/bin/pip install -q -r backend/requirements/dev.txt
  (cd backend && .venv/bin/python manage.py migrate --noinput && .venv/bin/python manage.py seed_demo)
  (cd backend && .venv/bin/uvicorn config.asgi:application --host 0.0.0.0 --port "$API_PORT" --reload) &
  echo $! > .api.pid
  (cd frontend && npm install --silent && npm run dev) &
  echo $! > .web.pid
  echo "Frontend: http://localhost:5173   API: http://localhost:$API_PORT/api/"
}

docker_up() {
  [ -f .env ] || cp .env.example .env
  docker compose up -d --build
  echo "Gateway: http://localhost:8080"
}

run_tests() {
  (cd backend && .venv/bin/python -m pytest)
  (cd frontend && npm test)
}

seed() { (cd backend && .venv/bin/python manage.py seed_demo); }

stop() {
  for f in .api.pid .web.pid; do
    [ -f "$f" ] && kill "$(cat "$f")" 2>/dev/null || true
    rm -f "$f"
  done
  pkill -f "uvicorn config.asgi" 2>/dev/null || true
  pkill -f "vite" 2>/dev/null || true
  echo "stopped"
}

while true; do
  menu
  read -rp "Select an option: " c || exit 0
  case "$c" in
    1) local_dev ;;
    2) docker_up ;;
    3) run_tests ;;
    4) seed ;;
    5) stop ;;
    0) exit 0 ;;
    *) echo "invalid option" ;;
  esac
done
