from decimal import Decimal
from apps.emission_factors.models import EmissionFactor, GridEmissionFactor

def calculate_co2e(category, sub_category, unit_norm, quantity_norm, period_start):
    try:
        if category == 'Purchased Electricity':
            # Default to India grid for this prototype
            factor = GridEmissionFactor.objects.filter(country='IN').order_by('-year').first()
            if factor:
                co2e_kg = quantity_norm * factor.factor_kgco2e_per_kwh
                return {
                    'emission_factor': factor.factor_kgco2e_per_kwh,
                    'emission_factor_source': factor.source,
                    'co2e_kg': co2e_kg
                }
            
        else:
            # We assume validity date ranges. For simple demo, just get the first matching one
            qs = EmissionFactor.objects.filter(
                category=category,
                unit=unit_norm,
                valid_from__lte=period_start
            )
            if sub_category:
                qs = qs.filter(sub_category=sub_category)
            else:
                qs = qs.filter(sub_category__isnull=True)
            
            # If there are multiple, get the most recent valid_from
            factor = qs.order_by('-valid_from').first()
            
            if factor:
                co2e_kg = quantity_norm * factor.factor_kgco2e
                return {
                    'emission_factor': factor.factor_kgco2e,
                    'emission_factor_source': factor.source,
                    'co2e_kg': co2e_kg
                }
                
        # Default fallback
        return {
            'emission_factor': Decimal('0'),
            'emission_factor_source': 'Unknown',
            'co2e_kg': Decimal('0')
        }
    except Exception as e:
        return {
            'emission_factor': Decimal('0'),
            'emission_factor_source': 'Error',
            'co2e_kg': Decimal('0')
        }
