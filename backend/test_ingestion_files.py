import os
import django

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings.development')
django.setup()

from apps.tenants.models import Tenant
from apps.users.models import User
from apps.ingestion.models import IngestionJob
from apps.ingestion.services import IngestionService
from apps.records.models import ActivityRecord, FlaggedIssue

def test_ingestion():
    # Get or create a tenant and user
    tenant = Tenant.objects.first()
    if not tenant:
        tenant = Tenant.objects.create(name='Test Tenant', slug='test-tenant')
    user = User.objects.first()
    if not user:
        user = User.objects.create(email='test@example.com', tenant=tenant)

    # Clean old records
    ActivityRecord.objects.all().delete()
    IngestionJob.objects.all().delete()

    files = [
        ('SAP', r'c:\Projects\BreatheESG\sample_data\sap_fuel_export.txt'),
        ('UTILITY', r'c:\Projects\BreatheESG\sample_data\utility_portal_export.csv'),
        ('TRAVEL', r'c:\Projects\BreatheESG\sample_data\travel_export.csv')
    ]

    for src_type, path in files:
        print(f"\n--- Testing {src_type} Ingestion ---")
        job = IngestionJob.objects.create(
            tenant=tenant,
            uploaded_by=user,
            source_type=src_type,
            file_path=path,
            status='PENDING'
        )
        job = IngestionService.process_ingestion_job(job.id)
        
        print(f"Status: {job.status}")
        print(f"Total rows: {job.total_rows}")
        print(f"Parsed rows: {job.parsed_rows}")
        print(f"Flagged rows: {job.flagged_rows}")
        print(f"Failed rows: {job.failed_rows}")
        if job.error_log:
            print(f"Errors: {job.error_log}")

        # sample some records
        records = ActivityRecord.objects.filter(job=job)
        print(f"Created {records.count()} records.")
        for r in records[:2]:
            print(f"  Record: {r.category} | {r.quantity} {r.unit} | {r.co2e_kg} kgCO2e | Site: {r.site_name}")
            flags = r.flags.all()
            for f in flags:
                print(f"    FLAG: {f.issue_type} - {f.message}")
        
        # sample some flags
        print("All flags in this job:")
        all_flags = FlaggedIssue.objects.filter(record__job=job)
        for f in all_flags:
            print(f"  [{f.issue_type}] {f.message}")

if __name__ == '__main__':
    test_ingestion()
