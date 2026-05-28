import pandas as pd
from decimal import Decimal
import re
from apps.ingestion.utils.data_cleaner import parse_flexible_date, clean_numeric, clean_string


def parse_utility(file_path):
    """
    Parses utility portal CSV export (Indian utility format).
    Handles:
      - Dedicated 'Unit' column (kWh, MWh) alongside header-embedded units
      - Opening/Closing reading cross-check validation
      - Mixed date formats (DD/MM/YYYY, YYYY-MM-DD)
      - Estimated vs Actual read type flagging
    """
    df = pd.read_csv(file_path, dtype=str, on_bad_lines='skip')
    # Strip whitespace from column names
    df.columns = [c.strip() for c in df.columns]

    records = []

    for _, row in df.iterrows():
        raw_payload = row.dropna().to_dict()
        extra_flags = []

        # --- Find quantity and unit ---
        quantity = None
        unit = None

        # Strategy 1: Look for a dedicated 'Unit' column
        dedicated_unit = clean_string(row.get('Unit'))

        # Strategy 2: Find a consumption column (may have unit in header)
        for col in df.columns:
            col_lower = col.lower()
            if 'consumption' in col_lower or 'used' in col_lower or 'energy' in col_lower:
                raw_qty = clean_string(row[col])
                if raw_qty:
                    quantity = clean_numeric(raw_qty)
                    if quantity is None:
                        extra_flags.append({
                            'issue_type': 'INVALID_NUMERIC',
                            'message': f"Could not parse Consumption '{raw_qty}'."
                        })

                # Extract unit from header if no dedicated column
                if not dedicated_unit:
                    m = re.search(r'\((.*?)\)', col)
                    if m:
                        dedicated_unit = m.group(1)
                    elif 'kwh' in col_lower:
                        dedicated_unit = 'kWh'
                    elif 'mwh' in col_lower:
                        dedicated_unit = 'MWh'
                break

        unit = dedicated_unit

        # --- Parse dates ---
        start_date = None
        end_date = None

        raw_start = clean_string(row.get('Billing Period Start'))
        if raw_start:
            start_date = parse_flexible_date(raw_start)

        raw_end = clean_string(row.get('Billing Period End'))
        if raw_end:
            end_date = parse_flexible_date(raw_end)

        if not start_date or not end_date:
            extra_flags.append({
                'issue_type': 'DATE_PARSE_ERROR',
                'message': f"Could not parse dates: Start '{raw_start}', End '{raw_end}'."
            })

        # --- Opening / Closing reading cross-check ---
        opening_raw = clean_string(row.get('Opening Reading'))
        closing_raw = clean_string(row.get('Closing Reading'))
        if opening_raw and closing_raw and quantity is not None:
            opening = clean_numeric(opening_raw)
            closing = clean_numeric(closing_raw)
            if opening is not None and closing is not None:
                expected = closing - opening
                if expected != quantity:
                    extra_flags.append({
                        'issue_type': 'READING_MISMATCH',
                        'message': f"Consumption {quantity} ≠ Closing {closing} − Opening {opening} = {expected}."
                    })

        # --- Estimated read flagging ---
        read_type = clean_string(row.get('Read Type'))
        if read_type and 'estimated' in read_type.lower():
            extra_flags.append({
                'issue_type': 'OUTLIER',
                'message': "Estimated meter read — verify when actuals available."
            })

        # --- Other fields ---
        meter_id = clean_string(row.get('Meter ID'))
        tariff = clean_string(row.get('Tariff Code'))

        record = {
            'source_type': 'UTILITY',
            'source_ref': meter_id,
            'raw_payload': raw_payload,
            'scope': 2,
            'category': 'Purchased Electricity',
            'period_start': start_date,
            'period_end': end_date,
            'quantity': quantity,
            'unit': unit,
            'meter_id': meter_id,
            'tariff_code': tariff,
            '_extra_flags': extra_flags,
        }
        records.append(record)

    return records
