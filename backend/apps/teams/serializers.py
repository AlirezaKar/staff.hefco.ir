
from rest_framework import serializers
from .models import Team, Membership, PermissionGrant
class MembershipSerializer(serializers.ModelSerializer):
    full_name=serializers.SerializerMethodField(); duration_days=serializers.ReadOnlyField()
    def get_full_name(self,obj): return obj.user.get_full_name() or obj.user.username
    class Meta: model=Membership; fields=["id","user","team","role","joined_at","left_at","is_active","full_name","duration_days"]
class TeamSerializer(serializers.ModelSerializer):
    member_count=serializers.SerializerMethodField(); memberships=MembershipSerializer(many=True,read_only=True)
    def get_member_count(self,obj): return obj.memberships.filter(is_active=True).count()
    class Meta: model=Team; fields=["id","name","description","lead","created_by","is_archived","created_at","member_count","memberships"]
class PermissionGrantSerializer(serializers.ModelSerializer):
    class Meta: model=PermissionGrant; fields=["id","user","team","permission"]
