from django.contrib import admin
from .models import CompanyPolicy

@admin.register(CompanyPolicy)
class CompanyPolicyAdmin(admin.ModelAdmin):
    list_display = ("title", "category", "is_published", "version", "updated_at")
    list_filter = ("category", "is_published")
    search_fields = ("title", "summary", "content")
    readonly_fields = ("version", "created_at", "updated_at")
