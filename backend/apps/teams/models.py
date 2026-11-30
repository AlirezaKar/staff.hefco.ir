
from django.db import models
from django.conf import settings
from django.utils import timezone
class Team(models.Model):
    name=models.CharField(max_length=120); description=models.TextField(blank=True)
    lead=models.ForeignKey(settings.AUTH_USER_MODEL,null=True,blank=True,on_delete=models.SET_NULL,related_name="led_teams")
    created_by=models.ForeignKey(settings.AUTH_USER_MODEL,null=True,on_delete=models.SET_NULL,related_name="created_teams")
    is_archived=models.BooleanField(default=False); created_at=models.DateTimeField(auto_now_add=True)
    class Meta: ordering=["name"]
    def __str__(self): return self.name
class Membership(models.Model):
    ROLE_CHOICES=[("member","Member"),("leader","Leader"),("hr","HR"),("ceo","CEO")]
    user=models.ForeignKey(settings.AUTH_USER_MODEL,on_delete=models.CASCADE,related_name="memberships")
    team=models.ForeignKey(Team,on_delete=models.CASCADE,related_name="memberships")
    role=models.CharField(max_length=20,choices=ROLE_CHOICES,default="member")
    joined_at=models.DateTimeField(auto_now_add=True); left_at=models.DateTimeField(null=True,blank=True); is_active=models.BooleanField(default=True)
    class Meta: unique_together=[("user","team")]; ordering=["joined_at"]
    @property
    def duration_days(self):
        end=self.left_at or timezone.now(); return max(0,(end-self.joined_at).days)
class PermissionGrant(models.Model):
    # codes: task.create, task.edit_own, task.edit_any, task.delete, task.view.description, task.view.assignees, task.view.deadline, task.view.attachments, task.view.report, team.manage, chat.admin, report.write
    user=models.ForeignKey(settings.AUTH_USER_MODEL,on_delete=models.CASCADE,related_name="permission_grants")
    team=models.ForeignKey(Team,null=True,blank=True,on_delete=models.CASCADE,related_name="permission_grants")  # null=global
    permission=models.CharField(max_length=80)
    class Meta: unique_together=[("user","team","permission")]
    def __str__(self): return f"{self.user}:{self.permission}@{self.team}"
def has_permission(user, code, team=None):
    if not user or not user.is_authenticated: return False
    if user.is_superuser or user.position=="ceo": return True
    qs=PermissionGrant.objects.filter(user=user,permission=code)
    if team is not None:
        if qs.filter(team=team).exists() or qs.filter(team__isnull=True).exists(): return True
    else:
        if qs.exists(): return True
    # position baselines
    if code=="team.manage" and user.position in ("hr","leader"): return True
    if code=="team.create" and user.position in ("hr","ceo"): return True
    if code=="task.delete" and user.position in ("leader","ceo"): return True
    if code=="task.create": return True  # all members can create (subject to approval)
    if code=="task.edit_own": return True
    if code=="task.edit_any" and user.position in ("leader","ceo"): return True
    if code=="chat.admin" and team and Membership.objects.filter(user=user,team=team,role="leader",is_active=True).exists(): return True
    if code=="report.write" and user.position in ("leader","ceo"): return True
    if code.startswith("task.view.") and user.position in ("leader","ceo"): return True
    return False
