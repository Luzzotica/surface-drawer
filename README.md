# Surface Drawing Export

A Next.js app that converts Excel surface data (countertops, etc.) into CAD-ready drawings with SVG export.

## Features

- **Upload Excel files** – Supports `.xlsx` and `.xls` with sheets containing Length/Width columns
- **Automatic parsing** – Extracts Room, Name, Description, Ref, dimensions from each sheet
- **Interactive drawings** – Pan and zoom around each sheet’s drawing
- **SVG export** – Export drawings in SVG format (1 unit = 1 inch for CAD compatibility)
- **Per-sheet views** – Each sheet becomes its own drawing; switch between sheets in the sidebar

## Getting started

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000), then upload an Excel file (e.g. from the parent `kent` folder).

## Excel format

Sheets should include columns such as:

- **#** or **Room** – Room number (e.g. 01-7134)
- **Name** – Location name (e.g. lounge, receiving)
- **Desc.** – Description (e.g. south, north)
- **Ref.** – Reference code (e.g. b5/a401d)
- **Length** – Length in inches
- **Width** – Width in inches

Sheets without both Length and Width columns are skipped.

## DXF export

DXF support can be added later using your existing DXF code. The `Surface` type and layout logic in `src/lib/excel-parser.ts` and `SurfaceDrawing.tsx` are set up for reuse.
