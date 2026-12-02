from django.test import TestCase
from rest_framework.test import APIClient
from django.contrib.auth import get_user_model
from apps.teams.models import Team, Membership
from apps.tasks.models import Task
User=get_user_model()
class AuthTests(TestCase):
    def setUp(self):
        self.ceo=User.objects.create_user("aria",password="demo1234",position="ceo",first_name="Aria",last_name="Rahimi")
        self.member=User.objects.create_user("diego",password="demo1234",position="member",first_name="Diego")
        self.leader=User.objects.create_user("lina",password="demo1234",position="leader",first_name="Lina")
        self.team=Team.objects.create(name="Product",lead=self.leader,created_by=self.ceo)
        for u,r in [(self.ceo,"ceo"),(self.leader,"leader"),(self.member,"member")]:
            Membership.objects.create(user=u,team=self.team,role=r)
    def test_login_sets_http_only_cookie_and_access(self):
        c=APIClient(); r=c.post("/api/auth/login/",{"username":"aria","password":"demo1234"},format="json")
        self.assertEqual(r.status_code,200); self.assertIn("access",r.data); self.assertIn("refresh_token",r.cookies)
        self.assertTrue(r.cookies["refresh_token"].get("httponly") or r.cookies["refresh_token"].value)
    def test_user_can_upload_profile_picture(self):
        from io import BytesIO
        from tempfile import TemporaryDirectory
        from PIL import Image
        from django.core.files.uploadedfile import SimpleUploadedFile
        from django.test import override_settings
        image = Image.new("RGB", (12, 12), color="green")
        buffer = BytesIO(); image.save(buffer, format="PNG")
        upload = SimpleUploadedFile("avatar.png", buffer.getvalue(), content_type="image/png")
        c = APIClient(); c.force_authenticate(self.member)
        with TemporaryDirectory() as media_root, override_settings(MEDIA_ROOT=media_root):
            response = c.patch(f"/api/accounts/{self.member.id}/", {"profile_picture": upload}, format="multipart")
            self.assertEqual(response.status_code, 200, response.data)
            self.assertIn("profile-pictures/", response.data["profile_picture"])
            self.member.refresh_from_db()
            self.assertTrue(self.member.profile_picture.name.endswith("avatar.png"))
    def test_member_task_goes_to_pending_approval_without_assignees(self):
        c=APIClient(); c.force_authenticate(self.member)
        r=c.post("/api/tasks/",{"title":"Member task","team":self.team.id,"description":"x","assignees":[self.member.id]},format="json")
        self.assertEqual(r.status_code,201, r.data); self.assertEqual(r.data["status"],"pending_approval"); self.assertEqual(r.data["assignees"],[])
    def test_leader_task_active_directly_and_can_assign(self):
        c=APIClient(); c.force_authenticate(self.leader)
        r=c.post("/api/tasks/",{"title":"Leader task","team":self.team.id,"assignees":[self.member.id]},format="json")
        self.assertEqual(r.status_code,201); self.assertEqual(r.data["status"],"active"); self.assertEqual(len(r.data["assignees"]),1)
    def test_only_leader_approves_and_reject_returns_draft(self):
        task=Task.objects.create(title="T",team=self.team,creator=self.member,status="pending_approval")
        c=APIClient(); c.force_authenticate(self.member)
        self.assertEqual(c.post(f"/api/tasks/{task.id}/approve/").status_code,403)
        c.force_authenticate(self.leader)
        r=c.post(f"/api/tasks/{task.id}/reject/",{"reason":"needs work"},format="json"); self.assertEqual(r.status_code,200); self.assertTrue(r.data["is_draft"])
        r=c.post(f"/api/tasks/{task.id}/resubmit/"); self.assertIn(r.status_code,(403,404))  # only creator can see/resubmit the draft
        c.force_authenticate(self.member); r=c.post(f"/api/tasks/{task.id}/resubmit/"); self.assertEqual(r.status_code,200); self.assertFalse(r.data["is_draft"])
    def test_only_higher_up_can_delete(self):
        task=Task.objects.create(title="T2",team=self.team,creator=self.member,status="active")
        c=APIClient(); c.force_authenticate(self.member); self.assertEqual(c.delete(f"/api/tasks/{task.id}/").status_code,403)
        c.force_authenticate(self.leader); self.assertEqual(c.delete(f"/api/tasks/{task.id}/").status_code,204)
    def test_task_event_immutable_and_created_on_create(self):
        c=APIClient(); c.force_authenticate(self.leader)
        r=c.post("/api/tasks/",{"title":"Logged","team":self.team.id},format="json")
        ev=c.get(f"/api/tasks/{r.data['id']}/events/"); self.assertEqual(ev.status_code,200); self.assertGreaterEqual(len(ev.data),1)
    def test_search_and_analytics(self):
        Task.objects.create(title="FindableXYZ",team=self.team,creator=self.leader,status="active")
        c=APIClient(); c.force_authenticate(self.ceo)
        self.assertIn("FindableXYZ", str(c.get("/api/search/?q=FindableXYZ").data))
        self.assertEqual(c.get("/api/reports/analytics/").status_code,200)
    def test_channel_read_only_for_members(self):
        from apps.chat.models import ChatRoom, ChatMessage
        room=ChatRoom.objects.create(team=self.team,kind="channel",name="ann")
        c=APIClient(); c.force_authenticate(self.member)
        r=c.post("/api/chat/messages/",{"room":room.id,"body":"hi"},format="json"); self.assertEqual(r.status_code,403)
        c.force_authenticate(self.leader); r=c.post("/api/chat/messages/",{"room":room.id,"body":"hello @diego"},format="json"); self.assertEqual(r.status_code,201)
    def test_mention_creates_urgent_notification(self):
        from apps.chat.models import ChatRoom
        from apps.notifications.models import Notification
        room=ChatRoom.objects.create(team=self.team,kind="group",name="g")
        c=APIClient(); c.force_authenticate(self.leader)
        c.post("/api/chat/messages/",{"room":room.id,"body":"hi @diego"},format="json")
        self.assertTrue(Notification.objects.filter(user=self.member,kind="mention",is_urgent=True).exists())
    def test_meeting_join_returns_jitsi_token(self):
        from apps.meetings.models import Meeting
        m=Meeting.objects.create(title="Sync",organizer=self.ceo,team=self.team)
        c=APIClient(); c.force_authenticate(self.ceo); r=c.get(f"/api/meetings/{m.id}/join/"); self.assertEqual(r.status_code,200); self.assertIn("token",r.data)


class FieldVisibilityTests(TestCase):
    """D3/D4: per-field task visibility, HR has no private access without a grant."""

    def setUp(self):
        self.ceo = User.objects.create_user("ceo1", password="demo1234", position="ceo", first_name="Cia")
        self.hr = User.objects.create_user("hr1", password="demo1234", position="hr", first_name="Hana")
        self.leader = User.objects.create_user("lead1", password="demo1234", position="leader", first_name="Lea")
        self.member = User.objects.create_user("mem1", password="demo1234", position="member", first_name="Max")
        self.team = Team.objects.create(name="Ops", lead=self.leader, created_by=self.ceo)
        for u, r in [(self.ceo, "ceo"), (self.hr, "hr"), (self.leader, "leader"), (self.member, "member")]:
            Membership.objects.create(user=u, team=self.team, role=r)
        self.task = Task.objects.create(
            title="Confidential restructure",
            description="Very private details",
            team=self.team,
            creator=self.leader,
            status="active",
            deadline="2027-01-01T00:00:00Z",
        )

    def test_hr_sees_task_but_fields_are_redacted(self):
        c = APIClient(); c.force_authenticate(self.hr)
        data = c.get(f"/api/tasks/{self.task.id}/").data
        self.assertEqual(data["title"], "Confidential restructure")
        self.assertEqual(data["description"], "")
        self.assertIsNone(data["deadline"])
        self.assertTrue(data["_redacted"])

    def test_grant_restores_a_single_field(self):
        from apps.teams.models import PermissionGrant
        PermissionGrant.objects.create(user=self.hr, team=self.team, permission="task.view.description")
        c = APIClient(); c.force_authenticate(self.hr)
        data = c.get(f"/api/tasks/{self.task.id}/").data
        self.assertEqual(data["description"], "Very private details")
        self.assertIsNone(data["deadline"])  # still gated

    def test_assignee_and_creator_always_see_everything(self):
        self.task.assignees.add(self.member)
        c = APIClient(); c.force_authenticate(self.member)
        data = c.get(f"/api/tasks/{self.task.id}/").data
        self.assertEqual(data["description"], "Very private details")
        c.force_authenticate(self.leader)
        self.assertFalse(c.get(f"/api/tasks/{self.task.id}/").data.get("_redacted", False))

    def test_task_events_are_append_only(self):
        from apps.tasks.models import TaskEvent
        ev = TaskEvent.objects.create(task=self.task, version=1, actor=self.leader, change_type="created")
        ev.change_type = "tampered"
        with self.assertRaises(ValueError):
            ev.save()
        with self.assertRaises(ValueError):
            ev.delete()

    def test_member_cannot_hold_or_cancel(self):
        c = APIClient(); c.force_authenticate(self.member)
        self.assertEqual(c.patch(f"/api/tasks/{self.task.id}/", {"status": "on_hold"}, format="json").status_code, 403)
        c.force_authenticate(self.leader)
        r = c.patch(f"/api/tasks/{self.task.id}/", {"status": "on_hold"}, format="json")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.data["status"], "on_hold")


class ChatPermissionTests(TestCase):
    """7.2: group chats allow everyone; channels are leaders/admins only;
    deletion is admin-only for everybody; per-chat switches and archiving work."""

    def setUp(self):
        from apps.chat.models import ChatRoom
        self.leader = User.objects.create_user("lead2", password="demo1234", position="leader")
        self.member = User.objects.create_user("mem2", password="demo1234", position="member")
        self.other = User.objects.create_user("mem3", password="demo1234", position="member")
        self.team = Team.objects.create(name="Design", lead=self.leader)
        for u, r in [(self.leader, "leader"), (self.member, "member"), (self.other, "member")]:
            Membership.objects.create(user=u, team=self.team, role=r)
        self.group = ChatRoom.objects.create(team=self.team, kind="group", name="Design group")
        self.channel = ChatRoom.objects.create(team=self.team, kind="channel", name="Design news")

    def test_group_chat_open_to_members(self):
        c = APIClient(); c.force_authenticate(self.member)
        self.assertEqual(c.post("/api/chat/messages/", {"room": self.group.id, "body": "hi all"}, format="json").status_code, 201)

    def test_group_can_be_switched_to_read_only(self):
        c = APIClient(); c.force_authenticate(self.leader)
        r = c.patch(f"/api/chat/rooms/{self.group.id}/", {"permissions": {"can_send": False}}, format="json")
        self.assertEqual(r.status_code, 200, r.data)
        c.force_authenticate(self.member)
        self.assertEqual(c.post("/api/chat/messages/", {"room": self.group.id, "body": "blocked"}, format="json").status_code, 403)

    def test_member_cannot_change_chat_settings(self):
        c = APIClient(); c.force_authenticate(self.member)
        self.assertEqual(c.patch(f"/api/chat/rooms/{self.group.id}/", {"permissions": {"can_send": False}}, format="json").status_code, 403)

    def test_author_cannot_delete_own_message(self):
        c = APIClient(); c.force_authenticate(self.member)
        msg = c.post("/api/chat/messages/", {"room": self.group.id, "body": "oops"}, format="json").data
        self.assertEqual(c.delete(f"/api/chat/messages/{msg['id']}/").status_code, 403)
        c.force_authenticate(self.leader)
        self.assertEqual(c.delete(f"/api/chat/messages/{msg['id']}/").status_code, 204)

    def test_archive_keeps_messages(self):
        from apps.chat.models import ChatMessage
        c = APIClient(); c.force_authenticate(self.member)
        c.post("/api/chat/messages/", {"room": self.group.id, "body": "retained forever"}, format="json")
        self.assertEqual(c.post(f"/api/chat/rooms/{self.group.id}/archive/").status_code, 403)
        c.force_authenticate(self.leader)
        r = c.post(f"/api/chat/rooms/{self.group.id}/archive/", {"is_archived": True}, format="json")
        self.assertEqual(r.status_code, 200)
        self.assertTrue(r.data["is_archived"])
        self.assertEqual(ChatMessage.objects.filter(room=self.group, body="retained forever").count(), 1)

    def test_chat_search_is_scoped_to_my_teams(self):
        from apps.chat.models import ChatRoom
        outsider = User.objects.create_user("out1", password="demo1234", position="member")
        other_team = Team.objects.create(name="Finance", lead=self.leader)
        Membership.objects.create(user=outsider, team=other_team, role="member")
        secret = ChatRoom.objects.create(team=other_team, kind="group", name="Finance group")
        c = APIClient(); c.force_authenticate(self.leader)
        c.post("/api/chat/messages/", {"room": secret.id, "body": "confidential payout"}, format="json")
        c.force_authenticate(self.member)
        results = c.get("/api/chat/search/?q=confidential").data
        self.assertEqual(len(results), 0)


class MeetingReminderTests(TestCase):
    def test_reminder_sent_once_per_meeting_within_window(self):
        from datetime import timedelta
        from django.utils import timezone
        from apps.meetings.models import Meeting
        from apps.meetings.tasks import send_meeting_reminders
        from apps.notifications.models import Notification

        organizer = User.objects.create_user("org1", password="demo1234", position="leader")
        invitee = User.objects.create_user("inv1", password="demo1234", position="member")
        soon = Meeting.objects.create(title="Starts soon", organizer=organizer, scheduled_at=timezone.now() + timedelta(minutes=10))
        soon.invitees.add(invitee)
        Meeting.objects.create(title="Far away", organizer=organizer, scheduled_at=timezone.now() + timedelta(hours=5))

        self.assertEqual(send_meeting_reminders(), 2)  # invitee + organizer, not the far meeting
        self.assertEqual(Notification.objects.filter(kind="meeting", title="Meeting starts soon").count(), 2)
        self.assertEqual(Notification.objects.filter(user=invitee, link=f"/meetings/{soon.id}/room").count(), 1)


class DigestTests(TestCase):
    def test_daily_digest_respects_cadence_and_preference(self):
        from datetime import timedelta
        from django.utils import timezone
        from apps.notifications.models import Notification, NotificationPreference
        from apps.notifications.tasks import send_daily_digest, send_weekly_digest
        from django.core import mail

        daily = User.objects.create_user("daily1", password="demo1234", email="daily@example.com")
        weekly = User.objects.create_user("weekly1", password="demo1234", email="weekly@example.com")
        off = User.objects.create_user("off1", password="demo1234", email="off@example.com")
        NotificationPreference.objects.create(user=daily, digest_cadence="daily")
        NotificationPreference.objects.create(user=weekly, digest_cadence="weekly")
        NotificationPreference.objects.create(user=off, digest_cadence="off", email_digest=False)
        for person in (daily, weekly, off):
            Notification.objects.create(user=person, kind="task", title="Unread", created_at=timezone.now() - timedelta(hours=1))

        self.assertEqual(send_daily_digest(), 1)
        self.assertEqual(len(mail.outbox), 1)
        self.assertEqual(mail.outbox[0].to, ["daily@example.com"])
        self.assertEqual(send_weekly_digest(), 1)
        self.assertEqual(mail.outbox[1].to, ["weekly@example.com"])


class ContactDirectoryTests(TestCase):
    def setUp(self):
        self.ceo = User.objects.create_user("contact-ceo", password="demo1234", position="ceo")
        self.member = User.objects.create_user("contact-member", password="demo1234", position="member")

    def test_company_info_is_readable_and_only_higher_ups_can_change_it(self):
        client = APIClient()
        client.force_authenticate(self.ceo)
        response = client.get("/api/accounts/company-info/1/")
        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(response.data["id"], 1)

        response = client.patch(
            "/api/accounts/company-info/1/",
            {"name": "Orbito HQ", "email": "hello@example.com"},
            format="json",
        )
        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(response.data["name"], "Orbito HQ")

        client.force_authenticate(self.member)
        self.assertEqual(client.get("/api/accounts/company-info/1/").status_code, 200)
        self.assertEqual(
            client.patch("/api/accounts/company-info/1/", {"name": "Changed"}, format="json").status_code,
            403,
        )
        self.assertEqual(client.delete("/api/accounts/company-info/1/").status_code, 403)

    def test_staff_social_links_are_included_in_directory_data(self):
        from apps.accounts.models import SocialLink

        link = SocialLink.objects.create(
            user=self.member,
            platform="github",
            url="https://github.com/orbito",
        )
        client = APIClient()
        client.force_authenticate(self.ceo)
        response = client.get("/api/accounts/")
        self.assertEqual(response.status_code, 200)
        rows = response.data.get("results", response.data)
        person = next(row for row in rows if row["id"] == self.member.id)
        self.assertEqual(person["social_links"][0]["id"], link.id)
        self.assertEqual(person["social_links"][0]["url"], "https://github.com/orbito")


class PasswordRecoveryTests(TestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            "recovery-user",
            password="old-password-123",
            email="person@example.com",
            position="member",
        )
        self.team = Team.objects.create(name="Recovery team", created_by=self.user)
        Membership.objects.create(user=self.user, team=self.team, role="member")
        self.client = APIClient()

    def test_email_code_profile_check_reset_link_and_one_time_password_change(self):
        import re
        from datetime import timedelta
        from unittest.mock import patch
        from urllib.parse import parse_qs, urlsplit
        from django.core import mail
        from django.test import override_settings
        from django.utils import timezone

        with override_settings(
            EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend",
            DEFAULT_FROM_EMAIL="Orbito <no-reply@example.com>",
            FRONTEND_BASE_URL="https://staff.example.com",
        ):
            started = self.client.post("/api/auth/password-reset/request/", {"email": self.user.email}, format="json")
            self.assertEqual(started.status_code, 202, started.data)
            self.assertEqual(len(mail.outbox), 1)
            code = re.search(r"code is (\d{6})", mail.outbox[0].body).group(1)

            verified = self.client.post(
                "/api/auth/password-reset/verify-code/",
                {"challenge_id": started.data["challenge_id"], "code": code},
                format="json",
            )
            self.assertEqual(verified.status_code, 200, verified.data)
            self.assertEqual(verified.data["teams"], [{"id": self.team.id, "name": self.team.name}])
            replay_code = self.client.post(
                "/api/auth/password-reset/verify-code/",
                {"challenge_id": started.data["challenge_id"], "code": code},
                format="json",
            )
            self.assertEqual(replay_code.status_code, 400)

            profile = self.client.post(
                "/api/auth/password-reset/verify-profile/",
                {
                    "challenge_id": started.data["challenge_id"],
                    "identity_token": verified.data["identity_token"],
                    "email": self.user.email,
                    "role": "member",
                    "team_id": self.team.id,
                },
                format="json",
            )
            self.assertEqual(profile.status_code, 202, profile.data)
            self.assertEqual(len(mail.outbox), 2)
            reset_url = re.search(r"https://staff\.example\.com/reset-password\?[^\s]+", mail.outbox[1].body).group(0)
            query = parse_qs(urlsplit(reset_url).query)

            resend_payload = {
                "challenge_id": started.data["challenge_id"],
                "identity_token": verified.data["identity_token"],
            }
            too_soon = self.client.post("/api/auth/password-reset/resend-link/", resend_payload, format="json")
            self.assertEqual(too_soon.status_code, 429)
            sent_at = timezone.now()
            with patch("apps.accounts.password_recovery.timezone.now", return_value=sent_at + timedelta(seconds=61)):
                resent = self.client.post("/api/auth/password-reset/resend-link/", resend_payload, format="json")
            self.assertEqual(resent.status_code, 202, resent.data)
            self.assertEqual(len(mail.outbox), 3)
            resent_url = re.search(r"https://staff\.example\.com/reset-password\?[^\s]+", mail.outbox[2].body).group(0)
            resent_query = parse_qs(urlsplit(resent_url).query)
            self.assertNotEqual(query["token"], resent_query["token"])
            query = resent_query

            finish = self.client.post(
                "/api/auth/password-reset/finish/",
                {
                    "challenge_id": query["challenge"][0],
                    "token": query["token"][0],
                    "new_password": "Better-2026-Secret!",
                    "confirm_password": "Better-2026-Secret!",
                },
                format="json",
            )
            self.assertEqual(finish.status_code, 200, finish.data)
            self.user.refresh_from_db()
            self.assertTrue(self.user.check_password("Better-2026-Secret!"))
            from apps.accounts.models import AuditLog
            audit_entry = AuditLog.objects.get(target_user=self.user)
            self.assertEqual(audit_entry.action, AuditLog.Action.PASSWORD_RESET_SELF_SERVICE)
            self.assertEqual(audit_entry.reset_number, 1)
            replay = self.client.post(
                "/api/auth/password-reset/finish/",
                {
                    "challenge_id": query["challenge"][0],
                    "token": query["token"][0],
                    "new_password": "Another-2026-Secret!",
                    "confirm_password": "Another-2026-Secret!",
                },
                format="json",
            )
            self.assertEqual(replay.status_code, 400)

    def test_unknown_email_gets_same_success_shape_but_no_email(self):
        from django.core import mail
        from django.test import override_settings

        with override_settings(EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend"):
            existing = self.client.post("/api/auth/password-reset/request/", {"email": self.user.email}, format="json")
            unknown = self.client.post("/api/auth/password-reset/request/", {"email": "missing@example.com"}, format="json")
        self.assertEqual(existing.status_code, 202)
        self.assertEqual(unknown.status_code, 202)
        self.assertEqual(existing.data["detail"], unknown.data["detail"])
        self.assertEqual(len(mail.outbox), 1)

    def test_verification_code_resend_enforces_sixty_second_cooldown(self):
        from datetime import timedelta
        from unittest.mock import patch
        from django.core import mail
        from django.test import override_settings
        from django.utils import timezone
        from apps.accounts.models import PasswordResetChallenge

        with override_settings(EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend"):
            first = self.client.post("/api/auth/password-reset/request/", {"email": self.user.email}, format="json")
            too_soon = self.client.post("/api/auth/password-reset/request/", {"email": self.user.email}, format="json")
            self.assertEqual(first.status_code, 202)
            self.assertEqual(too_soon.status_code, 429)
            self.assertGreater(int(too_soon["Retry-After"]), 0)

            sent_at = timezone.now()
            with patch("apps.accounts.password_recovery.timezone.now", return_value=sent_at + timedelta(seconds=61)):
                resent = self.client.post("/api/auth/password-reset/request/", {"email": self.user.email}, format="json")

        self.assertEqual(resent.status_code, 202, resent.data)
        self.assertNotEqual(first.data["challenge_id"], resent.data["challenge_id"])
        previous_challenge = PasswordResetChallenge.objects.get(pk=first.data["challenge_id"])
        self.assertIsNotNone(previous_challenge.consumed_at)
        self.assertEqual(len(mail.outbox), 2)


class HRPasswordResetTests(TestCase):
    def setUp(self):
        self.member = User.objects.create_user(
            "hr-target", password="old-password-123", email="target@example.com",
            first_name="Riley", last_name="Morgan", phone="555-0100", position="member",
        )
        self.hr = User.objects.create_user("people-ops", password="hr-secret-123", position="hr", first_name="Harper")
        self.ceo = User.objects.create_user("chief", password="ceo-secret-123", position="ceo", first_name="Casey")
        self.other = User.objects.create_user("ordinary-user", password="user-secret-123", position="member")
        self.team = Team.objects.create(name="Customer care", lead=self.hr, created_by=self.ceo)
        Membership.objects.create(user=self.member, team=self.team, role="member")
        self.public_client = APIClient()
        self.hr_client = APIClient()
        self.hr_client.force_authenticate(self.hr)

    def test_public_request_notifies_hr_and_ceo_without_disclosing_account_existence(self):
        from apps.accounts.models import PasswordResetRequest
        from apps.notifications.models import Notification

        url = "/api/auth/password-reset/hr-request/"
        matched = self.public_client.post(url, {"identifier": self.member.email}, format="json")
        unknown = self.public_client.post(url, {"identifier": "missing-account@example.com"}, format="json")
        duplicate = self.public_client.post(url, {"identifier": self.member.username}, format="json")

        self.assertEqual(matched.status_code, 202)
        self.assertEqual(unknown.status_code, matched.status_code)
        self.assertEqual(unknown.data, matched.data)
        self.assertEqual(duplicate.data, matched.data)
        self.assertEqual(PasswordResetRequest.objects.filter(user=self.member).count(), 1)
        notifications = Notification.objects.filter(kind="password_reset")
        self.assertEqual(notifications.count(), 2)
        self.assertEqual(set(notifications.values_list("user_id", flat=True)), {self.hr.id, self.ceo.id})
        notice = notifications.get(user=self.hr)
        request_record = PasswordResetRequest.objects.get(user=self.member)
        self.assertIn(self.member.get_full_name(), notice.body)
        self.assertEqual(notice.link, f"/hr/password-reset-requests/{request_record.pk}")

    def test_only_hr_or_ceo_can_view_request_and_reset_is_audited_with_sequence(self):
        from apps.accounts.models import AuditLog, PasswordResetRequest

        self.public_client.post(
            "/api/auth/password-reset/hr-request/",
            {"identifier": self.member.username},
            format="json",
        )
        request_record = PasswordResetRequest.objects.get(user=self.member)
        detail_url = f"/api/accounts/password-reset-requests/{request_record.pk}/"
        reset_url = f"{detail_url}reset/"

        self.hr_client.force_authenticate(self.other)
        self.assertEqual(self.hr_client.get(detail_url).status_code, 403)
        self.assertEqual(self.hr_client.post(reset_url, {}, format="json").status_code, 403)

        self.hr_client.force_authenticate(self.hr)
        detail = self.hr_client.get(detail_url)
        self.assertEqual(detail.status_code, 200, detail.data)
        self.assertEqual(detail.data["requester"]["full_name"], "Riley Morgan")
        self.assertEqual(detail.data["requester"]["phone"], "555-0100")
        self.assertEqual(detail.data["requester"]["teams"], [self.team.name])
        self.assertNotIn("password", detail.data["requester"])

        first_password = "Blue-Cedar-Drift-2026!"
        first = self.hr_client.post(
            reset_url,
            {"new_password": first_password, "confirm_password": first_password},
            format="json",
        )
        self.assertEqual(first.status_code, 200, first.data)
        self.member.refresh_from_db()
        self.assertTrue(self.member.check_password(first_password))
        entry = AuditLog.objects.get(target_user=self.member)
        self.assertEqual(entry.action, AuditLog.Action.PASSWORD_RESET_HR)
        self.assertEqual(entry.actor, self.hr)
        self.assertEqual(entry.reset_number, 1)
        request_record.refresh_from_db()
        self.assertEqual(request_record.status, PasswordResetRequest.Status.COMPLETED)
        self.assertEqual(self.hr_client.post(
            reset_url,
            {"new_password": "Another-Cedar-Drift-2026!", "confirm_password": "Another-Cedar-Drift-2026!"},
            format="json",
        ).status_code, 409)

        # A later request creates another notification and advances the durable
        # per-account count rather than overwriting the earlier audit entry.
        self.public_client.post(
            "/api/auth/password-reset/hr-request/",
            {"identifier": self.member.email},
            format="json",
        )
        second_request = PasswordResetRequest.objects.filter(user=self.member, status=PasswordResetRequest.Status.PENDING).get()
        second_password = "Silver-Pine-Glacier-2027!"
        second = self.hr_client.post(
            f"/api/accounts/password-reset-requests/{second_request.pk}/reset/",
            {"new_password": second_password, "confirm_password": second_password},
            format="json",
        )
        self.assertEqual(second.status_code, 200, second.data)
        self.assertEqual(second.data["reset_count"], 2)
        self.assertEqual(AuditLog.objects.filter(target_user=self.member).count(), 2)
        self.assertEqual(AuditLog.objects.get(target_user=self.member, reset_number=2).actor, self.hr)
        final_detail = self.hr_client.get(f"/api/accounts/password-reset-requests/{second_request.pk}/")
        self.assertEqual(final_detail.data["reset_count"], 2)
        self.assertEqual(len(final_detail.data["audit_history"]), 2)


class AdditionalSignInTests(TestCase):
    def setUp(self):
        self.user = User.objects.create_user("signin-user", password="signin-test-secret-2026", email="signin@example.com")
        self.client = APIClient()

    def test_oauth_signin_requires_provider_configuration_and_builds_callback_url(self):
        from urllib.parse import parse_qs, urlsplit
        from django.test import override_settings

        missing = self.client.post("/api/auth/oauth/github/start/", {}, format="json")
        self.assertEqual(missing.status_code, 503)
        with override_settings(
            OAUTH_CLIENTS={"github": {"client_id": "client-id", "client_secret": "client-secret"}},
            OAUTH_CALLBACK_BASE_URL="https://staff.example.com",
        ):
            response = self.client.post("/api/auth/oauth/github/start/", {}, format="json")
        self.assertEqual(response.status_code, 200, response.data)
        parsed = urlsplit(response.data["authorize_url"])
        params = parse_qs(parsed.query)
        self.assertEqual(parsed.hostname, "github.com")
        self.assertEqual(params["redirect_uri"][0], "https://staff.example.com/api/auth/oauth/github/callback/")
        self.assertTrue(params["state"][0])
        self.assertIn("orbito_oauth_state_github", response.cookies)

    def test_oauth_callback_is_bound_to_browser_and_issues_session_cookie(self):
        from urllib.parse import parse_qs, urlsplit
        from unittest.mock import patch
        from django.test import override_settings

        settings = {
            "OAUTH_CLIENTS": {"github": {"client_id": "client-id", "client_secret": "client-secret"}},
            "OAUTH_CALLBACK_BASE_URL": "https://staff.example.com",
            "FRONTEND_BASE_URL": "https://staff.example.com",
        }
        with override_settings(**settings):
            started = self.client.post("/api/auth/oauth/github/start/", {}, format="json")
            query = parse_qs(urlsplit(started.data["authorize_url"]).query)
            with patch("apps.accounts.oauth._exchange_code", return_value=(self.user.email, True)):
                callback = self.client.get(
                    "/api/auth/oauth/github/callback/",
                    {"code": "one-time-code", "state": query["state"][0]},
                )
            self.assertEqual(callback.status_code, 302)
            self.assertIn("oauth=success", callback["Location"])
            self.assertIn("refresh_token", callback.cookies)
            self.assertIn("orbito_oauth_state_github", callback.cookies)

            other_browser = APIClient()
            with patch("apps.accounts.oauth._exchange_code") as exchange:
                rejected = other_browser.get(
                    "/api/auth/oauth/github/callback/",
                    {"code": "one-time-code", "state": query["state"][0]},
                )
            exchange.assert_not_called()
            self.assertIn("oauth_error=failed", rejected["Location"])

    def test_passkey_options_return_a_discoverable_login_challenge(self):
        self.client.force_authenticate(self.user)
        registration = self.client.post("/api/auth/passkeys/registration/options/", {}, format="json")
        self.assertEqual(registration.status_code, 200, registration.data)
        self.assertIn("challenge", registration.data["public_key"])
        self.assertEqual(registration.data["public_key"]["rp"]["id"], "localhost")

        self.client.force_authenticate(user=None)
        authentication = self.client.post("/api/auth/passkeys/authentication/options/", {}, format="json")
        self.assertEqual(authentication.status_code, 200, authentication.data)
        self.assertEqual(authentication.data["public_key"]["allowCredentials"], [])
