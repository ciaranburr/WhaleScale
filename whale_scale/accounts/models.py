"""
WhaleScale Authentication Models
===============================

Purpose:
    Defines database models for the WhaleScale authentication system.
    Extends Django's User model with additional profile information.
    Automatically creates a hardcoded superuser for admin access.

Author:
    Ciaran Burr

License:
    MIT
"""

from django.db import models
from django.contrib.auth.models import User
from django.db.models.signals import post_save, post_migrate
from django.dispatch import receiver

class UserProfile(models.Model):
    """
    Extended user profile with additional signup information
    """
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='profile')
    location = models.CharField(
        max_length=200, 
        help_text="Where are you from? (City, Country or Region)",
        default=""
    )
    usage_reason = models.TextField(
        max_length=1000,
        help_text="Brief explanation of why you're using WhaleScale",
        default=""
    )
    created_at = models.DateTimeField(auto_now_add=True)
    
    def __str__(self):
        return f"{self.user.username}'s Profile"

# Signal to automatically create UserProfile when User is created
@receiver(post_save, sender=User)
def create_user_profile(sender, instance, created, **kwargs):
    if created:
        UserProfile.objects.create(user=instance)

# Signal to create hardcoded superuser after migrations
@receiver(post_migrate)
def create_hardcoded_superuser(sender, **kwargs):
    """
    Automatically create the hardcoded superuser after migrations
    """
    if sender.name == 'accounts':  # Only run for the accounts app 
        admin_username = "@dmin"
        admin_password = "Wh@!eSc@leR0cks!"
        admin_email = "admin@whalescale.local"
        
        # Check if the superuser already exists
        if not User.objects.filter(username=admin_username).exists():
            # Create the superuser
            admin_user = User.objects.create_superuser(
                username=admin_username,
                email=admin_email,
                password=admin_password
            )
            
            # Update the profile that was automatically created
            admin_user.profile.location = "WhaleScale HQ"
            admin_user.profile.usage_reason = "System administrator for WhaleScale platform"
            admin_user.profile.save()
            
            print(f"✅ Hardcoded superuser created: {admin_username}")
        else:
            print(f"ℹ️ Superuser {admin_username} already exists")