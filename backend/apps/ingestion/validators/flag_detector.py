from decimal import Decimal
from statistics import mean, stdev
from django.db import models

def detect_flags(record_dict, existing_records_qs):
    flags = []
    
    # 1. NEGATIVE_QUANTITY
    if record_dict.get('quantity') is not None and record_dict['quantity'] <= 0:
        flags.append({
            'issue_type': 'NEGATIVE_QUANTITY',
            'message': f"Quantity is {record_dict['quantity']}, which is zero or negative."
        })
    
    # 2. MISSING_FIELD
    required_fields = ['source_ref', 'category', 'period_start', 'quantity']
    for field in required_fields:
        if not record_dict.get(field):
            flags.append({
                'issue_type': 'MISSING_FIELD',
                'message': f"Required field '{field}' is missing."
            })
            
    if record_dict.get('co2e_kg') == Decimal('0') and record_dict.get('emission_factor_source') == 'Unknown':
        flags.append({
            'issue_type': 'MISSING_FIELD',
            'message': f"No emission factor found for category '{record_dict.get('category')}' and unit '{record_dict.get('unit_norm')}'."
        })
    
    # 3. UNKNOWN_UNIT
    known_units = ['L', 'kWh', 'km', 'm3', 'room-night', 'KG']
    if record_dict.get('unit_norm') not in known_units:
        flags.append({
            'issue_type': 'UNKNOWN_UNIT',
            'message': f"Unit '{record_dict.get('unit_norm')}' is not a recognized canonical unit."
        })
        
    # 4. DUPLICATE
    if 'tenant_id' in record_dict and 'source_type' in record_dict and 'source_ref' in record_dict and 'period_start' in record_dict:
        dup = existing_records_qs.filter(
            tenant_id=record_dict['tenant_id'],
            source_type=record_dict['source_type'],
            source_ref=record_dict['source_ref'],
            period_start=record_dict['period_start']
        ).exclude(status='REJECTED').first()
        
        if dup:
            flags.append({
                'issue_type': 'DUPLICATE',
                'message': f"Possible duplicate of record {dup.id}"
            })
            
    # 5. OUTLIER
    if 'tenant_id' in record_dict and 'category' in record_dict and record_dict.get('quantity_norm') is not None:
        identifier = record_dict.get('site_name') or record_dict.get('meter_id')
        if identifier:
            past_records = list(existing_records_qs.filter(
                tenant_id=record_dict['tenant_id'],
                category=record_dict['category'],
            ).filter(
                models.Q(site_name=identifier) | models.Q(meter_id=identifier)
            ).order_by('-period_start')[:6])
            
            if len(past_records) >= 4:
                quantities = [float(r.quantity_norm) for r in past_records if r.quantity_norm is not None]
                if quantities:
                    m = mean(quantities)
                    s = stdev(quantities) if len(quantities) > 1 else 0
                    val = float(record_dict['quantity_norm'])
                    if s > 0 and abs(val - m) > 3 * s:
                        flags.append({
                            'issue_type': 'OUTLIER',
                            'message': f"Quantity {val} is an outlier (mean: {m:.2f}, stddev: {s:.2f})."
                        })
                    
    # 6. DISTANCE_ESTIMATED
    if record_dict.get('_distance_estimated'):
        flags.append({
            'issue_type': 'DISTANCE_ESTIMATED',
            'message': "Airport code not found, distance set to 0."
        })
        
    # Extra flags injected by parsers (like OUTLIER for estimated reads, UNRESOLVED_CODE, DATE_PARSE_ERROR)
    if record_dict.get('_extra_flags'):
        flags.extend(record_dict['_extra_flags'])
        
    return flags
