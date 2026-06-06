# =====================================================================
# MedVault Config — Django Settings Manager (Self-Healing Fallback)
# =====================================================================

import os
from pathlib import Path

# Build paths inside the project like this: BASE_DIR / 'subdir'.
BASE_DIR = Path(__file__).resolve().parent.parent

SECRET_KEY = 'medvault_backend_secret_key_jwt_2026_super_secure'

DEBUG = True

ALLOWED_HOSTS = ['*']

# Dynamic Import Safe CORS check to ensure zero-setup offline portability
try:
    import corsheaders
    CORS_APPS = ['corsheaders']
    CORS_MIDDLEWARES = ['corsheaders.middleware.CorsMiddleware']
except ImportError:
    CORS_APPS = []
    CORS_MIDDLEWARES = []

# Application definition
INSTALLED_APPS = [
    'django.contrib.contenttypes',
    'django.contrib.auth',
] + CORS_APPS + [
    'backend.api',
]

MIDDLEWARE = [
    'backend.api.middleware.SimpleCORSMiddleware',
    'django.middleware.common.CommonMiddleware',
]

ROOT_URLCONF = 'backend.config.urls'

WSGI_APPLICATION = 'backend.config.wsgi.application'

# Database Setup (Lightweight SQLite for presentation sessions)
DATABASES = {
    'default': {
        'ENGINE': 'django.db.backends.sqlite3',
        'NAME': BASE_DIR / 'db.sqlite3',
    }
}

# Internationalization
LANGUAGE_CODE = 'en-us'
TIME_ZONE = 'UTC'
USE_I18N = True
USE_TZ = True

# CORS Configuration
CORS_ALLOW_ALL_ORIGINS = True
CORS_ALLOW_CREDENTIALS = True

# =====================================================================
# MedVault Specific Telemetry and Demo Mode Config
# =====================================================================
ENVIRONMENT = 'development'
ALGORITHM = 'HS256'
ACCESS_TOKEN_EXPIRE_MINUTES = 600000

AWS_ACCESS_KEY_ID = os.getenv("AWS_ACCESS_KEY_ID", "")
AWS_SECRET_ACCESS_KEY = os.getenv("AWS_SECRET_ACCESS_KEY", "")
AWS_DEFAULT_REGION = os.getenv("AWS_DEFAULT_REGION", "ap-south-1")

BUCKET_NAME = os.getenv("BUCKET_NAME", os.getenv("AWS_STORAGE_BUCKET_NAME", "medvault-dev-data-lake"))
DYNAMODB_TABLE = os.getenv("DYNAMODB_TABLE", "medvault-dev-patient-lookup")
HASH_SALT = os.getenv("HASH_SALT", "medvault-dev-salt-x9K2pL7qR8wT")

DEMO_MODE = False  # ALWAYS use real AWS infrastructure — no local fallback

APPEND_SLASH = False
