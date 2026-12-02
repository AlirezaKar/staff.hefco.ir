
from rest_framework import serializers
from .models import User, SocialLink, CompanyInfo

class SocialLinkSerializer(serializers.ModelSerializer):
    class Meta:
        model = SocialLink
        fields = ["id", "platform", "label", "url", "sort_order"]
        read_only_fields = ["id"]

class UserSerializer(serializers.ModelSerializer):
    initials = serializers.ReadOnlyField()
    full_name = serializers.SerializerMethodField()
    social_links = SocialLinkSerializer(many=True, read_only=True)

    def get_full_name(self, obj):
        return obj.get_full_name() or obj.username

    class Meta:
        model = User
        fields = ["id", "username", "email", "first_name", "last_name", "full_name", "initials", "position", "phone", "profile_picture", "manager", "is_staff", "is_superuser", "date_joined", "social_links"]
        read_only_fields = ["id", "date_joined"]

class CompanyInfoSerializer(serializers.ModelSerializer):
    class Meta:
        model = CompanyInfo
        fields = ["id", "name", "email", "phone", "address", "website", "working_hours", "updated_at"]
        read_only_fields = ["id", "updated_at"]

class LoginSerializer(serializers.Serializer):
    username = serializers.CharField()
    password = serializers.CharField(write_only=True)
