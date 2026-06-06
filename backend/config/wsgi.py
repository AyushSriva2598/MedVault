import os
import sys
from django.core.wsgi import get_wsgi_application

# Ensure the parent directory is in python path to resolve 'backend' package
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.config.settings')
application = get_wsgi_application()
