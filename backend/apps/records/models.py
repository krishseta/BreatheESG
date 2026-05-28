import uuid
from django.db import models

class ActivityRecord(models.Model):
    STATUS_CHOICES = (
        ('PENDING', 'Pending'),
        ('FLAGGED', 'Flagged'),
        ('APPROVED', 'Approved'),
        ('REJECTED', 'Rejected'),
        ('LOCKED', 'Locked'),
    )
    SOURCE_CHOICES = (
        ('SAP', 'SAP'),
        ('UTILITY', 'Utility'),
        ('TRAVEL', 'Travel'),
    )

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    tenant = models.ForeignKey('tenants.Tenant', on_delete=models.CASCADE)
    job = models.ForeignKey('ingestion.IngestionJob', on_delete=models.CASCADE, related_name='records')

    source_type = models.CharField(max_length=20, choices=SOURCE_CHOICES)
    source_ref = models.CharField(max_length=200)
    raw_payload = models.JSONField()

    scope = models.IntegerField(choices=((1, '1'), (2, '2'), (3, '3')))
    category = models.CharField(max_length=100)

    period_start = models.DateField()
    period_end = models.DateField()

    quantity = models.DecimalField(max_digits=15, decimal_places=4)
    unit = models.CharField(max_length=20)

    quantity_norm = models.DecimalField(max_digits=15, decimal_places=4)
    unit_norm = models.CharField(max_length=20)

    emission_factor = models.DecimalField(max_digits=15, decimal_places=6)
    emission_factor_source = models.CharField(max_length=200)
    co2e_kg = models.DecimalField(max_digits=15, decimal_places=4)

    site_name = models.CharField(max_length=200, null=True, blank=True)
    meter_id = models.CharField(max_length=100, null=True, blank=True)
    tariff_code = models.CharField(max_length=100, null=True, blank=True)
    fuel_type = models.CharField(max_length=100, null=True, blank=True)
    travel_mode = models.CharField(max_length=50, null=True, blank=True)
    cabin_class = models.CharField(max_length=50, null=True, blank=True)
    origin_iata = models.CharField(max_length=3, null=True, blank=True)
    destination_iata = models.CharField(max_length=3, null=True, blank=True)
    traveler_email = models.CharField(max_length=200, null=True, blank=True)

    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='PENDING')
    reviewed_by = models.ForeignKey('users.User', on_delete=models.SET_NULL, null=True, related_name='reviewed_records')
    reviewed_at = models.DateTimeField(null=True, blank=True)
    review_comment = models.TextField(blank=True)

    is_edited = models.BooleanField(default=False)
    edited_by = models.ForeignKey('users.User', on_delete=models.SET_NULL, null=True, related_name='edited_records')
    edited_at = models.DateTimeField(null=True, blank=True)
    original_payload = models.JSONField(null=True, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

class FlaggedIssue(models.Model):
    ISSUE_CHOICES = (
        ('UNKNOWN_UNIT', 'Unknown Unit'),
        ('NEGATIVE_QUANTITY', 'Negative Quantity'),
        ('MISSING_FIELD', 'Missing Field'),
        ('INVALID_NUMERIC', 'Invalid Numeric'),
        ('OUTLIER', 'Outlier'),
        ('DUPLICATE', 'Duplicate'),
        ('UNRESOLVED_CODE', 'Unresolved Code'),
        ('DATE_PARSE_ERROR', 'Date Parse Error'),
        ('DISTANCE_ESTIMATED', 'Distance Estimated'),
        ('READING_MISMATCH', 'Reading Mismatch'),
        ('DENSITY_ASSUMPTION', 'Density Assumption'),
    )
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    record = models.ForeignKey(ActivityRecord, on_delete=models.CASCADE, related_name='flags')
    issue_type = models.CharField(max_length=30, choices=ISSUE_CHOICES)
    message = models.TextField()
    auto_detected = models.BooleanField(default=True)
    is_resolved = models.BooleanField(default=False)
    resolved_by = models.ForeignKey('users.User', on_delete=models.SET_NULL, null=True)
    resolved_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

class AuditLog(models.Model):
    ACTION_CHOICES = (
        ('INGESTED', 'Ingested'),
        ('FLAGGED', 'Flagged'),
        ('FLAG_RESOLVED', 'Flag Resolved'),
        ('APPROVED', 'Approved'),
        ('REJECTED', 'Rejected'),
        ('LOCKED', 'Locked'),
        ('EDITED', 'Edited'),
        ('COMMENT_ADDED', 'Comment Added'),
    )
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    record = models.ForeignKey(ActivityRecord, on_delete=models.CASCADE, related_name='audit_trail')
    actor = models.ForeignKey('users.User', on_delete=models.CASCADE)
    action = models.CharField(max_length=30, choices=ACTION_CHOICES)
    old_status = models.CharField(max_length=20, null=True, blank=True)
    new_status = models.CharField(max_length=20, null=True, blank=True)
    old_value = models.JSONField(null=True, blank=True)
    new_value = models.JSONField(null=True, blank=True)
    note = models.TextField(blank=True)
    timestamp = models.DateTimeField(auto_now_add=True)
