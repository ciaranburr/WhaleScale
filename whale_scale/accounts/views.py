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
import os

# ADD THESE NEW IMPORTS
from django.shortcuts import render, redirect
from django.contrib.auth.decorators import login_required, user_passes_test
from django.core.validators import validate_email
from django.core.exceptions import ValidationError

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
            
            # SECURITY FIX: Don't check hardcoded username
            if user.is_superuser:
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
        email = data.get('email')
        location = data.get('location')
        usage_reason = data.get('usage_reason')
        
        # Validate required fields
        if not username or not password:
            logger.warning("Missing username or password")
            return JsonResponse({'error': 'Username and password are required'}, status=400)
        
        # ADDED EMAIL VALIDATION
        if not email:
            logger.warning("Missing email")
            return JsonResponse({'error': 'Email is required'}, status=400)
        
        # Validate email format
        try:
            validate_email(email)
        except ValidationError:
            return JsonResponse({'error': 'Invalid email format'}, status=400)
        
        if not location:
            logger.warning("Missing location")
            return JsonResponse({'error': 'Location is required'}, status=400)
        
        if not usage_reason:
            logger.warning("Missing usage reason")
            return JsonResponse({'error': 'Usage reason is required'}, status=400)
        
        # SECURITY FIX: Get admin username from environment
        admin_username = os.environ.get('ADMIN_USERNAME', '@dmin')
        
        # Check if username already exists
        if User.objects.filter(username=username).exists():
            logger.warning(f"Username {username} already exists")
            return JsonResponse({'error': 'Username already exists'}, status=400)
        
        # ADDED EMAIL UNIQUENESS CHECK
        if User.objects.filter(email=email).exists():
            logger.warning(f"Email {email} already exists")
            return JsonResponse({'error': 'Email already exists'}, status=400)
        
        # Prevent admin username
        if username == admin_username:
            logger.warning(f"Attempted to create reserved username: {username}")
            return JsonResponse({'error': 'This username is reserved and cannot be used'}, status=400)
        
        # Create user and profile in a transaction
        with transaction.atomic():
            # Create user WITH EMAIL
            user = User.objects.create_user(username=username, password=password, email=email)
            
            # Update the automatically created profile with additional information
            user.profile.location = location
            user.profile.usage_reason = usage_reason
            user.profile.save()
            
            # Log the user in
            login(request, user)
        
        logger.info(f"User {username} created successfully with profile and email")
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

# FIXED: Add the missing user endpoint that TopBar.js is looking for
@require_http_methods(["GET"])
@ensure_csrf_cookie 
def user_api(request):
    """
    User info endpoint for authentication checks.
    This is what TopBar.js calls to check current user status.
    """
    try:
        logger.debug("User API request received")
        
        if request.user.is_authenticated:
            logger.info(f"User API: User {request.user.username} is authenticated")
            return JsonResponse({
                'id': request.user.id,
                'username': request.user.username,
                'email': request.user.email,
                'is_superuser': request.user.is_superuser,
            })
        else:
            logger.debug("User API: No authenticated user")
            return JsonResponse({'error': 'Not authenticated'}, status=401)
    except Exception as e:
        logger.exception(f"User API error: {str(e)}")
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
    """Check if user is admin (environment-aware)"""
    admin_username = os.environ.get('ADMIN_USERNAME', '@dmin')
    return user.is_authenticated and user.username == admin_username and user.is_superuser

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
    # ADDED EMAIL STATS
    users_with_email = users.filter(email__isnull=False).exclude(email='').count()
    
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
            'users_with_email': users_with_email,  # ADDED EMAIL STAT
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
        
        # SECURITY FIX: Don't allow deleting admin user (environment-aware)
        admin_username = os.environ.get('ADMIN_USERNAME', '@dmin')
        if user.username == admin_username:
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
    
@user_passes_test(is_admin, login_url='/')
@require_http_methods(["GET"])
def get_whale_details(request):
    """Get detailed information about a specific whale"""
    try:
        whale_id = request.GET.get('whale_id')
        user_id = request.GET.get('user_id')
        
        if not whale_id or not user_id:
            return JsonResponse({'error': 'Whale ID and User ID required'}, status=400)
        
        user = User.objects.get(id=user_id)
        
        # Import here to avoid circular imports
        from main.models import UploadedImage, Measurement, BodyConditionResult, XcertaintyAnalysis
        
        # Get all images for this whale
        whale_images = UploadedImage.objects.filter(
            user=user,
            whale_id=whale_id
        ).order_by('-upload_date')
        
        if not whale_images.exists():
            return JsonResponse({'error': 'Whale not found'}, status=404)
        
        # Get whale basic info
        first_image = whale_images.first()
        whale_info = {
            'whale_id': whale_id,
            'whale_name': first_image.whale_name,
            'total_images': whale_images.count(),
            'first_upload': whale_images.last().upload_date.strftime('%b %d, %Y'),
            'last_upload': first_image.upload_date.strftime('%b %d, %Y'),
        }
        
        # Get all measurements for this whale
        all_measurements = Measurement.objects.filter(
            image__in=whale_images
        ).order_by('-created_date')
        
        # Group measurements by type
        measurements_by_type = {}
        measurement_details = []
        
        for measurement in all_measurements:
            # Group by type for summary
            if measurement.measurement_type not in measurements_by_type:
                measurements_by_type[measurement.measurement_type] = {
                    'count': 0,
                    'total_value': 0,
                    'values': []
                }
            
            measurements_by_type[measurement.measurement_type]['count'] += 1
            if measurement.scaled_dimension:
                measurements_by_type[measurement.measurement_type]['total_value'] += measurement.scaled_dimension
                measurements_by_type[measurement.measurement_type]['values'].append(measurement.scaled_dimension)
            
            # Individual measurement details
            measurement_details.append({
                'id': measurement.id,
                'type': measurement.measurement_type,
                'name': measurement.measurement_name or f"{measurement.measurement_type} measurement",
                'value': measurement.scaled_dimension,
                'pixel_value': measurement.pixel_value,
                'image_filename': measurement.image.filename,
                'date': measurement.created_date.strftime('%b %d, %Y %H:%M'),
                'coordinate_data': measurement.coordinate_data,
                'metadata': measurement.measurement_metadata
            })
        
        # Calculate averages for measurement types
        measurement_summary = []
        for measurement_type, data in measurements_by_type.items():
            avg_value = data['total_value'] / data['count'] if data['count'] > 0 else 0
            measurement_summary.append({
                'type': measurement_type,
                'count': data['count'],
                'average_value': round(avg_value, 2),
                'min_value': round(min(data['values']), 2) if data['values'] else 0,
                'max_value': round(max(data['values']), 2) if data['values'] else 0,
            })
        
        # Get image details
        image_details = []
        total_storage = 0
        
        for image in whale_images:
            # Calculate estimated storage
            storage_size = 0
            if image.image_width and image.image_height:
                storage_size = image.image_width * image.image_height * 3  # Rough estimate
            total_storage += storage_size
            
            # Get measurements for this image
            image_measurements = all_measurements.filter(image=image)
            
            image_details.append({
                'id': image.id,
                'filename': image.filename,
                'original_filename': image.original_filename,
                'upload_date': image.upload_date.strftime('%b %d, %Y %H:%M'),
                'dimensions': f"{image.image_width}x{image.image_height}" if image.image_width else "Unknown",
                'storage_mb': round(storage_size / (1024 * 1024), 2),
                'measurement_count': image_measurements.count(),
                'camera_info': f"{image.camera_make} {image.camera_model}" if image.camera_make else "Unknown",
                'gps_location': f"{image.gps_latitude}, {image.gps_longitude}" if image.gps_latitude else None,
                'focal_length': f"{image.focal_length_mm}mm" if image.focal_length_mm else None,
            })
        
        # Get body condition results
        body_condition_results = BodyConditionResult.objects.filter(
            image__in=whale_images
        ).order_by('-created_date')
        
        body_condition_data = []
        for result in body_condition_results:
            body_condition_data.append({
                'id': result.id,
                'body_volume': result.body_volume,
                'body_area_index': result.body_area_index,
                'surface_area': result.surface_area,
                'bv_method': result.bv_method,
                'bai_method': result.bai_method,
                'image_filename': result.image.filename,
                'date': result.created_date.strftime('%b %d, %Y'),
            })
        
        # Get Xcertainty analysis results
        xcertainty_analyses = XcertaintyAnalysis.objects.filter(
            whale_id=whale_id,
            user=user
        ).order_by('-created_date')
        
        xcertainty_data = []
        for analysis in xcertainty_analyses:
            xcertainty_data.append({
                'id': analysis.id,
                'analysis_type': analysis.analysis_type,
                'date': analysis.created_date.strftime('%b %d, %Y'),
                'convergence_success': analysis.convergence_success,
                'effective_sample_size': analysis.effective_sample_size,
                'niter': analysis.niter,
            })
        
        return JsonResponse({
            'success': True,
            'whale_info': whale_info,
            'measurement_summary': measurement_summary,
            'measurement_details': measurement_details,
            'image_details': image_details,
            'body_condition_data': body_condition_data,
            'xcertainty_data': xcertainty_data,
            'total_storage_mb': round(total_storage / (1024 * 1024), 2),
            'total_measurements': all_measurements.count(),
        })
        
    except User.DoesNotExist:
        return JsonResponse({'error': 'User not found'}, status=404)
    except Exception as e:
        logger.error(f"Error getting whale details: {str(e)}")
        return JsonResponse({'error': str(e)}, status=500)

@user_passes_test(is_admin, login_url='/')
@require_http_methods(["POST"])
def delete_measurement_admin(request):
    """Delete a specific measurement"""
    try:
        data = json.loads(request.body)
        measurement_id = data.get('measurement_id')
        
        if not measurement_id:
            return JsonResponse({'error': 'Measurement ID required'}, status=400)
        
        # Import here to avoid circular imports
        from main.models import Measurement
        
        measurement = Measurement.objects.get(id=measurement_id)
        measurement_info = f"{measurement.measurement_type} on {measurement.image.filename}"
        measurement.delete()
        
        return JsonResponse({
            'success': True,
            'message': f'Deleted measurement: {measurement_info}'
        })
        
    except Measurement.DoesNotExist:
        return JsonResponse({'error': 'Measurement not found'}, status=404)
    except Exception as e:
        logger.error(f"Error deleting measurement: {str(e)}")
        return JsonResponse({'error': str(e)}, status=500)