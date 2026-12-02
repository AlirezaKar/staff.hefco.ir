
import uuid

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


class PasswordResetChallenge(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(User, null=True, blank=True, on_delete=models.SET_NULL, related_name="password_reset_challenges")
    email = models.EmailField()
    request_ip = models.GenericIPAddressField(null=True, blank=True)
    code_hash = models.CharField(max_length=256)
    identity_token_hash = models.CharField(max_length=256, blank=True)
    reset_token_hash = models.CharField(max_length=256, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    expires_at = models.DateTimeField()
    code_attempts = models.PositiveSmallIntegerField(default=0)
    code_verified_at = models.DateTimeField(null=True, blank=True)
    profile_attempts = models.PositiveSmallIntegerField(default=0)
    reset_attempts = models.PositiveSmallIntegerField(default=0)
    profile_verified_at = models.DateTimeField(null=True, blank=True)
    consumed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["email", "created_at"]),
            models.Index(fields=["request_ip", "created_at"]),
        ]


class PasskeyCredential(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="passkeys")
    credential_id = models.CharField(max_length=1024, unique=True)
    public_key = models.BinaryField()
    sign_count = models.PositiveBigIntegerField(default=0)
    name = models.CharField(max_length=80, default="Passkey")
    transports = models.JSONField(default=list, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    last_used_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["created_at", "id"]

    def __str__(self):
        return f"{self.user} · {self.name}"


class PasskeyChallenge(models.Model):
    class Purpose(models.TextChoices):
        LOGIN = "login", "Login"
        REGISTRATION = "registration", "Registration"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(User, null=True, blank=True, on_delete=models.CASCADE, related_name="passkey_challenges")
    purpose = models.CharField(max_length=16, choices=Purpose.choices)
    challenge = models.CharField(max_length=128)
    created_at = models.DateTimeField(auto_now_add=True)
    expires_at = models.DateTimeField()
    consumed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        indexes = [models.Index(fields=["purpose", "expires_at"])]
