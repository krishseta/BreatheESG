from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import IngestionJobViewSet

router = DefaultRouter()
router.register(r'', IngestionJobViewSet, basename='ingestion')

urlpatterns = [
    path('', include(router.urls)),
]
