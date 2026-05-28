from rest_framework import serializers
from .models import ActivityRecord, FlaggedIssue, AuditLog

class FlaggedIssueSerializer(serializers.ModelSerializer):
    class Meta:
        model = FlaggedIssue
        fields = '__all__'

class AuditLogSerializer(serializers.ModelSerializer):
    actor_email = serializers.CharField(source='actor.email', read_only=True)
    class Meta:
        model = AuditLog
        fields = '__all__'

class ActivityRecordSerializer(serializers.ModelSerializer):
    flags = FlaggedIssueSerializer(many=True, read_only=True)
    audit_trail = AuditLogSerializer(many=True, read_only=True)
    
    class Meta:
        model = ActivityRecord
        fields = '__all__'
