from rest_framework import serializers
from .models import Task, TaskEvent, TaskReport
from apps.teams.models import has_permission

FIELD_PERMS = {
    "description": "task.view.description",
    "assignees": "task.view.assignees",
    "deadline": "task.view.deadline",
    "attachments": "task.view.attachments",
    "report": "task.view.report",
}


class TaskSerializer(serializers.ModelSerializer):
    working_days = serializers.ReadOnlyField()
    assignee_names = serializers.SerializerMethodField()
    creator_name = serializers.SerializerMethodField()
    team_name = serializers.SerializerMethodField()

    class Meta:
        model = Task
        fields = [
            "id", "title", "description", "team", "team_name", "creator", "creator_name",
            "assignees", "assignee_names", "status", "is_draft", "opened_at", "deadline",
            "attachments", "report_text", "version", "rejection_reason", "approved_by",
            "working_days", "updated_at",
        ]
        read_only_fields = ["creator", "is_draft", "version", "approved_by", "rejection_reason", "updated_at", "opened_at"]

    def get_assignee_names(self, obj):
        return [u.get_full_name() or u.username for u in obj.assignees.all()]

    def get_creator_name(self, obj):
        return obj.creator.get_full_name() or obj.creator.username

    def get_team_name(self, obj):
        return obj.team.name if obj.team else ""

    def to_representation(self, instance):
        data = super().to_representation(instance)
        req = self.context.get("request")
        if req and req.user.is_authenticated:
            user = req.user
            privileged = (
                instance.creator_id == user.id
                or instance.assignees.filter(pk=user.pk).exists()
                or user.position in ("leader", "ceo")
                or user.is_superuser
            )
            if not privileged:
                # D3: per-field task visibility grants
                for field, code in FIELD_PERMS.items():
                    if has_permission(user, code, instance.team):
                        continue
                    if field == "assignees":
                        data["assignees"] = []
                        data["assignee_names"] = []
                        data["_redacted"] = True
                    elif field == "attachments":
                        data["attachments"] = None
                        data["_redacted"] = True
                    elif field == "report":
                        data["report_text"] = ""
                        data["_redacted"] = True
                    elif field == "deadline":
                        data["deadline"] = None
                        data["_redacted"] = True
                    else:
                        data[field] = ""
                        data["_redacted"] = True
        return data


class TaskEventSerializer(serializers.ModelSerializer):
    actor_name = serializers.SerializerMethodField()

    class Meta:
        model = TaskEvent
        fields = ["id", "task", "version", "actor", "actor_name", "change_type", "changes", "created_at"]

    def get_actor_name(self, obj):
        return obj.actor.get_full_name() or obj.actor.username


class TaskReportSerializer(serializers.ModelSerializer):
    author_name = serializers.SerializerMethodField()

    class Meta:
        model = TaskReport
        fields = ["id", "task", "author", "author_name", "content", "attachment", "created_at", "updated_at"]

    def get_author_name(self, obj):
        return obj.author.get_full_name() or obj.author.username
