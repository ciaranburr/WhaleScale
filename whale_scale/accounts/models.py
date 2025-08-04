"""
WhaleScale Authentication Models
===============================

Purpose:
    Defines database models for the WhaleScale authentication system.
    Extends Django's User model with additional profile information.
    Automatically creates a superuser for admin access using environment variables.

Author:
    Ciaran Burr

License:
    MIT
"""

from django.db import models
from django.contrib.auth.models import User
from django.db.models.signals import post_save, post_migrate
from django.dispatch import receiver
import os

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

# Signal to create superuser from environment variables after migrations
@receiver(post_migrate)
def create_superuser_from_env(sender, **kwargs):
    """
    Automatically create the superuser from environment variables after migrations
    """
    if sender.name == 'accounts':  # Only run for the accounts app
        
        # SECURITY FIX: Get admin credentials from environment variables
        admin_username = os.environ.get('ADMIN_USERNAME')
        admin_password = os.environ.get('ADMIN_PASSWORD') 
        admin_email = os.environ.get('ADMIN_EMAIL')
        
        # Only create if all environment variables are set
        if not all([admin_username, admin_password, admin_email]):
            print("⚠️ Admin environment variables not set. Skipping superuser creation.")
            print("   Required: ADMIN_USERNAME, ADMIN_PASSWORD, ADMIN_EMAIL")
            return
        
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
            
            print(f"✅ Superuser created: {admin_username}")
        else:
            print(f"ℹ️ Superuser {admin_username} already exists")