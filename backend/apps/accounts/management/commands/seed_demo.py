
from django.core.management.base import BaseCommand
from django.contrib.auth import get_user_model
from apps.teams.models import Team, Membership
from apps.tasks.models import Task, TaskStatus
from apps.chat.models import ChatRoom
from apps.meetings.models import Meeting
from django.utils import timezone
import datetime
class Command(BaseCommand):
    help="Seed demo data (CEO/HR/leaders/members, teams, tasks, chats, meetings)"
    def handle(self,*a,**k):
        User=get_user_model()
        def mk(u,fn,ln,pos):
            user,_=User.objects.get_or_create(username=u,defaults={"first_name":fn,"last_name":ln,"position":pos,"email":f"{u}@example.com"})
            user.set_password("demo1234"); user.first_name=fn; user.last_name=ln; user.position=pos; user.save(); return user
        ceo=mk("aria","Aria","Rahimi","ceo"); hr=mk("samira","Samira","Mehr","hr"); lina=mk("lina","Lina","Nouri","leader"); omid=mk("omid","Omid","Rahbar","leader"); diego=mk("diego","Diego","Mendez","member"); sara=mk("sara","Sara","Karimi","member")
        for u in [ceo,hr,lina,omid,diego,sara]:
            from apps.notifications.models import NotificationPreference; NotificationPreference.objects.get_or_create(user=u)
        teams=[]
        for name,lead in [("People Operations",hr),("Product",lina),("Engineering",omid)]:
            t,_=Team.objects.get_or_create(name=name,defaults={"lead":lead,"created_by":ceo,"description":f"{name} team"})
            teams.append(t)
            for u,role in [(lead,"leader"),(diego,"member"),(sara,"member"),(ceo,"ceo")]:
                Membership.objects.get_or_create(user=u,team=t,defaults={"role":role})
            ChatRoom.objects.get_or_create(team=t,kind="group",defaults={"name":f"{name} group"})
            ChatRoom.objects.get_or_create(team=t,kind="channel",defaults={"name":f"{name} announcements"})
        t=teams[0]
        Task.objects.get_or_create(title="Q4 workforce planning",team=t,creator=ceo,defaults={"status":TaskStatus.ACTIVE,"description":"Plan hiring for Q4"})
        Task.objects.get_or_create(title="Approve contractor onboarding",team=t,creator=diego,defaults={"status":TaskStatus.PENDING_APPROVAL,"description":"Onboarding docs"})
        Task.objects.get_or_create(title="Leadership offsite brief",team=t,creator=hr,defaults={"status":TaskStatus.ACTIVE})
        Meeting.objects.get_or_create(title="Weekly leadership sync",organizer=ceo,defaults={"scheduled_at":timezone.now()+datetime.timedelta(hours=2),"team":t})
        self.stdout.write("Demo data seeded. Login: aria / demo1234 (CEO), samira/demo1234 (HR), lina/demo1234 (Leader), diego/demo1234 (Member)")
