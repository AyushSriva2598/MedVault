# =====================================================================
# MedVault Config — Central URL Routing
# =====================================================================

from django.urls import path, include

urlpatterns = [
    path('api/', include('backend.api.urls')),
]
