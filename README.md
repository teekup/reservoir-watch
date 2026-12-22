# BBMB HydroAtlas

High-precision, SVG-first public telemetry and operations visualizer for **all dams and balancing reservoirs under the Bhakra Beas Management Board (BBMB)**, India.

Built with zero runtime dependencies (HTML + Vanilla CSS + ES Modules + bespoke SVG engineering diagrams) — minimal words, maximum visual clarity.

## Covered BBMB Structures (5 Structures · 6 Power Houses · 2,937 MW)

| Code | Structure | Reservoir | River / Link | Height | FRL | Gross Cap. | Power |
| :--- | :--- | :--- | :--- | ---: | ---: | ---: | ---: |
| `BKR` | **Bhakra Dam** | Gobind Sagar | Sutlej | 225.5 m | 1,680 ft | 9.34 BCM | 1,397 MW (L+R) |
| `PNG` | **Pong Dam** | Maharana Pratap Sagar | Beas | 133.0 m | 1,390 ft | 8.57 BCM | 396 MW |
| `PND` | **Pandoh Dam** | Pandoh Lake | Beas → BSL | 76.0 m | 2,874 ft | 41 MCM | Diverts 9,000 cs |
| `BSL` | **Sundernagar Balancing** | BSL Pond | Beas–Sutlej Link | 15.0 m | 2,756 ft | 3.7 MCM | 990 MW (Dehar PH) |
| `NGL` | **Nangal Dam** | Nangal Pond | Sutlej / NHC | 29.0 m | 1,148 ft | 29.6 MCM | 154 MW (GNG+KTL) |

## Interactive SVG Views

- **`CASCADE`** — Animated Sutlej–Beas–BSL hydraulic flow network with speed-scaled river, underground tunnel (`PBT 13.1 km`, `SST 12.3 km`), and `NHC 61 km` flows plus live water-fill dam tanks.
- **`DAMS`** — True architectural SVG cross-sections (straight gravity, zoned earthfill with clay core, rockfill diversion, 26-bay barrage, lined balancing basin) with FRL / MWL / DSL rulers and siltation hatch zones.
- **`BASIN`** — Topographic contour SVG map of Himachal Pradesh & Punjab with projected dam and powerhouse coordinates.
- **`CYCLE`** — Smooth 2026 hydrograph vs. 2025 vs. 10-year average band, paired with monthly inflow/outflow bars.
- **`SHARE`** — SVG Sankey flow ribbon showing water & power allocations to Punjab, Haryana, Rajasthan, Himachal Pradesh, Delhi, and Chandigarh.
- **`OPS`** — Operational transparency suite:
  - **Alert Matrix** — Dynamic threshold alerts (floodgate, quota deficit, NDSA deflection/siltation, surge).
  - **Gate Control Simulator** — Interactive radial Tainter gate cutaway showing phased gate opening (`+1 ft → +2 ft → +3–8 ft → Max Spill`), animated spillway discharge, turbine bypass, and downstream district flood-ripple impact.
  - **BBMB Apparatus** — Visual governance pipeline from Ministry of Power (GoI) → Chandigarh Board HQ → Technical Committee (10-day indent) → 3 Chief Engineer wings & NDSA Safety → SDE Water Regulation Control Room → Canal quotas & district flood alerts.

## Features

- Live **2026 Seasonal Scrubber** (`JAN` → `DEC`) with Play/Pause playback.
- Dual unit switch: **BBMB Native (`ft · TMC · cusecs`)** ↔ **CWC Metric (`m · BCM · m³/s`)**.
- Dark Glacial Observatory & Light Survey Blueprint themes.
- One-click **CSV Data Export** and **Cutaway SVG Download**.

## Run Locally

```bash
npm run dev
# Open http://localhost:4173
```

## Data Sources

Representative 2026 seasonal trajectories and engineering specifications grounded in publicly reported figures from the **Bhakra Beas Management Board (BBMB)**, **Central Water Commission (CWC)**, **National Water Data Portal (NWDP)**, and published 2026 reservoir bulletins. This is an independent visualization project and not an official BBMB portal.
