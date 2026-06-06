# =====================================================================
# MedVault Ingestion Portal — Django API Url Routing
# =====================================================================

from django.urls import path
from . import views

urlpatterns = [
    path('auth/login', views.login_view, name='login'),
    path('ingest/upload', views.upload_view, name='upload'),
    path('analytics/telemetry', views.telemetry_view, name='telemetry'),
    path('analytics/metrics', views.telemetry_view, name='metrics'),
    path('analytics/query', views.sql_query_view, name='sql_query'),
    path('compliance/logs', views.compliance_logs_view, name='compliance_logs'),
    path('compliance/audit', views.compliance_logs_view, name='compliance_audit'),
    path('compliance/quarantine', views.quarantine_view, name='quarantine'),
]
