from django.utils import timezone
from rest_framework import viewsets, status, permissions
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.parsers import MultiPartParser, FormParser
from django.core.files.storage import default_storage
from django.conf import settings
import os

from .models import IngestionJob
from .serializers import IngestionJobSerializer
from .services import IngestionService

class IngestionJobViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = IngestionJobSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        qs = IngestionJob.objects.filter(tenant=self.request.user.tenant).order_by('-created_at')
        source_type = self.request.query_params.get('source_type')
        job_status = self.request.query_params.get('status')
        if source_type:
            qs = qs.filter(source_type=source_type)
        if job_status:
            qs = qs.filter(status=job_status)
        return qs

    @action(detail=False, methods=['post'], parser_classes=[MultiPartParser, FormParser])
    def upload(self, request):
        file_obj = request.FILES.get('file')
        source_type = request.data.get('source_type')

        if not file_obj or not source_type:
            return Response({'error': 'file and source_type required'}, status=status.HTTP_400_BAD_REQUEST)

        tenant = request.user.tenant
        if not tenant:
            return Response({'error': 'User has no tenant assigned'}, status=status.HTTP_403_FORBIDDEN)

        file_path = default_storage.save(f'uploads/{tenant.id}/{file_obj.name}', file_obj)
        full_path = default_storage.path(file_path)

        job = IngestionJob.objects.create(
            tenant=tenant,
            source_type=source_type,
            file_name=file_obj.name,
            file_path=full_path,
            uploaded_by=request.user,
            status='PROCESSING',
            started_at=timezone.now()
        )

        job = IngestionService.process_ingestion_job(job.id)
        if not job:
            return Response({'error': 'Job creation failed'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

        return Response(IngestionJobSerializer(job).data)

    @action(detail=False, methods=['get'], url_path='sample-data')
    def sample_data(self, request):
        sample_dir = settings.BASE_DIR.parent / 'sample_data'
        samples = []
        file_mapping = {
            'sap_fuel_export.txt': 'SAP',
            'utility_portal_export.csv': 'UTILITY',
            'travel_export.csv': 'TRAVEL'
        }
        
        try:
            if sample_dir.exists():
                for filename, source_type in file_mapping.items():
                    file_path = sample_dir / filename
                    if file_path.exists():
                        with open(file_path, 'r', encoding='utf-8') as f:
                            content = f.read()
                        samples.append({
                            'filename': filename,
                            'source_type': source_type,
                            'content': content
                        })
        except Exception as e:
            pass
            
        return Response(samples)
