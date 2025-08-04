"""
WhaleScale Main URL Configuration
================================

Purpose:
    Defines the URL patterns for the entire WhaleScale application,
    connecting URL paths to their respective views and including
    URL configurations from individual apps.

Authors:
    Jason Fitzpatrick, Ciaran Burr

License:
    MIT
"""

from django.contrib import admin
from django.urls import path, include
from django.shortcuts import redirect
from django.contrib.auth.decorators import login_required

@login_required
def root_redirect_view(request):
    """Redirect users based on their role"""
    # SECURITY FIX: Don't check username in plain text
    if request.user.is_superuser:
        return redirect('/accounts/admin/dashboard/')
    else:
        # Regular users go to main app
        return redirect('/api/')  # or wherever your main app interface is

urlpatterns = [
    path('api/', include('main.urls')),
    path('accounts/', include('accounts.urls')),
    # SECURITY FIX: More obscure admin path
    path("secure-admin-panel-x7k9m2/", admin.site.urls),
    
    # ADD this line - redirect root URL based on user type
    path('', root_redirect_view, name='home'),
]

# SECURITY FIX: Custom admin site configuration
admin.site.site_header = "WhaleScale Administration"
admin.site.site_title = "WhaleScale Admin"
admin.site.index_title = "Welcome to WhaleScale Administration"