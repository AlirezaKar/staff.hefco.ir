
from rest_framework import viewsets, status
from rest_framework.decorators import api_view, permission_classes, action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.exceptions import PermissionDenied
from django.db.models import Count, Q
from django.utils import timezone
from .models import Task, TaskEvent, TaskReport
from .serializers import TaskSerializer, TaskEventSerializer, TaskReportSerializer
from apps.teams.models import has_permission, Membership
from apps.notifications.models import Notification

def _log(task, actor, change_type, changes):
    TaskEvent.objects.create(task=task, version=task.version, actor=actor, change_type=change_type, changes=changes)

class TaskViewSet(viewsets.ModelViewSet):
    serializer_class=TaskSerializer; permission_classes=[IsAuthenticated]
    filterset_fields=["team","status","creator","is_draft"]; search_fields=["title","description"]
    # leader-only transitions; members may only review-complete their own tasks
    LEADER_ONLY={"on_hold","canceled"}
    def get_queryset(self):
        u=self.request.user; qs=Task.objects.all()
        if u.position in ("ceo","hr") or u.is_superuser:
            # HR sees list but per-field redaction applies in serializer; drafts only creator
            qs=qs.filter(Q(is_draft=False)|Q(creator=u))
        else:
            qs=qs.filter(Q(team__memberships__user=u,team__memberships__is_active=True)|Q(creator=u)|Q(assignees=u))
            qs=qs.filter(Q(is_draft=False)|Q(creator=u))
        return qs.distinct()
    def perform_create(self, serializer):
        u=self.request.user
        if not has_permission(u,"task.create", serializer.validated_data.get("team")):
            raise PermissionDenied("No create permission")
        team=serializer.validated_data.get("team")
        # D2/D5: member-created -> pending_approval, no assignees; higher-up -> active directly
        is_higher = u.position in ("leader","ceo") or (team and team.lead==u)
        assignees=serializer.validated_data.pop("assignees",[]) if "assignees" in serializer.validated_data else []
        task=serializer.save(creator=u, status=TaskStatus.ACTIVE if is_higher else TaskStatus.PENDING_APPROVAL, is_draft=False)
        if is_higher:
            for a in assignees: task.assignees.add(a)
        else:
            # member tasks carry no assignees until leader assigns (D5)
            pass
        _log(task,u,"created",{"title":task.title,"status":task.status})
        # notify leaders
        if not is_higher and team and team.lead:
            Notification.objects.create(user=team.lead,kind="approval",title="Task pending approval",body=task.title,link=f"/tasks/{task.id}")
    def update(self, request, *args, **kwargs):
        # Log the transition after the serializer has actually persisted the status.
        response = super().update(request, *args, **kwargs)
        return response

    def perform_update(self, serializer):
        task=serializer.instance; u=self.request.user
        is_owner=task.creator==u; is_higher=u.position in ("leader","ceo") or (task.team and task.team.lead==u)
        if not (is_owner or has_permission(u,"task.edit_any",task.team) or is_higher):
            raise PermissionDenied("Cannot edit this task")
        # D5: only leaders+ can assign
        if "assignees" in self.request.data and not is_higher:
            raise PermissionDenied("Only Team Leaders and above can assign people")
        new_status = self.request.data.get("status", task.status)
        if new_status != task.status:
            if new_status in self.LEADER_ONLY and not is_higher:
                raise PermissionDenied("Only team leaders can put a task on hold or cancel it")
            if new_status not in dict(TaskStatus.choices):
                raise PermissionDenied("Invalid status")
        old_status = Task.objects.get(pk=task.pk).status
        task.version+=1
        serializer.save(version=task.version)
        _log(task,u,"updated",{"status":f"{old_status}->{task.status}","version":task.version})
    def perform_destroy(self, instance):
        u=self.request.user
        if not has_permission(u,"task.delete",instance.team):
            raise PermissionDenied("Only higher ups can delete tasks")
        instance.delete()
    @action(detail=True, methods=["post"])
    def approve(self, request, pk=None):
        task=self.get_object(); u=request.user
        if not (task.team.lead==u or u.position in ("leader","ceo")):
            return Response({"detail":"Only Team Leader can approve"},status=403)
        task.status=TaskStatus.ACTIVE; task.is_draft=False; task.approved_by=u; task.version+=1; task.save()
        _log(task,u,"approved",{}); Notification.objects.create(user=task.creator,kind="task",title="Task approved",body=task.title,link=f"/tasks/{task.id}")
        return Response(TaskSerializer(task,context={"request":request}).data)
    @action(detail=True, methods=["post"])
    def reject(self, request, pk=None):
        task=self.get_object(); u=request.user
        if not (task.team.lead==u or u.position in ("leader","ceo")):
            return Response({"detail":"Only Team Leader can reject"},status=403)
        task.is_draft=True; task.rejection_reason=request.data.get("reason",""); task.version+=1; task.save()
        _log(task,u,"rejected",{"reason":task.rejection_reason}); Notification.objects.create(user=task.creator,kind="task",title="Task rejected - returned as draft",body=task.title,link=f"/tasks/{task.id}")
        return Response(TaskSerializer(task,context={"request":request}).data)
    @action(detail=True, methods=["post"])
    def resubmit(self, request, pk=None):
        task=self.get_object()
        if task.creator!=request.user: return Response({"detail":"Only creator can resubmit"},status=403)
        task.is_draft=False; task.status=TaskStatus.PENDING_APPROVAL; task.version+=1; task.save()
        _log(task,request.user,"resubmitted",{})
        return Response(TaskSerializer(task,context={"request":request}).data)
    @action(detail=True, methods=["get"])
    def events(self, request, pk=None):
        task=self.get_object(); return Response(TaskEventSerializer(task.events.all(),many=True).data)
    @action(detail=True, methods=["post"])
    def report(self, request, pk=None):
        task=self.get_object(); u=request.user
        if not has_permission(u,"report.write",task.team):
            return Response({"detail":"No report permission"},status=403)
        rep,created=TaskReport.objects.update_or_create(task=task,defaults={"author":u,"content":request.data.get("content",task.report_text),"attachment":request.FILES.get("attachment",None)})
        task.report_text=rep.content; task.save(update_fields=["report_text","updated_at"])
        _log(task,u,"report_written",{})
        return Response(TaskReportSerializer(rep).data)

from .models import TaskStatus
@api_view(["GET"])
@permission_classes([IsAuthenticated])
def analytics_view(request):
    # completion trend last 6 months + workload by team
    from django.db.models.functions import TruncMonth
    trend=Task.objects.filter(status="completed").annotate(m=TruncMonth("updated_at")).values("m").annotate(c=Count("id")).order_by("m")
    workload=Task.objects.values("team__name").annotate(c=Count("id"), done=Count("id",filter=Q(status="completed"))).order_by("-c")
    total=Task.objects.count(); done=Task.objects.filter(status="completed").count()
    return Response({"completion_trend":[{"month":str(x["m"])[:7],"completed":x["c"]} for x in trend],"workload_by_team":[{"team":x["team__name"],"tasks":x["c"],"completed":x["done"]} for x in workload],"total_tasks":total,"completed_tasks":done,"completion_rate":round(done/total*100,1) if total else 0,"pending_approvals":Task.objects.filter(status="pending_approval",is_draft=False).count(),"active_tasks":Task.objects.filter(status="active").count()})
