from rest_framework import viewsets, status, permissions
from rest_framework.decorators import action
from rest_framework.response import Response
from django.db.models import Sum
from django_filters.rest_framework import DjangoFilterBackend
from .models import ActivityRecord
from .serializers import ActivityRecordSerializer
from .services import RecordService

class RecordViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = ActivityRecordSerializer
    permission_classes = [permissions.IsAuthenticated]
    filter_backends = [DjangoFilterBackend]
    filterset_fields = ['status', 'source_type', 'scope']

    def get_queryset(self):
        qs = ActivityRecord.objects.filter(tenant=self.request.user.tenant).prefetch_related('flags')
        
        # Additional filters
        ps = self.request.query_params.get('period_start')
        pe = self.request.query_params.get('period_end')
        has_flags = self.request.query_params.get('has_flags')
        site_name = self.request.query_params.get('site_name')
        
        if ps: qs = qs.filter(period_start__gte=ps)
        if pe: qs = qs.filter(period_end__lte=pe)
        if has_flags == 'true': qs = qs.filter(flags__isnull=False).distinct()
        if site_name: qs = qs.filter(site_name__icontains=site_name)
            
        return qs.order_by('-created_at')

    @action(detail=True, methods=['patch'])
    def review(self, request, pk=None):
        record = self.get_object()
        action_type = request.data.get('action')
        comment = request.data.get('comment', '')
        
        try:
            updated_record = RecordService.review_record(record, request.user, action_type, comment)
            return Response(self.get_serializer(updated_record).data)
        except ValueError as e:
            return Response({'error': str(e)}, status=status.HTTP_400_BAD_REQUEST)

    @action(detail=False, methods=['post'], url_path='bulk-approve')
    def bulk_approve(self, request):
        record_ids = request.data.get('record_ids', [])
        approved, skipped = RecordService.bulk_approve_records(record_ids, request.user.tenant, request.user)
        
        return Response({
            'approved': approved,
            'skipped': skipped,
            'errors': []
        })

    @action(detail=False, methods=['get'])
    def summary(self, request):
        qs = ActivityRecord.objects.filter(tenant=request.user.tenant).exclude(status='REJECTED')
        
        ps = request.query_params.get('period_start')
        pe = request.query_params.get('period_end')
        if ps: qs = qs.filter(period_start__gte=ps)
        if pe: qs = qs.filter(period_end__lte=pe)
        
        scope_1 = qs.filter(scope=1).aggregate(Sum('co2e_kg'))['co2e_kg__sum'] or 0
        scope_2 = qs.filter(scope=2).aggregate(Sum('co2e_kg'))['co2e_kg__sum'] or 0
        scope_3 = qs.filter(scope=3).aggregate(Sum('co2e_kg'))['co2e_kg__sum'] or 0
        
        all_qs = ActivityRecord.objects.filter(tenant=request.user.tenant)
        if ps: all_qs = all_qs.filter(period_start__gte=ps)
        if pe: all_qs = all_qs.filter(period_end__lte=pe)
        
        pending_count = all_qs.filter(status='PENDING').count()
        flagged_count = all_qs.filter(status='FLAGGED').count()
        approved_count = all_qs.filter(status='APPROVED').count()
        locked_count = all_qs.filter(status='LOCKED').count()
        
        def source_stats(source):
            sqs = qs.filter(source_type=source)
            return {
                'co2e_kg': sqs.aggregate(Sum('co2e_kg'))['co2e_kg__sum'] or 0,
                'count': sqs.count()
            }
            
        return Response({
            'scope_1_co2e_kg': scope_1,
            'scope_2_co2e_kg': scope_2,
            'scope_3_co2e_kg': scope_3,
            'total_co2e_kg': scope_1 + scope_2 + scope_3,
            'pending_count': pending_count,
            'flagged_count': flagged_count,
            'approved_count': approved_count,
            'locked_count': locked_count,
            'by_source': {
                'SAP': source_stats('SAP'),
                'UTILITY': source_stats('UTILITY'),
                'TRAVEL': source_stats('TRAVEL'),
            }
        })
