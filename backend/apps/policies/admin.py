from django import forms
from django.contrib import admin
from django.db import models
from .models import CompanyPolicy
from .serializers import sanitize_html


class TinyMCETextarea(forms.Textarea):
    """Textarea widget that the TinyMCE init script upgrades into a full editor."""

    def __init__(self, attrs=None):
        attrs = dict(attrs or {})
        attrs["class"] = (attrs.get("class", "") + " tinymce-editor").strip()
        attrs.setdefault("rows", 18)
        super().__init__(attrs=attrs)


@admin.register(CompanyPolicy)
class CompanyPolicyAdmin(admin.ModelAdmin):
    list_display = ("title", "category", "is_published", "version", "updated_at")
    list_filter = ("category", "is_published")
    search_fields = ("title", "summary", "content")
    readonly_fields = ("version", "created_by", "updated_by", "created_at", "updated_at")
    formfield_overrides = {models.TextField: {"widget": TinyMCETextarea}}

    def save_model(self, request, obj, form, change):
        obj.content = sanitize_html(obj.content)
        if change:
            obj.version += 1
        else:
            obj.created_by = request.user
        obj.updated_by = request.user
        super().save_model(request, obj, form, change)

    class Media:
        js = (
            "https://cdn.jsdelivr.net/npm/tinymce@7.6.1/tinymce.min.js",
            "policies/js/tinymce-init.js",
        )
