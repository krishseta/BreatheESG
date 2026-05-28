import os
from django.core.files.uploadedfile import SimpleUploadedFile
from apps.ingestion.services import IngestionService
from apps.ingestion.models import IngestionJob
from django.contrib.auth import get_user_model

User = get_user_model()
user = User.objects.first()
tenant = user.tenant

if not user:
    print("No user found")
    exit(1)

def test_file(filepath, source_type):
    job = IngestionJob.objects.create(
        tenant=tenant,
        uploaded_by=user,
        file_path=os.path.abspath(filepath),
        source_type=source_type,
        status='PENDING'
    )
    job = IngestionService.process_ingestion_job(job.id)
    print(f"Processed {filepath}: Job {job.id} Status: {job.status}")
    print(f"Total Rows: {job.total_rows}, Parsed: {job.parsed_rows}, Flags: {job.flagged_rows}, Failed: {job.failed_rows}")

test_file('../sample_data/sap_fuel_export.txt', 'SAP')
test_file('../sample_data/travel_export.csv', 'TRAVEL')
test_file('../sample_data/utility_portal_export.csv', 'UTILITY')

print("All done!")
