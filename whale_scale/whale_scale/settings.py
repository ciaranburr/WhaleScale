"""
WhaleScale Django Settings Configuration
=======================================

Purpose:
    Configures the Django settings for the WhaleScale application
    with environment-specific configurations for development and production.
    Handles database connections, authentication, security, CORS, 
    and session management.

Author:
    Jason Fitzpatrick, Ciaran Burr

License:
    MIT
"""

from pathlib import Path
import os

# Build paths inside the project like this: BASE_DIR / 'subdir'.
BASE_DIR = Path(__file__).resolve().parent.parent

# Fix matplotlib cache directory permission issue
os.environ['MPLCONFIGDIR'] = '/tmp/matplotlib'

# Quick-start development settings - unsuitable for production
# See https://docs.djangoproject.com/en/5.1/howto/deployment/checklist/

ENV = os.environ.get('ENVIRONMENT', 'dev')  # 'prod' or 'dev'

DEBUG = os.environ.get(f'{ENV.upper()}_DEBUG', 'True') == 'True'

# SECURITY FIX: Use environment variables for allowed hosts
ALLOWED_HOSTS = os.environ.get(f'{ENV.upper()}_ALLOWED_HOSTS', 'localhost,127.0.0.1').split(',')

SECRET_KEY = os.environ.get('DJANGO_SECRET_KEY', 'django-insecure1234')

STATIC_ROOT = os.path.join(BASE_DIR, 'static')
# MEDIA_ROOT = os.path.join(BASE_DIR, 'media')  # Fixed: Changed from duplicate STATIC_ROOT

# Application definition

INSTALLED_APPS = [
    'admin_interface',
    'colorfield',
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "main",
    "accounts",  # Add this for authentication
    "corsheaders",  # Add this if you want to use CORS
    # REMOVED: "django_ratelimit",  # Causing cache backend issues
]

MIDDLEWARE = [
    'corsheaders.middleware.CorsMiddleware',  # This must be first
    "django.middleware.security.SecurityMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
    # REMOVED: "django_ratelimit.middleware.RatelimitMiddleware",  # Causing issues
]

ROOT_URLCONF = "whale_scale.urls"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.debug",
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

WSGI_APPLICATION = "whale_scale.wsgi.application"


# Database 
# https://docs.djangoproject.com/en/5.1/ref/settings/#databases
import sys

# Use SQLite for tests
if 'test' in sys.argv or 'run_tests.py' in sys.argv:
    DATABASES = {
        'default': {
            'ENGINE': 'django.db.backends.sqlite3',
            'NAME': BASE_DIR / 'test_db.sqlite3',
        }
    }
else:
    DATABASES = {
        'default': {
            'ENGINE': 'django.db.backends.postgresql',
            'NAME': os.environ.get('POSTGRES_DB'),
            'USER': os.environ.get('POSTGRES_USER'),
            'PASSWORD': os.environ.get('POSTGRES_PASSWORD'),
            'HOST': os.environ.get('POSTGRES_HOST', 'db'),
            'PORT': os.environ.get('POSTGRES_PORT', '5432'),
        }
    }


# Password validation
# https://docs.djangoproject.com/en/5.1/ref/settings/#auth-password-validators

AUTH_PASSWORD_VALIDATORS = [
    {
        "NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator",
    },
    {
        "NAME": "django.contrib.auth.password_validation.MinimumLengthValidator",
    },
    {
        "NAME": "django.contrib.auth.password_validation.CommonPasswordValidator",
    },
    {
        "NAME": "django.contrib.auth.password_validation.NumericPasswordValidator",
    },
]


# Internationalization
# https://docs.djangoproject.com/en/5.1/topics/i18n/

LANGUAGE_CODE = "en-us"

TIME_ZONE = "UTC"

USE_I18N = True

USE_TZ = True


# Static files (CSS, JavaScript, Images)
# https://docs.djangoproject.com/en/5.1/howto/static-files/

STATIC_URL = "static/"

# Default primary key field type
# https://docs.djangoproject.com/en/5.1/ref/settings/#default-auto-field

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

# CORS settings - environment specific
if ENV == 'prod':
    CORS_ALLOWED_ORIGINS = [
        "http://whalescale.colab.duke.edu",
        "https://whalescale.colab.duke.edu",
        "http://vcm-47955.vm.duke.edu",
        "https://vcm-47955.vm.duke.edu",
        "https://whalescale.colab.duke.edu",
    ]
    CSRF_TRUSTED_ORIGINS = [
        "http://whalescale.colab.duke.edu",
        "https://whalescale.colab.duke.edu",
        "http://vcm-47955.vm.duke.edu",
        "https://vcm-47955.vm.duke.edu", 
        "https://whalescale.colab.duke.edu",
    ]
else:
    CORS_ALLOWED_ORIGINS = [
        "http://localhost:8080",
        "http://127.0.0.1:8080",
        "https://dev-whale-scale.colab.duke.edu",
    ]
    CSRF_TRUSTED_ORIGINS = [
        'http://localhost:8080',
        'http://127.0.0.1:8080',
        "https://dev-whale-scale.colab.duke.edu",
    ]

CORS_ALLOW_CREDENTIALS = True

# Additional CORS settings for better compatibility
CORS_ALLOW_HEADERS = [
    'accept',
    'accept-encoding',
    'authorization',
    'content-type',
    'dnt',
    'origin',
    'user-agent',
    'x-csrftoken',
    'x-requested-with',
    'cache-control',
]

CORS_ALLOWED_METHODS = [
    'DELETE',
    'GET',
    'OPTIONS', 
    'PATCH',
    'POST',
    'PUT',
]

# CSRF settings
CSRF_COOKIE_HTTPONLY = False
CSRF_USE_SESSIONS = False
CSRF_COOKIE_SAMESITE = 'Lax'
CSRF_FAILURE_VIEW = 'django.views.csrf.csrf_failure'

# Session settings
SESSION_COOKIE_AGE = 3600
SESSION_EXPIRE_AT_BROWSER_CLOSE = True
SESSION_COOKIE_HTTPONLY = True
SESSION_COOKIE_SAMESITE = 'Lax'
SESSION_ENGINE = 'django.contrib.sessions.backends.db'
SESSION_COOKIE_PATH = '/'

# Authentication settings
LOGIN_REDIRECT_URL = '/'
LOGOUT_REDIRECT_URL = '/accounts/login/'
LOGIN_URL = '/accounts/login/'

DATA_UPLOAD_MAX_MEMORY_SIZE = 100 * 1024 * 1024
FILE_UPLOAD_MAX_MEMORY_SIZE = 100 * 1024 * 1024

# SECURITY FIX: Environment-specific security settings
if ENV == 'prod':
    # Production security settings - TEMPORARILY RELAXED FOR HTTP TESTING
    SECURE_SSL_REDIRECT = False  # Turn this back on when HTTPS works
    SECURE_HSTS_SECONDS = 0      # Turn this back on when HTTPS works
    SECURE_HSTS_INCLUDE_SUBDOMAINS = False
    SECURE_HSTS_PRELOAD = False
    SESSION_COOKIE_SECURE = False  # Turn this back on when HTTPS works
    CSRF_COOKIE_SECURE = False     # Turn this back on when HTTPS works
    SECURE_BROWSER_XSS_FILTER = True
    SECURE_CONTENT_TYPE_NOSNIFF = True
    X_FRAME_OPTIONS = 'SAMEORIGIN'  # Changed from DENY for better compatibility
else:
    # Development settings - less restrictive
    SESSION_COOKIE_SECURE = False
    CSRF_COOKIE_SECURE = False

# Additional security settings
SECURE_REFERRER_POLICY = 'strict-origin-when-cross-origin'
SECURE_PROXY_SSL_HEADER = ('HTTP_X_FORWARDED_PROTO', 'https')

# File upload security
FILE_UPLOAD_PERMISSIONS = 0o644
FILE_UPLOAD_DIRECTORY_PERMISSIONS = 0o755

# Logging configuration
LOGGING = {
    'version': 1,
    'disable_existing_loggers': False,
    'handlers': {
        'file': {
            'level': 'INFO',
            'class': 'logging.FileHandler',
            'filename': '/tmp/django.log' if ENV == 'prod' else 'django.log',
        },
        'console': {
            'level': 'DEBUG',
            'class': 'logging.StreamHandler',
        },
    },
    'loggers': {
        'django': {
            'handlers': ['file', 'console'] if ENV != 'prod' else ['file'],
            'level': 'INFO',
            'propagate': True,
        },
        'main': {
            'handlers': ['file', 'console'] if ENV != 'prod' else ['file'], 
            'level': 'INFO',
            'propagate': True,
        },
    },
}

# SECURITY FIX: Remove debug logging in production
if ENV != 'prod':
    import logging
    logging.basicConfig(level=logging.DEBUG)