from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin
from .models import AuditLog, PasswordResetRequest, User, SocialLink, CompanyInfo


class SocialLinkInline(admin.TabularInline):
    model = SocialLink
    extra = 1
    fields = ("platform", "label", "url", "sort_order")


@admin.register(User)
class UserAdmin(BaseUserAdmin):
    inlines = [SocialLinkInline]
    fieldsets = BaseUserAdmin.fieldsets + (("Work profile", {"fields": ("position", "phone", "profile_picture", "manager")}),)
    add_fieldsets = BaseUserAdmin.add_fieldsets + (("Work profile", {"fields": ("position", "phone", "profile_picture", "manager")}),)
    list_display = ("username", "email", "position", "is_staff", "is_superuser")
    list_filter = ("position", "is_staff", "is_superuser")
    search_fields = ("username", "email", "first_name", "last_name")


@admin.register(CompanyInfo)
class CompanyInfoAdmin(admin.ModelAdmin):
    list_display = ("name", "email", "phone", "website", "updated_at")
    readonly_fields = ("updated_at",)

    def has_add_permission(self, request):
        return not CompanyInfo.objects.exists()


@admin.register(PasswordResetRequest)
class PasswordResetRequestAdmin(admin.ModelAdmin):
    list_display = ("target_username", "status", "created_at", "resolved_at", "resolved_by")
    list_filter = ("status", "created_at")
    search_fields = ("target_username", "target_full_name", "target_email")
    readonly_fields = tuple(field.name for field in PasswordResetRequest._meta.fields)

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False


@admin.register(AuditLog)
class AuditLogAdmin(admin.ModelAdmin):
    list_display = ("action", "target_username", "reset_number", "actor_username", "created_at")
    list_filter = ("action", "created_at")
    search_fields = ("target_username", "target_full_name", "target_email", "actor_username", "actor_full_name")
    readonly_fields = tuple(field.name for field in AuditLog._meta.fields)

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False
