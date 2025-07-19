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

def root_redirect_view(request):
    """Redirect users based on their role"""
    if request.user.is_authenticated and request.user.username == '@dmin' and request.user.is_superuser:
        return redirect('/accounts/admin/dashboard/')
    else:
        # Regular users go to main app
        return redirect('/api/')  # or wherever your main app interface is
    
urlpatterns = [
    path('api/', include('main.urls')),
    path('accounts/', include('accounts.urls')),
    path("backend-admin-panel/", admin.site.urls),  # Very specific path
    
    # ADD this line - redirect root URL based on user type
    path('', root_redirect_view, name='home'),
]