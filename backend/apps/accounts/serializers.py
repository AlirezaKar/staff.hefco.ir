
from rest_framework import serializers
from .models import User
class UserSerializer(serializers.ModelSerializer):
    initials=serializers.ReadOnlyField(); full_name=serializers.SerializerMethodField()
    def get_full_name(self,obj): return obj.get_full_name() or obj.username
    class Meta: model=User; fields=["id","username","email","first_name","last_name","full_name","initials","position","phone","profile_picture","manager","is_staff","is_superuser","date_joined"]; read_only_fields=["id","date_joined"]
class LoginSerializer(serializers.Serializer):
    username=serializers.CharField(); password=serializers.CharField(write_only=True)
