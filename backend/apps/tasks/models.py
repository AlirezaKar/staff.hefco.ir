
from django.db import models
from django.conf import settings
from django.utils import timezone
class TaskStatus(models.TextChoices):
    PENDING_APPROVAL="pending_approval","Pending approval"
    ACTIVE="active","Active"
    ON_HOLD="on_hold","On hold"
    CANCELED="canceled","Canceled"
    COMPLETED="completed","Completed"
class Task(models.Model):
    title=models.CharField(max_length=200); description=models.TextField(blank=True)
    team=models.ForeignKey("teams.Team",on_delete=models.CASCADE,related_name="tasks")
    creator=models.ForeignKey(settings.AUTH_USER_MODEL,on_delete=models.CASCADE,related_name="created_tasks")
    assignees=models.ManyToManyField(settings.AUTH_USER_MODEL,blank=True,related_name="assigned_tasks")
    status=models.CharField(max_length=20,choices=TaskStatus.choices,default=TaskStatus.PENDING_APPROVAL)
    is_draft=models.BooleanField(default=False)  # D1+D2: draft is lifecycle flag, not 6th status
    opened_at=models.DateTimeField(auto_now_add=True); deadline=models.DateTimeField(null=True,blank=True)
    attachments=models.FileField(upload_to="task_attachments/",blank=True,null=True)
    report_text=models.TextField(blank=True)  # rich text (HTML)
    version=models.PositiveIntegerField(default=1)
    rejection_reason=models.TextField(blank=True); approved_by=models.ForeignKey(settings.AUTH_USER_MODEL,null=True,blank=True,on_delete=models.SET_NULL,related_name="approved_tasks")
    updated_at=models.DateTimeField(auto_now=True)
    class Meta: ordering=["-updated_at"]
    def __str__(self): return self.title
    @property
    def working_days(self): return max(0,(timezone.now()-self.opened_at).days)
class TaskEvent(models.Model):
    task=models.ForeignKey(Task,on_delete=models.CASCADE,related_name="events")
    version=models.PositiveIntegerField(); actor=models.ForeignKey(settings.AUTH_USER_MODEL,on_delete=models.CASCADE,related_name="task_events")
    change_type=models.CharField(max_length=50); changes=models.JSONField(default=dict,blank=True); created_at=models.DateTimeField(auto_now_add=True)
    class Meta: ordering=["created_at"]
    def save(self,*a,**k): 
        if self.pk: raise ValueError("TaskEvent is immutable")
        super().save(*a,**k)
    def delete(self,*a,**k): raise ValueError("TaskEvent is immutable")
class TaskReport(models.Model):
    task=models.OneToOneField(Task,on_delete=models.CASCADE,related_name="report")
    author=models.ForeignKey(settings.AUTH_USER_MODEL,on_delete=models.CASCADE,related_name="task_reports")
    content=models.TextField(blank=True); attachment=models.FileField(upload_to="report_attachments/",blank=True,null=True)
    created_at=models.DateTimeField(auto_now_add=True); updated_at=models.DateTimeField(auto_now=True)
