# JusticeLine Africa — Multi-Country Administrative Hierarchy

## Configurable Hierarchy Model

```text
COUNTRY
  └── Level 1: STATE / PROVINCE / REGION
        └── Level 2: LGA / COUNTY / DISTRICT
              └── Level 3: CITY / TOWN / MUNICIPALITY
```

Administrative level names are stored per country in `administrative_level_types`, so Nigeria uses **State → Local Government Area → City / Town**, while Ghana uses **Region → District → Municipality**, without hardcoding Nigeria in application logic.

## Server-Side Territory Enforcement

`TerritoryAccessService` recursively computes descendant division IDs from `administrative_divisions` and enforces:
- **Global Super Admin**: Full access across all countries.
- **Country Admin**: Restricted strictly to assigned `countryId`; blocked (HTTP 403) from other countries.
- **State Admin**: Restricted strictly to assigned State division and its child LGAs/Cities; blocked (HTTP 403) from other States.
- **LGA Admin**: Restricted strictly to assigned LGA and its child Cities; blocked (HTTP 403) from other LGAs.
- **City Coordinator**: Restricted strictly to assigned City division.
