
import jwt, datetime
from django.conf import settings
def create_jitsi_token(user, room, is_moderator=False):
    if not settings.JITSI_SECRET:
        return "demo-token-"+room  # dev fallback when Jitsi JWT not configured
    now=datetime.datetime.utcnow()
    payload={"aud":"hr-platform","iss":settings.JITSI_APP_ID,"sub":settings.JITSI_DOMAIN,"room":room,"exp":now+datetime.timedelta(hours=2),"iat":now,"context":{"user":{"id":str(user.id),"name":user.get_full_name() or user.username,"avatar":"","email":user.email},"features":{"screen-share":True,"chat":True,"recording":is_moderator}}}
    return jwt.encode(payload, settings.JITSI_SECRET, algorithm="HS256")
def jitsi_url(room): return f"{settings.JITSI_PUBLIC_URL}/{room}"
