from django.db import models
from django.conf import settings
class LeaveRequest(models.Model):
 # Phase 2 per D11 - kept out of v1 API
 user=models.ForeignKey(settings.AUTH_USER_MODEL,on_delete=models.CASCADE)
 start_date=models.DateField(); end_date=models.DateField(); reason=models.TextField(blank=True); status=models.CharField(max_length=20,default='pending')
