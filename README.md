# CampusAudit OS — Campus Resource Audit & Conservation Engine

**Hackathon Track:** HLT-EI-15 / Track 3

A software-first Next.js App Router + SQLite (`better-sqlite3`) system for Indian campus utility auditing and conservation tracking. It turns existing campus records—electricity bills, diesel logs, solar sheets, water tankers, WhatsApp ground-staff notes, and legacy Excel/CSV files—into structured anomaly detection, before/after M&V proof, and NAAC Criterion 7 evidence packs.

## Quick Start (Local Laptop or College Server)

```bash
npm install
npm run seed
npm run dev
```

Open `http://localhost:3000`.

## Deployment Note

SQLite (`data/campus_audit.db`) uses WAL mode and requires a persistent disk. Run locally, on a College Linux Server, or on Render / Railway with a persistent volume. Do **not** deploy SQLite on Vercel serverless functions.

## Access Modes

- `AUTH_MODE=demo` (default): Zero-login sandbox for hackathons and live demos.
- `AUTH_MODE=roles`: Role-gated mode (`STAFF`, `ESTATE_OFFICER`, `IQAC_COORDINATOR`, `TRUSTEE`).

## Data Provenance

- **Demo Mode** uses 100% synthetic sample campus data (flagged with `[DEMO DATA]` badges in the UI and `is_synthetic=true` in CSV exports) created purely to demonstrate audit workflows.
- **Real Campus Mode** starts completely empty at `0` with a 3-step onboarding guide and stores only user-entered bills, rooms, inspection logs, and Excel/CSV imports locally in SQLite.

## AI Assistance & Reused Components Disclosure

- **AI Assistance:** AI coding assistants (including Gemini/Antigravity) were used during development to scaffold boilerplate Next.js pages, UI components, and CSV export helpers. All audit formulas, baseline-freezing logic, 3-way anomaly detection thresholds, M&V calculations, and compliance disclosures were reviewed, tested, and verified by the team.
- **Reused Open-Source Components:** Built with Next.js 14 (App Router), React, TypeScript, Tailwind CSS, Recharts, Lucide React, `better-sqlite3`, and SheetJS (`xlsx`). All domain math, 3-way anomaly detection, baseline freezing, and M&V logic are custom-written for CampusAudit OS.

## Included Pages

1. `/` — Campus Overview (KPIs, 3-resource trend chart, Raw vs Fair Normalized switch, total-only fallback toggle, 3-step Real Campus onboarding, real-time Campus Calendar Adjustments)
2. `/rooms` — Rooms, Buildings & Appliance Builder (with inline `m²` and `people` units)
3. `/bills` — Bills, Solar, DG Run Hours, STP/Rainwater (Tanker Displacement %), Waste Disposal Route & Excel/CSV Upload
4. `/tasks` — Repairs, Before/After M&V Proof (`VERIFIED (self-reported)`), 3-state water leak confirmation (`Probable loss` / `Leak likely fixed` / `Cause unresolved`), Physical Inspection & Leak Incident Log, WhatsApp Log
5. `/reports` — Print-Ready M&V Reports, NAAC Criterion 7 Pack & 5-file Raw Audit CSV Export
6. `/methodology` — Plain-English Formulas (`Supply LPCD`, `Dry Waste Share`, `kg/person/day`, multiple baseline agreement), BEE / IS 1172 / CPHEEO / CPCB Standards, Live 100-Month Noise Test & Disclosures

## Audit Logic & Input Safeguards

- **Real-Time Date Awareness (`lib/dateUtils.ts`):** Billing, calendar adjustments, and month-day caps automatically default to the current real-time month/year (including leap years).
- **Clean Numeric Inputs:** Global CSS hides browser up/down spinner arrows on all numeric inputs so users rely on placeholders and explicit units.
- **Water & Waste Accuracy:** Water intensity is labeled `Supply LPCD` (tank input), STP/rainwater vs. tanker is labeled `Tanker Displacement %`, dry vs. wet fraction is labeled `Dry Waste Share`, and anomaly checks distinguish total generation spikes from wet/dry composition shifts.
