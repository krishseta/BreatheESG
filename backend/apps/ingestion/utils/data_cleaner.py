import re
from datetime import datetime
from decimal import Decimal
from dateutil import parser
import pandas as pd

def clean_string(str_val):
    if pd.isna(str_val):
        return None
    val = str(str_val).strip()
    if not val or val.lower() == 'nan':
        return None
    return val

def parse_flexible_date(date_str):
    """
    Tries to parse a flexible date string using dateutil.parser.
    Returns a datetime.date object or None.
    """
    val = clean_string(date_str)
    if not val:
        return None
        
    try:
        # First try assuming standard day-first (e.g., European formats)
        dt = parser.parse(val, dayfirst=True)
        return dt.date()
    except (ValueError, TypeError, OverflowError):
        pass
        
    try:
        # Fallback to year-first or month-first
        dt = parser.parse(val, dayfirst=False)
        return dt.date()
    except (ValueError, TypeError, OverflowError):
        return None

def clean_numeric(val_str):
    """
    Strips non-numeric formatting characters and safely converts to Decimal.
    Handles both US formats (1,200.50) and European formats (1.200,50).
    """
    val = clean_string(val_str)
    if not val:
        return None
        
    # Strip everything except digits, comma, dot, and minus
    val = re.sub(r'[^\d\.\,\-]', '', val)
    if not val:
        return None
        
    # Heuristic for European vs US format
    # If the string contains both dot and comma
    if '.' in val and ',' in val:
        if val.rfind(',') > val.rfind('.'):
            # European format: 1.200,50
            val = val.replace('.', '').replace(',', '.')
        else:
            # US format: 1,200.50
            val = val.replace(',', '')
    elif ',' in val:
        # If there's only a comma, see if it has 3 decimal places (thousands separator)
        # 1,200 vs 1,2 (could be European)
        parts = val.split(',')
        if len(parts) == 2 and len(parts[1]) != 3:
            # European: 1200,50 -> 1200.50
            val = val.replace(',', '.')
        elif len(parts) > 2 or (len(parts) == 2 and len(parts[1]) == 3):
            # US thousands separator: 1,200 -> 1200
            val = val.replace(',', '')
            
    try:
        return Decimal(val)
    except Exception:
        return None
