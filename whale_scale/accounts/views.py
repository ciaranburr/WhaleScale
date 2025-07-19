"""
WhaleScale Authentication Module
===============================

Purpose: 
    Handles user authentication, registration, and session management
    for the WhaleScale application with extended profile fields.

Author: 
    Ciaran Burr

License: 
    MIT
"""

from django.contrib.auth import login, logout, authenticate
from django.contrib.auth.models import User
from django.http import JsonResponse
from django.views.decorators.http import require_http_methods
from django.views.decorators.csrf import ensure_csrf_cookie, csrf_protect
from django.db import transaction
from .models import UserProfile
import json
import logging

# ADD THESE NEW IMPORTS
from django.shortcuts import render, redirect
from django.contrib.auth.decorators import login_required, user_passes_test

# Set up logging
logger = logging.getLogger(__name__)

@require_http_methods(["POST"])
@csrf_protect
def login_api(request):
    try:
        # Debug: Log the incoming request
        logger.debug(f"Login request body: {request.body}")
        
        # Try to parse JSON data
        try:
            data = json.loads(request.body)
        except json.JSONDecodeError as e:
            logger.error(f"JSON decode error: {e}")
            return JsonResponse({'error': 'Invalid JSON in request body'}, status=400)
        
        # Extract credentials
        username = data.get('username')
        password = data.get('password')
        
        if not username or not password:
            logger.warning("Missing username or password")
            return JsonResponse({'error': 'Username and password are required'}, status=400)
        
        # Authenticate user
        user = authenticate(request, username=username, password=password)
        
        if user is not None:
            login(request, user)
            logger.info(f"User {username} logged in successfully")
            
            # Determine redirect based on user type
            if user.username == '@dmin' and user.is_superuser:
                redirect_url = '/accounts/admin/dashboard/'
            else:
                redirect_url = '/'  # Regular users go to main app
            
            return JsonResponse({
                'id': user.id,
                'username': user.username,
                'redirect_url': redirect_url
            })
        else:
            logger.warning(f"Failed login attempt for username: {username}")
            return JsonResponse({'error': 'Invalid credentials'}, status=401)
    except Exception as e:
        logger.exception(f"Login error: {str(e)}")
        return JsonResponse({'error': 'Server error', 'details': str(e)}, status=500)

@require_http_methods(["POST"])
@csrf_protect
def signup_api(request):
    try:
        # Debug: Log the incoming request
        logger.debug(f"Signup request body: {request.body}")
        
        # Try to parse JSON data
        try:
            data = json.loads(request.body)
        except json.JSONDecodeError as e:
            logger.error(f"JSON decode error: {e}")
            return JsonResponse({'error': 'Invalid JSON in request body'}, status=400)
        
        # Extract all required fields
        username = data.get('username')
        password = data.get('password')
        location = data.get('location')
        usage_reason = data.get('usage_reason')
        
        # Validate required fields
        if not username or not password:
            logger.warning("Missing username or password")
            return JsonResponse({'error': 'Username and password are required'}, status=400)
        
        if not location:
            logger.warning("Missing location")
            return JsonResponse({'error': 'Location is required'}, status=400)
        
        if not usage_reason:
            logger.warning("Missing usage reason")
            return JsonResponse({'error': 'Usage reason is required'}, status=400)
        
        # Check if username already exists
        if User.objects.filter(username=username).exists():
            logger.warning(f"Username {username} already exists")
            return JsonResponse({'error': 'Username already exists'}, status=400)
        
        # Create user and profile in a transaction
        with transaction.atomic():
            # Create user
            user = User.objects.create_user(username=username, password=password)
            
            # Update the automatically created profile with additional information
            user.profile.location = location
            user.profile.usage_reason = usage_reason
            user.profile.save()
            
            # Log the user in
            login(request, user)
        
        logger.info(f"User {username} created successfully with profile")
        return JsonResponse({
            'id': user.id,
            'username': user.username,
            'redirect_url': '/'  # Regular users go to main app
        })
    except Exception as e:
        logger.exception(f"Signup error: {str(e)}")
        return JsonResponse({'error': 'Server error', 'details': str(e)}, status=500)

@require_http_methods(["POST"])
@csrf_protect
def logout_api(request):
    try:
        # Debug: Log the logout request
        logger.debug("Logout request received")
        
        # Check if user is admin before logout
        is_admin_user = (request.user.is_authenticated and 
                        request.user.username == '@dmin' and 
                        request.user.is_superuser)
        
        logout(request)
        # Clear the entire session
        request.session.flush()
        
        # Create response with redirect URL
        response = JsonResponse({
            'message': 'Logged out successfully',
            'redirect_url': '/'
        })
        
        # Delete the session cookie
        response.delete_cookie('sessionid', path='/')
        # Set the response headers to prevent caching
        response['Cache-Control'] = 'no-cache, no-store, must-revalidate'
        response['Pragma'] = 'no-cache'
        response['Expires'] = '0'
        
        logger.info("User logged out successfully")
        return response
    except Exception as e:
        logger.exception(f"Logout error: {str(e)}")
        return JsonResponse({'error': 'Server error', 'details': str(e)}, status=500)

@require_http_methods(["GET"])
@ensure_csrf_cookie
def check_auth(request):
    try:
        # Debug: Log the auth check request
        logger.debug("Auth check request received")
        
        if request.user.is_authenticated:
            logger.info(f"Auth check: User {request.user.username} is authenticated")
            return JsonResponse({
                'id': request.user.id,
                'username': request.user.username,
            })
        else:
            logger.debug("Auth check: No authenticated user")
            return JsonResponse({'error': 'Not authenticated'}, status=401)
    except Exception as e:
        logger.exception(f"Auth check error: {str(e)}")
        return JsonResponse({'error': 'Server error', 'details': str(e)}, status=500)
    
@require_http_methods(["GET"])
@ensure_csrf_cookie
def get_csrf_token(request):
    """
    Simple view that returns a 200 OK response and sets the CSRF cookie.
    This endpoint should be called before any POST request that requires CSRF protection.
    """
    return JsonResponse({"detail": "CSRF cookie set"})

# ===========================
# NEW CUSTOM ADMIN FUNCTIONS
# ===========================

def is_admin(user):
    """Check if user is the specific admin user"""
    return user.is_authenticated and user.username == '@dmin' and user.is_superuser

@user_passes_test(is_admin, login_url='/')
def custom_admin_dashboard(request):
    """Custom admin dashboard that looks modern"""
    # Import here to avoid circular imports
    from main.models import UploadedImage, Measurement
    
    # Get all users with their profiles
    users = User.objects.all().select_related('profile')
    
    # Get whale data for each user
    user_whale_data = {}
    for user in users:
        if user.is_authenticated:
            # Get images for this user
            user_images = UploadedImage.objects.filter(user=user)
        else:
            # For anonymous users, we'd need session tracking
            user_images = UploadedImage.objects.none()
        
        # Get unique whale names and IDs
        whale_entries = []
        seen_whales = set()
        
        for image in user_images:
            if image.whale_name and image.whale_id:
                whale_key = (image.whale_name, image.whale_id)
                if whale_key not in seen_whales:
                    seen_whales.add(whale_key)
                    
                    # Get measurement count for this whale
                    measurement_count = Measurement.objects.filter(image=image).count()
                    
                    whale_entries.append({
                        'whale_name': image.whale_name,
                        'whale_id': image.whale_id,
                        'image_count': user_images.filter(whale_name=image.whale_name).count(),
                        'measurement_count': measurement_count,
                        'last_updated': image.upload_date
                    })
        
        user_whale_data[user.id] = sorted(whale_entries, key=lambda x: x['last_updated'], reverse=True)
    
    # Get some stats
    total_users = users.count()
    regular_users = users.filter(is_superuser=False).count()
    users_with_location = users.filter(profile__location__isnull=False).exclude(profile__location='').count()
    
    # Get total whale statistics
    total_images = UploadedImage.objects.count()
    total_measurements = Measurement.objects.count()
    unique_whales = UploadedImage.objects.filter(whale_name__isnull=False).exclude(whale_name='').values('whale_name').distinct().count()
    
    context = {
        'users': users,
        'user_whale_data': user_whale_data,
        'stats': {
            'total_users': total_users,
            'regular_users': regular_users,
            'admin_users': total_users - regular_users,
            'users_with_location': users_with_location,
            'total_images': total_images,
            'total_measurements': total_measurements,
            'unique_whales': unique_whales,
        }
    }
    
    return render(request, 'admin/custom_dashboard.html', context)

@user_passes_test(is_admin, login_url='/')
@require_http_methods(["POST"])
def delete_user_admin(request):
    """Delete a user via AJAX"""
    try:
        data = json.loads(request.body)
        user_id = data.get('user_id')
        
        if not user_id:
            return JsonResponse({'error': 'User ID required'}, status=400)
        
        user = User.objects.get(id=user_id)
        
        # Don't allow deleting the admin user
        if user.username == '@dmin':
            return JsonResponse({'error': 'Cannot delete admin user'}, status=400)
        
        username = user.username
        user.delete()
        
        return JsonResponse({
            'success': True,
            'message': f'User {username} deleted successfully'
        })
        
    except User.DoesNotExist:
        return JsonResponse({'error': 'User not found'}, status=404)
    except Exception as e:
        return JsonResponse({'error': str(e)}, status=500)
    
@user_passes_test(is_admin, login_url='/')
@require_http_methods(["GET"])
def get_user_whale_data(request):
    """Get whale data for a specific user"""
    try:
        user_id = request.GET.get('user_id')
        
        if not user_id:
            return JsonResponse({'error': 'User ID required'}, status=400)
        
        user = User.objects.get(id=user_id)
        
        # Import here to avoid circular imports
        from main.models import UploadedImage, Measurement
        
        # Get all images for this user
        user_images = UploadedImage.objects.filter(user=user)
        
        # Group by whale
        whale_data = {}
        for image in user_images:
            if image.whale_name and image.whale_id:
                whale_key = image.whale_id
                if whale_key not in whale_data:
                    whale_data[whale_key] = {
                        'whale_id': image.whale_id,
                        'whale_name': image.whale_name,
                        'images': [],
                        'total_measurements': 0,
                        'total_storage_bytes': 0,
                        'last_updated': image.upload_date
                    }
                
                # Add image info
                image_size = 0
                try:
                    if image.image_width and image.image_height:
                        # Estimate: width * height * 3 bytes per pixel
                        image_size = image.image_width * image.image_height * 3
                except:
                    image_size = 1000000  # 1MB fallback
                
                whale_data[whale_key]['images'].append(image)
                whale_data[whale_key]['total_storage_bytes'] += image_size
                
                # Count measurements for this image
                measurements = Measurement.objects.filter(image=image)
                whale_data[whale_key]['total_measurements'] += measurements.count()
                
                # Update last updated date
                if image.upload_date > whale_data[whale_key]['last_updated']:
                    whale_data[whale_key]['last_updated'] = image.upload_date
        
        # Convert to list format
        whales = []
        for whale_id, data in whale_data.items():
            whales.append({
                'whale_id': data['whale_id'],
                'whale_name': data['whale_name'],
                'image_count': len(data['images']),
                'measurement_count': data['total_measurements'],
                'storage_mb': round(data['total_storage_bytes'] / (1024 * 1024), 2),
                'last_updated': data['last_updated'].strftime('%b %d, %Y')
            })
        
        return JsonResponse({
            'success': True,
            'whales': whales
        })
        
    except User.DoesNotExist:
        return JsonResponse({'error': 'User not found'}, status=404)
    except Exception as e:
        logger.error(f"Error getting whale data: {str(e)}")
        return JsonResponse({'error': str(e)}, status=500)

@user_passes_test(is_admin, login_url='/')
@require_http_methods(["POST"])
def delete_whale_data(request):
    """Delete all data for a specific whale"""
    try:
        data = json.loads(request.body)
        user_id = data.get('user_id')
        whale_id = data.get('whale_id')
        
        if not user_id or not whale_id:
            return JsonResponse({'error': 'User ID and Whale ID required'}, status=400)
        
        user = User.objects.get(id=user_id)
        
        # Import here to avoid circular imports
        from main.models import UploadedImage, Measurement
        
        # Get all images for this whale
        whale_images = UploadedImage.objects.filter(
            user=user,
            whale_id=whale_id
        )
        
        deleted_images = whale_images.count()
        deleted_measurements = 0
        
        # Delete all measurements for these images
        for image in whale_images:
            measurement_count = Measurement.objects.filter(image=image).count()
            deleted_measurements += measurement_count
            Measurement.objects.filter(image=image).delete()
        
        # Delete the images
        whale_images.delete()
        
        return JsonResponse({
            'success': True,
            'message': f'Deleted whale "{whale_id}": {deleted_images} images and {deleted_measurements} measurements'
        })
        
    except User.DoesNotExist:
        return JsonResponse({'error': 'User not found'}, status=404)
    except Exception as e:
        logger.error(f"Error deleting whale data: {str(e)}")
        return JsonResponse({'error': str(e)}, status=500)