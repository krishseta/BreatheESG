# Breathe ESG Ingestion Platform - Core Models

This document outlines the core models and their responsibilities.

## 1. Tenant & Users
- **Tenant**: Multi-tenancy isolation. Each customer gets a Tenant record. All data belongs to a Tenant.
- **User**: Extends Django's `AbstractUser`, linked to `Tenant`. Includes roles (ADMIN, ANALYST, AUDITOR).

## 2. Emission Factors
- **EmissionFactor**: Stores standard conversion factors (e.g., liters of diesel to kg CO2e).
- **GridEmissionFactor**: Stores location-based grid factors (e.g., kWh to kg CO2e) per region/grid code.

## 3. Ingestion
- **IngestionJob**: Tracks a single file upload execution. Stores the raw file path, metadata, execution time, and summary statistics (parsed rows, flagged rows, failed rows).

## 4. Records
- **ActivityRecord**: The normalized, auditable single source of truth for an emission event. It stores:
  - Source info (source_type, source_ref)
  - Raw JSON payload for auditability
  - Period (start/end)
  - Raw quantities and units
  - Normalized quantities and units
  - Calculated emissions (co2e_kg) and factor used
  - State/Status (PENDING, FLAGGED, APPROVED, REJECTED, LOCKED)
- **FlaggedIssue**: Represents a business rule violation detected during parsing (e.g., outlier, missing fields, estimation used). Linked to `ActivityRecord`.
- **AuditLog**: Immutable ledger tracking state changes of an `ActivityRecord` (who, what, when, why).
