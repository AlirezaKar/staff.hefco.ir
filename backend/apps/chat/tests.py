from django.test import TestCase
from rest_framework.test import APIClient


class ChatRoomPreviewTests(TestCase):
    def test_room_payload_contains_latest_non_deleted_message_preview(self):
        from django.contrib.auth import get_user_model
        from apps.teams.models import Membership, Team
        from apps.chat.models import ChatRoom

        user = get_user_model().objects.create_user("preview-member", password="demo1234", position="member")
        team = Team.objects.create(name="Preview team", created_by=user)
        Membership.objects.create(user=user, team=team, role="member")
        room = ChatRoom.objects.create(team=team, kind="group", name="User-created room")
        client = APIClient()
        client.force_authenticate(user)
        sent = client.post("/api/chat/messages/", {"room": room.id, "body": "A recent update"}, format="json")
        self.assertEqual(sent.status_code, 201, sent.data)

        response = client.get("/api/chat/rooms/")
        self.assertEqual(response.status_code, 200)
        rows = response.data.get("results", response.data)
        payload = next(row for row in rows if row["id"] == room.id)
        self.assertEqual(payload["name"], "User-created room")
        self.assertEqual(payload["last_message_body"], "A recent update")
        self.assertEqual(payload["last_message_author"], "preview-member")
        self.assertIsNotNone(payload["last_message_at"])
