from django.contrib import admin
from .models import Task, TaskEvent, TaskReport
admin.site.register([Task,TaskEvent,TaskReport])
