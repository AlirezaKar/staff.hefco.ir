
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

class SocialLink(models.Model):
    class Platform(models.TextChoices):
        GITHUB = "github", "GitHub"
        LINKEDIN = "linkedin", "LinkedIn"
        WEBSITE = "website", "Website / Portfolio"
        TWITTER = "twitter", "Twitter / X"
        INSTAGRAM = "instagram", "Instagram"
        TELEGRAM = "telegram", "Telegram"
        OTHER = "other", "Other"

    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="social_links")
    platform = models.CharField(max_length=20, choices=Platform.choices, default=Platform.OTHER)
    label = models.CharField(max_length=80, blank=True, help_text="Display label (defaults to the platform name).")
    url = models.URLField(max_length=500)
    sort_order = models.PositiveSmallIntegerField(default=0)

    class Meta:
        ordering = ["sort_order", "id"]

    def __str__(self):
        return f"{self.user} · {self.get_platform_display()}"

class CompanyInfo(models.Model):
    name = models.CharField(max_length=120, default="Orbito")
    email = models.EmailField(blank=True)
    phone = models.CharField(max_length=40, blank=True)
    address = models.TextField(blank=True)
    website = models.URLField(blank=True)
    working_hours = models.CharField(max_length=120, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name_plural = "company info"

    def __str__(self):
        return self.name

    @classmethod
    def get(cls):
        obj, _ = cls.objects.get_or_create(pk=1)
        return obj
