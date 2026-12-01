from django.conf import settings
from django.db import models

class CompanyPolicy(models.Model):
    title = models.CharField(max_length=180)
    category = models.CharField(max_length=80, blank=True, default="General")
    summary = models.CharField(max_length=500, blank=True)
    content = models.TextField(blank=True, help_text="Policy body as sanitized rich-text HTML.")
    version = models.PositiveIntegerField(default=1)
    is_published = models.BooleanField(default=True)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="created_company_policies")
    updated_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="updated_company_policies")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["category", "title"]
        verbose_name_plural = "company policies"

    def __str__(self):
        return self.title
