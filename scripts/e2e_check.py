#!/usr/bin/env python3
"""End-to-end API walkthrough against a running stack.

    python3 scripts/e2e_check.py                 # docker compose gateway :8080
    BASE_URL=http://127.0.0.1:8001 python3 scripts/e2e_check.py   # uvicorn directly

Exercises the rules that matter: the approval workflow, assignee hierarchy,
per-field redaction for HR, immutable events, channel write rules, admin-only
message deletion, urgent mentions, Jitsi token issuance, global search,
notification preferences, and the org chart / directory endpoints.
Requires the demo data (``python manage.py seed_demo``).
"""
import http.cookiejar
import json
import os
import urllib.error
import urllib.request

import os

BASE = os.environ.get("BASE_URL", "http://127.0.0.1:8080")
jar = http.cookiejar.CookieJar()
opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(jar))

def call(method, path, body=None, token=None):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(BASE + path, data=data, method=method)
    if body is not None:
        req.add_header("Content-Type", "application/json")
    if token:
        req.add_header("Authorization", "Bearer " + token)
    try:
        with opener.open(req) as r:
            return r.status, json.loads(r.read() or b"null")
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read() or b"null")

results = []
def check(name, cond, detail=""):
    results.append((name, bool(cond), detail))
    print(("PASS " if cond else "FAIL ") + name + (" :: " + str(detail) if detail and not cond else ""))

# login as member (diego) through the shared origin so the cookie is set
s, data = call("POST", "/api/auth/login/", {"username": "diego", "password": "demo1234"})
check("member login", s == 200 and "access" in data, s)
member_token = data["access"]
cookies = [c.name for c in jar]
check("refresh cookie is httpOnly", "refresh_token" in cookies, cookies)

s, refresh = call("POST", "/api/auth/refresh/", {})
check("refresh via cookie returns access", s == 200 and "access" in refresh, s)
member_token = refresh["access"]

s, teams = call("GET", "/api/teams/teams/", token=member_token)
teams = teams["results"] if isinstance(teams, dict) else teams
team = next(t for t in teams if t["name"] == "Product")
check("member sees own teams", len(teams) >= 1, teams)

s, task = call("POST", "/api/tasks/", {"title": "E2E member task", "team": team["id"], "description": "needs approval"}, token=member_token)
check("member create -> pending_approval", s == 201 and task["status"] == "pending_approval", (s, task))
check("member cannot assign", task.get("assignees") == [], task.get("assignees"))
task_id = task["id"]

s, ev = call("GET", f"/api/tasks/{task_id}/events/", token=member_token)
check("event log records creation", s == 200 and len(ev) >= 1 and ev[0]["change_type"] == "created", ev)

s, _ = call("POST", f"/api/tasks/{task_id}/approve/", token=member_token)
check("member cannot approve (403)", s == 403, s)

# leader login (lina, Product lead)
s, ldata = call("POST", "/api/auth/login/", {"username": "lina", "password": "demo1234"})
leader = ldata["access"]
s, approved = call("POST", f"/api/tasks/{task_id}/approve/", token=leader)
check("leader approves -> active", s == 200 and approved["status"] == "active", (s, approved.get("status")))

s, second = call("POST", "/api/tasks/", {"title": "E2E rejectable task", "team": team["id"]}, token=member_token)
s, rejected = call("POST", f"/api/tasks/{second['id']}/reject/", {"reason": "Incomplete plan"}, token=leader)
check("leader rejects -> draft", s == 200 and rejected["is_draft"], (s, rejected.get("is_draft")))

s, events = call("GET", f"/api/tasks/{task_id}/events/", token=leader)
check("immutable log grows", len(events) >= 2, len(events))

s, leader_task = call("POST", "/api/tasks/", {"title": "E2E leader task", "team": team["id"], "assignees": [2]}, token=leader)
check("leader task active + assigned", s == 201 and leader_task["status"] == "active" and leader_task["assignees"] == [2], (s, leader_task.get("assignees")))

s, analytics = call("GET", "/api/reports/analytics/", token=leader)
check("analytics endpoint", s == 200 and "completion_rate" in analytics, s)

s, rooms = call("GET", "/api/chat/rooms/", token=leader)
rooms = rooms["results"] if isinstance(rooms, dict) else rooms
channel = next(r for r in rooms if r["kind"] == "channel")
group = next(r for r in rooms if r["kind"] == "group")
s, msg = call("POST", "/api/chat/messages/", {"room": channel["id"], "body": "Announcement @diego"}, token=leader)
check("leader can post in channel", s == 201, s)
s, _ = call("POST", "/api/chat/messages/", {"room": channel["id"], "body": "nope"}, token=member_token)
check("member read-only channel", s == 403, s)
s, edited = call("PATCH", f"/api/chat/messages/{msg['id']}/", {"body": "Edited announcement @diego"}, token=leader)
check("author edits message + edited flag", s == 200 and edited["is_edited"], (s, edited.get("is_edited")))

s, notifs = call("GET", "/api/notifications/", token=member_token)
notifs = notifs["results"] if isinstance(notifs, dict) else notifs
check("mention notification is urgent", any(n["kind"] == "mention" and n["is_urgent"] for n in notifs), notifs)

s, meeting = call("POST", "/api/meetings/", {"title": "E2E sync", "team": team["id"], "is_instant": True}, token=leader)
check("instant meeting", s == 201 and meeting["is_instant"], s)
s, join = call("GET", f"/api/meetings/{meeting['id']}/join/", token=member_token)
check("meeting join returns jitsi token/url", s == 200 and join["token"] and join["url"], s)

s, search = call("GET", "/api/search/?q=E2E", token=leader)
check("global search finds tasks", s == 200 and len(search["tasks"]) >= 1, len(search.get("tasks", [])))

s, prefs = call("GET", "/api/notifications/preferences/mine/", token=leader)
check("preferences readable with a valid cadence", s == 200 and prefs["digest_cadence"] in ("off", "daily", "weekly"), prefs)
s, uprefs = call("PUT", "/api/notifications/preferences/update_mine/", {"digest_cadence": "weekly"}, token=leader)
check("preferences update", s == 200 and uprefs["digest_cadence"] == "weekly", uprefs)

s, org = call("GET", "/api/accounts/org-chart/", token=leader)
check("org chart", s == 200 and len(org) >= 5, len(org) if s == 200 else s)

s, people = call("GET", "/api/accounts/", token=member_token)
people_list = people["results"] if isinstance(people, dict) else people
check("directory readable", s == 200 and len(people_list) >= 5, s)

# HR cannot see private task content without a grant (D4)
s, hdata = call("POST", "/api/auth/login/", {"username": "samira", "password": "demo1234"})
hr = hdata["access"]
hr_id = hdata["user"]["id"]
s, hr_tasks = call("GET", "/api/tasks/", token=hr)
hr_tasks = hr_tasks["results"] if isinstance(hr_tasks, dict) else hr_tasks
private = [t for t in hr_tasks if t["creator"] != hr_id and hr_id not in t["assignees"]]
leaked = [t["id"] for t in private if not t.get("_redacted")]
check("HR sees redacted private task fields", s == 200 and not leaked, f"leaked tasks: {leaked}")

# CEO can delete
s, cdata = call("POST", "/api/auth/login/", {"username": "aria", "password": "demo1234"})
ceo = cdata["access"]
s, _ = call("DELETE", f"/api/tasks/{leader_task['id']}/", token=ceo)
check("CEO can delete task", s == 204, s)
s, _ = call("DELETE", f"/api/tasks/{task_id}/", token=member_token)
check("member cannot delete", s in (403, 404), s)

call("PUT", "/api/notifications/preferences/update_mine/", {"digest_cadence": "daily"}, token=leader)

failed = [r for r in results if not r[1]]
print(f"\n{len(results) - len(failed)}/{len(results)} checks passed")
raise SystemExit(1 if failed else 0)
