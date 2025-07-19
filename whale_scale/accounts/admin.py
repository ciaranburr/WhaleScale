"""
WhaleScale Authentication Admin Interface
=======================================

Purpose:
    Admin panel configuration for the WhaleScale authentication system.
    Provides user management with extended profile fields.

Author:
    Ciaran Burr

License:
    MIT
"""

from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin
from django.contrib.auth.models import User
from .models import UserProfile

class UserProfileInline(admin.StackedInline):
    """
    Inline admin for UserProfile to show profile data within User admin
    """
    model = UserProfile
    can_delete = False
    verbose_name_plural = 'Profile Information'
    fields = ('location', 'usage_reason', 'created_at')
    readonly_fields = ('created_at',)

class UserAdmin(BaseUserAdmin):
    """
    Enhanced User admin with profile information
    """
    inlines = (UserProfileInline,)
    
    # Add profile fields to the list display
    list_display = ('username', 'email', 'get_location', 'get_usage_reason_preview', 
                   'get_member_since', 'is_staff', 'is_active')
    list_filter = ('is_staff', 'is_superuser', 'is_active', 'date_joined')
    search_fields = ('username', 'email', 'profile__location', 'profile__usage_reason')
    
    def get_location(self, obj):
        """Get user's location from profile"""
        if hasattr(obj, 'profile') and obj.profile.location:
            return obj.profile.location
        return '-'
    get_location.short_description = 'Location'
    
    def get_usage_reason_preview(self, obj):
        """Get truncated preview of usage reason"""
        if hasattr(obj, 'profile') and obj.profile.usage_reason:
            reason = obj.profile.usage_reason
            return reason[:50] + '...' if len(reason) > 50 else reason
        return '-'
    get_usage_reason_preview.short_description = 'Usage Reason'
    
    def get_member_since(self, obj):
        """Get user's join date"""
        if hasattr(obj, 'profile'):
            return obj.profile.created_at.strftime('%Y-%m-%d')
        return obj.date_joined.strftime('%Y-%m-%d')
    get_member_since.short_description = 'Member Since'

@admin.register(UserProfile)
class UserProfileAdmin(admin.ModelAdmin):
    """
    Standalone UserProfile admin for detailed profile management
    """
    list_display = ('user', 'location', 'get_usage_reason_preview', 'created_at')
    list_filter = ('created_at',)
    search_fields = ('user__username', 'user__email', 'location', 'usage_reason')
    readonly_fields = ('created_at',)
    
    def get_usage_reason_preview(self, obj):
        """Get truncated preview of usage reason"""
        if obj.usage_reason:
            return obj.usage_reason[:100] + '...' if len(obj.usage_reason) > 100 else obj.usage_reason
        return '-'
    get_usage_reason_preview.short_description = 'Usage Reason Preview'

# Re-register UserAdmin
admin.site.unregister(User)
admin.site.register(User, UserAdmin)

# Customize admin site headers
admin.site.site_header = 'WhaleScale Administration'
admin.site.site_title = 'WhaleScale Admin'
admin.site.index_title = 'User Management'