# CampusAudit OS

**Standardized Campus Resource Audit & Conservation Tracking**

- **Event:** Winter Hackathon ’26
- **Team Name:** Blessing
- **Registration ID:** `HLT-W26-8KWRA`
- **Problem Statement ID:** `HLT-EI-15`

---

## Problem Statement

Colleges often record electricity, water, and waste in separate monthly spreadsheets. This makes it hard to compare rooms fairly, spot hidden waste or avoidable utility penalties, and check whether conservation efforts are actually working.

**Goal:** Build a resource audit workflow that standardizes monthly records, normalizes usage by occupancy or floor area, assigns conservation tasks, and tracks before-and-after changes with clear audit assumptions.

---

## Planned Solution

CampusAudit OS is a local-first web application designed for Indian colleges and institutes to run structured monthly resource audits without requiring expensive IoT hardware on day one.

### Core Workflow We Are Building
1. **Real Campus Mode (Starts at 0) & Isolated Demo Mode:** Real colleges start from a blank workspace; an isolated Demo Mode (with a Reset button) lets reviewers explore sample data safely.
2. **Buildings, Floors & Rooms Builder:** Map campus spaces with occupancy, floor area (m²), a 21-item Indian college appliance catalog, and dropdown usage-frequency templates.
3. **Bill Scanner & Direct Excel/CSV Import:** Upload Electricity Board bills or multi-tab `.xlsx` / `.csv` files to standardize monthly electricity, water, and waste logs.
4. **Fair Normalization:** Compare usage by **Total**, **Per Person**, or **Per m²** across rooms and months.
5. **Waste Diagnosis & Task Assignment:** Automatically flag rooms running above target, water leaks, and low Power Factor (`PF < 0.90`) penalties, with 1-click repair task assignment.
6. **Before-and-After Verification & NAAC Reports:** Track post-fix readings, percentage reductions, and explicit audit assumptions, and export print-ready NAAC Criterion 7 reports.

---

## Tech Stack

- **Framework:** Next.js 14 (App Router), React, TypeScript
- **Styling & Charts:** Tailwind CSS, Recharts, Lucide Icons
- **File Parsing:** SheetJS (`xlsx`) for `.xlsx`/`.xls`/`.csv` spreadsheets
- **Database:** SQLite (`better-sqlite3`) for local-first storage
- **Future Expansion (Phase 2):** REST endpoint (`/api/hardware/ingest`) for live ESP32 sensor feeds post-hackathon

---

## Hackathon Build Checklist

- [x] Repository setup & project documentation
- [ ] Next.js + TypeScript + Tailwind + SQLite project scaffold
- [ ] Real Mode vs. Isolated Demo Mode workspace store
- [ ] Buildings, Floors, Rooms & 21-Appliance catalog with frequency templates
- [ ] Excel/CSV uploader (SheetJS) & Electricity Board bill parser
- [ ] Normalized dashboard charts (`Total` / `Per Person` / `Per m²`) & waste diagnosis
- [ ] Conservation tasks with Before/After verification & audit assumptions
- [ ] Print-ready NAAC Criterion 7 report & JSON backup export

---

## Local Setup (Coming Up Next)

```bash
npm install
npm run dev
