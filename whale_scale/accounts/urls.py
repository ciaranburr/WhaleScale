"""
WhaleScale URL Configuration - Authentication Routes
===================================================

Purpose:
    Defines URL patterns for authentication endpoints in the WhaleScale
    application, including login, signup, logout, and session validation.

Author: 
    Ciaran Burr

License:
    MIT
"""

from django.urls import path
from . import views

app_name = 'accounts'

urlpatterns = [
    path('api/login/', views.login_api, name='login_api'),
    path('api/signup/', views.signup_api, name='signup_api'),
    path('api/logout/', views.logout_api, name='logout_api'),
    path('api/user/', views.user_api, name='user_api'),  # FIXED: This is what TopBar.js calls
    path('api/check/', views.check_auth, name='check_auth'),  # Alternative auth check endpoint
    path('api/csrf/', views.get_csrf_token, name='csrf_token'),
    
    # Custom admin routes
    path('admin/dashboard/', views.custom_admin_dashboard, name='custom_admin_dashboard'),
    path('admin/delete-user/', views.delete_user_admin, name='delete_user_admin'),
    
    # Whale data management routes
    path('admin/user-whales/', views.get_user_whale_data, name='get_user_whale_data'),
    path('admin/delete-whale/', views.delete_whale_data, name='delete_whale_data'),
    path('admin/whale-details/', views.get_whale_details, name='get_whale_details'),
    path('admin/delete-measurement/', views.delete_measurement_admin, name='delete_measurement_admin'),
]