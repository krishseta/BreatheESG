import pandas as pd
import json
from decimal import Decimal
import os
from apps.ingestion.utils.data_cleaner import parse_flexible_date, clean_numeric, clean_string


def parse_sap(file_path):
    """
    Parses SAP MB51 flat file export (pipe-delimited).
    Handles German column headers, German-locale decimals, and trailing whitespace.
    """
    # Load plant lookup
    plant_lookup_path = os.path.join(
        os.path.dirname(__file__), '..', '..', 'emission_factors', 'fixtures', 'plant_lookup.json'
    )
    with open(plant_lookup_path, 'r', encoding='utf-8') as f:
        plant_lookup = json.load(f)

    df = pd.read_csv(file_path, sep='|', dtype=str, on_bad_lines='skip', encoding='utf-8')

    # Strip whitespace from column names and all cell values (SAP ALV pads with spaces)
    df.columns = [c.strip() for c in df.columns]
    for col in df.columns:
        df[col] = df[col].apply(lambda x: x.strip() if isinstance(x, str) else x)

    # Flexible column mapping: support both German and English headers
    COLUMN_MAP = {
        # German (MB51 export)
        'Mandt': 'client', 'BuKrs': 'company_code', 'Werk': 'plant_code',
        'Material': 'material_number', 'Materialkurztext': 'material_description',
        'Menge': 'quantity_raw', 'ME': 'unit_raw', 'Buchungsdatum': 'doc_date',
        'Bwart': 'movement_type', 'Bestellnr.': 'order_number', 'Kostenstelle': 'cost_center',
        # English (legacy/custom export)
        'MANDT': 'client', 'BUKRS': 'company_code', 'WERKS': 'plant_code',
        'MATNR': 'material_number', 'MAKTX': 'material_description',
        'MENGE': 'quantity_raw', 'MEINS': 'unit_raw', 'BLDAT': 'doc_date',
        'BWART': 'movement_type', 'AUFNR': 'order_number',
    }
    # Only rename columns that exist in the dataframe
    rename_map = {k: v for k, v in COLUMN_MAP.items() if k in df.columns}
    df.rename(columns=rename_map, inplace=True)

    FUEL_MAP = {
        'DIESEL': ('Diesel', 1),
        'PETROL': ('Petrol', 1),
        'ERDGAS': ('Natural Gas', 1),
        'NGAS': ('Natural Gas', 1),
        'HFO': ('Heavy Fuel Oil', 1),
        'LPG': ('LPG', 1),
    }

    records = []

    for _, row in df.iterrows():
        raw_payload = row.dropna().to_dict()
        extra_flags = []

        # --- Parse date ---
        doc_date = parse_flexible_date(row.get('doc_date'))
        raw_date = clean_string(row.get('doc_date'))
        if not doc_date and raw_date:
            extra_flags.append({
                'issue_type': 'DATE_PARSE_ERROR',
                'message': f"Could not parse date '{raw_date}'."
            })

        # --- Parse quantity (German locale: 1.200,500 = 1200.5) ---
        quantity = clean_numeric(row.get('quantity_raw'))
        raw_qty = clean_string(row.get('quantity_raw'))
        if quantity is None and raw_qty:
            extra_flags.append({
                'issue_type': 'INVALID_NUMERIC',
                'message': f"Could not parse quantity '{raw_qty}'."
            })

        # --- Plant code resolution ---
        plant_code = clean_string(row.get('plant_code'))
        site_name = None
        if plant_code:
            site_name = plant_lookup.get(plant_code)
            if not site_name:
                extra_flags.append({
                    'issue_type': 'UNRESOLVED_CODE',
                    'message': f"Plant code '{plant_code}' not found in lookup."
                })
                site_name = plant_code  # fallback to raw code

        # --- Fuel type from material number prefix ---
        matnr = clean_string(row.get('material_number'))
        fuel_type = None
        scope = None
        if matnr:
            matched = False
            for prefix, (ft, scp) in FUEL_MAP.items():
                if matnr.upper().startswith(prefix):
                    fuel_type = ft
                    scope = scp
                    matched = True
                    break
            if not matched:
                extra_flags.append({
                    'issue_type': 'MISSING_FIELD',
                    'message': f"Material '{matnr}' does not match any known fuel prefix."
                })

        # --- Unit ---
        unit = clean_string(row.get('unit_raw'))

        # --- Order number / source ref ---
        order_num = clean_string(row.get('order_number'))

        record = {
            'source_type': 'SAP',
            'source_ref': order_num,
            'raw_payload': raw_payload,
            'scope': scope,
            'category': 'Fuel Combustion',
            'period_start': doc_date,
            'period_end': doc_date,
            'quantity': quantity,
            'unit': unit,
            'site_name': site_name,
            'fuel_type': fuel_type,
            '_extra_flags': extra_flags,
        }
        records.append(record)

    return records
