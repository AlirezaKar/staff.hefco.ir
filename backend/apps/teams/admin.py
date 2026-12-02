from django.contrib import admin
from .models import Team, Membership, PermissionGrant
admin.site.register([Team,Membership,PermissionGrant])
