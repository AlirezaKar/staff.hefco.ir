from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin
from .models import User, SocialLink, CompanyInfo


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
