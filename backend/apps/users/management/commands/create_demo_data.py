from django.core.management.base import BaseCommand
from apps.users.models import User
from apps.tenants.models import Tenant
from apps.records.models import ActivityRecord, FlaggedIssue, AuditLog
from apps.ingestion.models import IngestionJob

class Command(BaseCommand):
    help = 'Creates demo tenant and admin user'

    def handle(self, *args, **kwargs):
        # Clear data
        AuditLog.objects.all().delete()
        FlaggedIssue.objects.all().delete()
        ActivityRecord.objects.all().delete()
        IngestionJob.objects.all().delete()
        User.objects.filter(email='admin@acmecorp.com').delete()
        Tenant.objects.filter(name='Acme Corp').delete()

        tenant = Tenant.objects.create(name='Acme Corp')
        
        user = User.objects.create_superuser(
            username='admin',
            email='admin@acmecorp.com',
            password='password123'
        )
        user.tenant = tenant
        user.role = 'ADMIN'
        user.save()

        self.stdout.write(self.style.SUCCESS(f'Successfully created tenant and user admin@acmecorp.com / password123 (Tenant ID: {tenant.id})'))
