from django.utils import timezone
from django.db import transaction
from decimal import Decimal

from .models import IngestionJob
from .parsers.sap_parser import parse_sap
from .parsers.utility_parser import parse_utility
from .parsers.travel_parser import parse_travel
from .normalizers.unit_normalizer import normalize_unit
from .normalizers.emission_calculator import calculate_co2e
from .validators.flag_detector import detect_flags
from apps.records.models import ActivityRecord
from apps.records.services import RecordService

# DEFRA haul category thresholds (km, one-way)
HAUL_SHORT_MAX = 3700


def _get_haul_category(distance_km):
    """Determine DEFRA haul category from one-way distance."""
    if distance_km is None:
        return 'Long-haul'  # conservative default
    try:
        d = float(distance_km)
    except (ValueError, TypeError):
        return 'Long-haul'
    return 'Short-haul' if d <= HAUL_SHORT_MAX else 'Long-haul'


class IngestionService:
    @staticmethod
    def process_ingestion_job(job_id):
        """
        Parses the uploaded file, processes each row, normalizes data, 
        calculates emissions, and delegates to RecordService for persistence.
        """
        try:
            job = IngestionJob.objects.get(id=job_id)
        except IngestionJob.DoesNotExist:
            return None
            
        tenant = job.tenant
        source_type = job.source_type
        full_path = job.file_path
        
        try:
            if source_type == 'SAP':
                raw_records = parse_sap(full_path)
            elif source_type == 'UTILITY':
                raw_records = parse_utility(full_path)
            elif source_type == 'TRAVEL':
                raw_records = parse_travel(full_path)
            else:
                raise ValueError("Invalid source type")
                
            job.total_rows = len(raw_records)
            
            parsed_count = 0
            flagged_count = 0
            failed_count = 0
            error_log = []
            
            existing_records = ActivityRecord.objects.filter(tenant=tenant)
            
            with transaction.atomic():
                for idx, r_dict in enumerate(raw_records):
                    try:
                        # 1. Normalize units (now returns 3 values)
                        q = r_dict.get('quantity')
                        u = r_dict.get('unit')
                        fuel_type = r_dict.get('fuel_type')
                        
                        if q is not None and u:
                            q_norm, u_norm, norm_flags = normalize_unit(q, u, fuel_type=fuel_type)
                        else:
                            q_norm, u_norm, norm_flags = q, u, []
                            
                        r_dict['quantity_norm'] = q_norm
                        r_dict['unit_norm'] = u_norm
                        
                        # Append any normalizer flags (e.g. DENSITY_ASSUMPTION)
                        if '_extra_flags' not in r_dict:
                            r_dict['_extra_flags'] = []
                        r_dict['_extra_flags'].extend(norm_flags)
                        
                        # 2. Emission calculation
                        if q_norm is not None and u_norm and r_dict.get('category') and r_dict.get('period_start'):
                            sub_cat = r_dict.get('sub_category')
                            
                            if r_dict['source_type'] == 'TRAVEL' and r_dict.get('travel_mode') == 'Flight':
                                # Haul-aware sub_category: "Long-haul Economy", "Short-haul Business", etc.
                                cabin = r_dict.get('cabin_class') or 'Economy'
                                haul = _get_haul_category(q_norm)  # q_norm is distance in km for flights
                                sub_cat = f"{haul} {cabin}"
                            elif r_dict['source_type'] == 'SAP':
                                sub_cat = r_dict.get('fuel_type')
                                
                            calc = calculate_co2e(
                                category=r_dict['category'],
                                sub_category=sub_cat,
                                unit_norm=u_norm,
                                quantity_norm=q_norm,
                                period_start=r_dict['period_start']
                            )
                            r_dict['co2e_kg'] = calc['co2e_kg']
                            r_dict['emission_factor'] = calc['emission_factor']
                            r_dict['emission_factor_source'] = calc['emission_factor_source']
                        else:
                            r_dict['co2e_kg'] = Decimal('0')
                            r_dict['emission_factor'] = Decimal('0')
                            r_dict['emission_factor_source'] = 'Unknown'
                            
                        # 3. Detect flags
                        r_dict['tenant_id'] = tenant.id
                        flags = detect_flags(r_dict, existing_records)
                        
                        # Delegate to RecordService
                        RecordService.create_record(
                            tenant=tenant,
                            job=job,
                            data=r_dict,
                            flags=flags,
                            user=job.uploaded_by
                        )
                        
                        parsed_count += 1
                        if flags:
                            flagged_count += 1
                            
                    except Exception as e:
                        failed_count += 1
                        error_log.append({'row': idx + 1, 'error': str(e)})

            job.parsed_rows = parsed_count
            job.flagged_rows = flagged_count
            job.failed_rows = failed_count
            job.error_log = error_log
            job.finished_at = timezone.now()
            
            if failed_count == 0:
                job.status = 'COMPLETED'
            elif parsed_count == 0:
                job.status = 'FAILED'
            else:
                job.status = 'PARTIAL_FAILURE'
                
            job.save()
            return job
            
        except Exception as e:
            job.status = 'FAILED'
            job.error_log = [{'row': 0, 'error': str(e)}]
            job.finished_at = timezone.now()
            job.save()
            return job
