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

urlpatterns = [
    path('api/', include('main.urls')),
    path('accounts/', include('accounts.urls')),  # Add this line
    path("backend-admin-panel/", admin.site.urls),  # Very specific path
]
