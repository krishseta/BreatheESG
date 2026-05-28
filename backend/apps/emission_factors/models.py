import uuid
from django.db import models

class EmissionFactor(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    category = models.CharField(max_length=100)
    sub_category = models.CharField(max_length=100, null=True, blank=True)
    unit = models.CharField(max_length=20)
    factor_kgco2e = models.DecimalField(max_digits=15, decimal_places=6)
    source = models.CharField(max_length=200)
    valid_from = models.DateField()
    valid_to = models.DateField(null=True, blank=True)

class GridEmissionFactor(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    country = models.CharField(max_length=2)
    grid_region = models.CharField(max_length=100, null=True, blank=True)
    factor_kgco2e_per_kwh = models.DecimalField(max_digits=15, decimal_places=6)
    source = models.CharField(max_length=200)
    year = models.IntegerField()
