
from django.contrib.auth.models import AbstractUser
from django.db import models
class Position(models.TextChoices):
    MEMBER="member","Team Member"
    LEADER="leader","Team Leader"
    HR="hr","HR"
    CEO="ceo","CEO"
class User(AbstractUser):
    position=models.CharField(max_length=20,choices=Position.choices,default=Position.MEMBER)
    phone=models.CharField(max_length=30,blank=True)
    profile_picture=models.ImageField(upload_to="profile-pictures/",blank=True,null=True)
    manager=models.ForeignKey("self",null=True,blank=True,on_delete=models.SET_NULL,related_name="reports")
    class Meta: ordering=["username"]
    @property
    def initials(self):
        return (self.first_name[:1]+self.last_name[:1]).upper() if (self.first_name or self.last_name) else self.username[:2].upper()
    @property
    def is_higher_up(self): return self.position in (Position.LEADER,Position.HR,Position.CEO)
    def __str__(self): return self.get_full_name() or self.username
