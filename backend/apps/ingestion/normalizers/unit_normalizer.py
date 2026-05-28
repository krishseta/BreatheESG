from decimal import Decimal

# Density lookup: fuel_type -> kg/L
# Used for converting KG-based measurements to liters
FUEL_DENSITY_KG_PER_L = {
    'Diesel': Decimal('0.845'),
    'Heavy Fuel Oil': Decimal('0.950'),
    'LPG': Decimal('0.510'),
    'Petrol': Decimal('0.755'),
}


def normalize_unit(quantity, from_unit, fuel_type=None):
    """
    Normalizes a (quantity, unit) pair to canonical units.
    
    Canonical units:
      - L        (liters, for liquid fuels)
      - m3       (cubic meters, for gas)
      - kWh      (kilowatt-hours, for electricity)
      - km       (kilometers, for distance)
      - room-night (for hotel stays)
    
    Returns: (normalized_quantity, canonical_unit, extra_flags)
    extra_flags is a list of flag dicts to append to the record.
    """
    extra_flags = []

    if quantity is None:
        pass  # still normalize the unit string

    if not from_unit or str(from_unit).strip().lower() in ['nan', 'none', '']:
        return quantity, 'Unknown', extra_flags

    from_unit = str(from_unit).strip()
    from_unit_lower = from_unit.lower()

    # --- Liquid volume ---
    if from_unit_lower in ['l', 'liters', 'litre', 'litres', 'lit']:
        return quantity, 'L', extra_flags
    elif from_unit_lower in ['ml', 'milliliters']:
        q = quantity / 1000 if quantity is not None else None
        return q, 'L', extra_flags
    elif from_unit_lower in ['gal', 'gallons', 'gallon']:
        q = quantity * Decimal('3.78541') if quantity is not None else None
        return q, 'L', extra_flags

    # --- Mass (requires density conversion for fuels) ---
    elif from_unit_lower in ['kg', 'kilograms', 'kilogram']:
        if quantity is not None and fuel_type and fuel_type in FUEL_DENSITY_KG_PER_L:
            density = FUEL_DENSITY_KG_PER_L[fuel_type]
            q = quantity / density
            extra_flags.append({
                'issue_type': 'DENSITY_ASSUMPTION',
                'message': f"Converted {quantity} KG to {q:.4f} L using density {density} kg/L for {fuel_type}."
            })
            return q, 'L', extra_flags
        elif quantity is not None:
            # No density info — can't convert, keep as KG
            extra_flags.append({
                'issue_type': 'DENSITY_ASSUMPTION',
                'message': f"Cannot convert KG to L — unknown fuel type '{fuel_type}'. Kept as KG."
            })
            return quantity, 'KG', extra_flags
        return quantity, 'KG', extra_flags
    elif from_unit_lower in ['t', 'to', 'tonne', 'tonnes', 'metric tonne']:
        # 1 tonne = 1000 kg, then density-convert
        q_kg = quantity * 1000 if quantity is not None else None
        if q_kg is not None and fuel_type and fuel_type in FUEL_DENSITY_KG_PER_L:
            density = FUEL_DENSITY_KG_PER_L[fuel_type]
            q_l = q_kg / density
            extra_flags.append({
                'issue_type': 'DENSITY_ASSUMPTION',
                'message': f"Converted {quantity} T to {q_l:.4f} L via {q_kg} KG using density {density} kg/L for {fuel_type}."
            })
            return q_l, 'L', extra_flags
        elif q_kg is not None:
            extra_flags.append({
                'issue_type': 'DENSITY_ASSUMPTION',
                'message': f"Cannot convert T to L — unknown fuel type '{fuel_type}'. Converted to KG."
            })
            return q_kg, 'KG', extra_flags
        return q_kg, 'KG', extra_flags

    # --- Electricity ---
    elif from_unit_lower in ['kwh']:
        return quantity, 'kWh', extra_flags
    elif from_unit_lower in ['mwh']:
        q = quantity * 1000 if quantity is not None else None
        return q, 'kWh', extra_flags
    elif from_unit_lower in ['gj', 'gigajoule', 'gigajoules']:
        # 1 GJ = 277.778 kWh
        q = quantity * Decimal('277.778') if quantity is not None else None
        return q, 'kWh', extra_flags
    elif from_unit_lower in ['kj']:
        q = quantity / 3600 if quantity is not None else None
        return q, 'kWh', extra_flags

    # --- Distance ---
    elif from_unit_lower in ['km', 'kilometers', 'kilometres']:
        return quantity, 'km', extra_flags
    elif from_unit_lower in ['mi', 'miles', 'mile']:
        q = quantity * Decimal('1.60934') if quantity is not None else None
        return q, 'km', extra_flags

    # --- Gas volume ---
    elif from_unit_lower in ['m3', 'cubic meters', 'm^3']:
        return quantity, 'm3', extra_flags

    # --- Hotel ---
    elif from_unit_lower in ['room-night', 'room-nights', 'nights', 'night']:
        return quantity, 'room-night', extra_flags

    else:
        # Unknown unit — pass through
        return quantity, from_unit, extra_flags
