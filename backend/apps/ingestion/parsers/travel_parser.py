import pandas as pd
from decimal import Decimal
from geopy.distance import geodesic
import json
import os
from apps.ingestion.utils.data_cleaner import parse_flexible_date, clean_numeric, clean_string


# Fuzzy mapping from messy expense types to canonical trip types
EXPENSE_TYPE_MAP = {
    'airfare': 'flight', 'air travel': 'flight', 'flight': 'flight',
    'business flight': 'flight', 'air fare': 'flight',
    'hotel': 'hotel', 'lodging': 'hotel', 'accommodation': 'hotel',
    'car rental': 'car', 'ground transport': 'car', 'taxi': 'car',
    'uber': 'car', 'ola': 'car', 'car': 'car', 'rideshare': 'car',
}


def _resolve_trip_type(row):
    """
    Resolves the canonical trip type from either 'Trip Type' or 'Expense Type' columns.
    Supports fuzzy matching via EXPENSE_TYPE_MAP.
    """
    # Try Expense Type first (Concur format), then Trip Type (legacy)
    for col in ['Expense Type', 'Trip Type']:
        raw = clean_string(row.get(col))
        if raw:
            key = raw.lower().strip()
            if key in EXPENSE_TYPE_MAP:
                return EXPENSE_TYPE_MAP[key]
            # Partial match fallback
            for alias, canonical in EXPENSE_TYPE_MAP.items():
                if alias in key or key in alias:
                    return canonical
            return key  # unrecognized — return as-is
    return None


def _resolve_date(row, *col_names):
    """Try multiple column names for a date field."""
    for col in col_names:
        raw = clean_string(row.get(col))
        if raw:
            d = parse_flexible_date(raw)
            if d:
                return d, raw
            return None, raw  # had a value but couldn't parse
    return None, None


def parse_travel(file_path):
    """
    Parses Concur Analytics / Navan travel CSV export.
    Handles flexible column names, expense type aliases, haversine distance calculation,
    and robust date/numeric parsing.
    """
    df = pd.read_csv(file_path, dtype=str, on_bad_lines='skip')
    df.columns = [c.strip() for c in df.columns]

    airports_path = os.path.join(os.path.dirname(__file__), 'airports.json')
    with open(airports_path, 'r') as f:
        airports = json.load(f)

    records = []

    for _, row in df.iterrows():
        raw_payload = row.dropna().to_dict()
        extra_flags = []

        trip_type = _resolve_trip_type(row)
        if not trip_type:
            extra_flags.append({
                'issue_type': 'MISSING_FIELD',
                'message': "Could not determine trip type from row."
            })

        # --- Dates ---
        start_date, raw_start = _resolve_date(row, 'Transaction Date', 'Departure Date')
        if not start_date and raw_start:
            extra_flags.append({
                'issue_type': 'DATE_PARSE_ERROR',
                'message': f"Could not parse date '{raw_start}'."
            })

        end_date, raw_end = _resolve_date(row, 'Return Date')
        if not end_date and raw_end:
            extra_flags.append({
                'issue_type': 'DATE_PARSE_ERROR',
                'message': f"Could not parse Return Date '{raw_end}'."
            })
        if not end_date:
            end_date = start_date

        # --- Distance ---
        quantity = None
        unit = None
        category = None

        dist_raw = clean_string(row.get('Distance (km)'))
        if dist_raw:
            distance_qty = clean_numeric(dist_raw)
            if distance_qty is not None:
                quantity = distance_qty
            else:
                extra_flags.append({
                    'issue_type': 'INVALID_NUMERIC',
                    'message': f"Could not parse Distance '{dist_raw}'."
                })

        # --- Flight ---
        if trip_type == 'flight':
            category = 'Business Travel - Flight'
            unit = 'km'

            if not quantity or quantity <= 0:
                # Attempt haversine from IATA codes
                orig = clean_string(row.get('Origin'))
                dest = clean_string(row.get('Destination'))
                if orig and dest and orig in airports and dest in airports:
                    pt1 = (airports[orig]['lat'], airports[orig]['lon'])
                    pt2 = (airports[dest]['lat'], airports[dest]['lon'])
                    dist = geodesic(pt1, pt2).kilometers
                    quantity = Decimal(str(round(dist, 2)))
                    extra_flags.append({
                        'issue_type': 'DISTANCE_ESTIMATED',
                        'message': f"Distance {orig}→{dest} calculated via Haversine: {quantity} km."
                    })
                elif orig or dest:
                    quantity = Decimal('0')
                    code = orig or dest
                    missing = dest if orig else orig
                    extra_flags.append({
                        'issue_type': 'DISTANCE_ESTIMATED',
                        'message': f"Airport code '{missing or 'unknown'}' not found. Distance set to 0."
                    })
                else:
                    quantity = Decimal('0')
                    extra_flags.append({
                        'issue_type': 'MISSING_FIELD',
                        'message': "No distance or IATA codes provided for flight."
                    })

        # --- Hotel ---
        elif trip_type == 'hotel':
            category = 'Business Travel - Hotel'
            unit = 'room-night'
            nights_raw = clean_string(row.get('Nights') or row.get('Hotel Nights'))
            if nights_raw:
                nights_qty = clean_numeric(nights_raw)
                if nights_qty is not None:
                    quantity = nights_qty
                else:
                    extra_flags.append({
                        'issue_type': 'INVALID_NUMERIC',
                        'message': f"Could not parse Nights '{nights_raw}'."
                    })

        # --- Car / Ground Transport ---
        elif trip_type == 'car':
            category = 'Business Travel - Car'
            unit = 'km'
            if not quantity or quantity <= 0:
                dist_raw_car = clean_string(row.get('Distance (km)'))
                if dist_raw_car:
                    car_dist = clean_numeric(dist_raw_car)
                    if car_dist is not None:
                        quantity = car_dist
                if not quantity or quantity <= 0:
                    quantity = Decimal('0')
                    extra_flags.append({
                        'issue_type': 'MISSING_FIELD',
                        'message': "Car/ground transport distance missing, set to 0."
                    })

        # --- Cabin class ---
        cabin_class = clean_string(row.get('Cabin Class'))
        if not cabin_class and trip_type == 'flight':
            cabin_class = 'Economy'
            extra_flags.append({
                'issue_type': 'MISSING_FIELD',
                'message': "Missing cabin class, defaulted to Economy."
            })

        # --- Other fields ---
        orig_iata = clean_string(row.get('Origin'))
        dest_iata = clean_string(row.get('Destination'))
        email = clean_string(row.get('Employee Email') or row.get('Traveler Email'))
        trip_id = clean_string(row.get('Report ID') or row.get('Trip ID'))

        record = {
            'source_type': 'TRAVEL',
            'source_ref': trip_id,
            'raw_payload': raw_payload,
            'scope': 3,
            'category': category,
            'period_start': start_date,
            'period_end': end_date,
            'quantity': quantity,
            'unit': unit,
            'traveler_email': email,
            'origin_iata': orig_iata,
            'destination_iata': dest_iata,
            'cabin_class': cabin_class,
            'travel_mode': trip_type.capitalize() if trip_type else None,
            '_extra_flags': extra_flags,
        }
        records.append(record)

    return records
