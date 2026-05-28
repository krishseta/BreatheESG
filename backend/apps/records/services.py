from django.utils import timezone
from .models import ActivityRecord, FlaggedIssue, AuditLog

class RecordService:
    @staticmethod
    def create_record(tenant, job, data, flags, user):
        """
        Creates an ActivityRecord along with its FlaggedIssues and initial AuditLog.
        """
        rec_status = 'FLAGGED' if flags else 'PENDING'
        
        rec = ActivityRecord.objects.create(
            tenant=tenant,
            job=job,
            source_type=data['source_type'],
            source_ref=data.get('source_ref') or '',
            raw_payload=data['raw_payload'],
            scope=data.get('scope') or 3,
            category=data.get('category') or 'Unknown',
            period_start=data.get('period_start') or timezone.now().date(),
            period_end=data.get('period_end') or timezone.now().date(),
            quantity=data.get('quantity') or 0,
            unit=data.get('unit') or 'Unknown',
            quantity_norm=data.get('quantity_norm') or 0,
            unit_norm=data.get('unit_norm') or 'Unknown',
            emission_factor=data.get('emission_factor'),
            emission_factor_source=data.get('emission_factor_source'),
            co2e_kg=data.get('co2e_kg'),
            site_name=data.get('site_name'),
            meter_id=data.get('meter_id'),
            tariff_code=data.get('tariff_code'),
            fuel_type=data.get('fuel_type'),
            travel_mode=data.get('travel_mode'),
            cabin_class=data.get('cabin_class'),
            origin_iata=data.get('origin_iata'),
            destination_iata=data.get('destination_iata'),
            traveler_email=data.get('traveler_email'),
            status=rec_status
        )
        
        # Create FlaggedIssues
        for f in flags:
            FlaggedIssue.objects.create(
                record=rec,
                issue_type=f['issue_type'],
                message=f['message'],
                auto_detected=True
            )
            
        # Create AuditLog
        AuditLog.objects.create(
            record=rec,
            actor=user,
            action='INGESTED',
            new_status=rec_status,
            note=f"Ingested from {job.file_name}"
        )
        
        return rec

    @staticmethod
    def review_record(record, user, action, comment):
        """
        Handles state transitions for an ActivityRecord during review.
        """
        if record.status == 'LOCKED':
            raise ValueError("Record is locked")
            
        if action == 'reject' and not comment.strip():
            raise ValueError("Comment required for rejection")
            
        old_status = record.status
        new_status = old_status
        
        if action == 'approve':
            if record.flags.filter(is_resolved=False).exists():
                new_status = 'APPROVED'
            else:
                new_status = 'LOCKED'
        elif action == 'reject':
            new_status = 'REJECTED'
        elif action == 'flag':
            new_status = 'FLAGGED'
        elif action == 'lock':
            new_status = 'LOCKED'
        else:
            raise ValueError("Invalid action")
            
        record.status = new_status
        record.reviewed_by = user
        record.reviewed_at = timezone.now()
        record.review_comment = comment
        record.save()
        
        AuditLog.objects.create(
            record=record,
            actor=user,
            action=new_status.upper(),
            old_status=old_status,
            new_status=new_status,
            note=comment
        )
        
        return record

    @staticmethod
    def bulk_approve_records(record_ids, tenant, user):
        """
        Approves multiple PENDING records. Returns counts of approved and skipped.
        """
        records = ActivityRecord.objects.filter(id__in=record_ids, tenant=tenant, status='PENDING')
        
        approved = 0
        skipped = len(record_ids) - records.count()
        
        for record in records:
            old_status = record.status
            new_status = 'LOCKED'
            if record.flags.filter(is_resolved=False).exists():
                new_status = 'APPROVED'
                
            record.status = new_status
            record.reviewed_by = user
            record.reviewed_at = timezone.now()
            record.save()
            
            AuditLog.objects.create(
                record=record,
                actor=user,
                action=new_status.upper(),
                old_status=old_status,
                new_status=new_status,
                note='Bulk approved'
            )
            approved += 1
            
        return approved, skipped
