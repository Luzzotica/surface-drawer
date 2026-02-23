import * as XLSX from "xlsx";

export interface Surface {
  id: string;
  room: string;
  name: string;
  desc: string;
  ref: string;
  qty: number;
  length: number; // inches
  width: number; // inches
  splash: string;
  rowIndex: number;
}

export interface SheetData {
  sheetName: string;
  surfaces: Surface[];
  headerRowIndex: number;
}

function parseNum(val: unknown): number {
  if (typeof val === "number" && !isNaN(val)) return val;
  if (typeof val === "string") {
    const n = parseFloat(val.replace(/[^\d.-]/g, ""));
    return isNaN(n) ? 0 : n;
  }
  return 0;
}

function findHeaderRow(data: unknown[][]): number {
  for (let r = 0; r < Math.min(50, data.length); r++) {
    const row = data[r];
    if (!row) continue;
    const rowLower = row.map((c) => String(c ?? "").toLowerCase());
    const lengthIdx = rowLower.findIndex((c) => c.includes("length"));
    const widthIdx = rowLower.findIndex((c) => c.includes("width"));
    if (lengthIdx >= 0 && widthIdx >= 0 && lengthIdx !== widthIdx) {
      return r;
    }
  }
  return -1;
}

function getColumnIndices(headerRow: unknown[]): Record<string, number> {
  const indices: Record<string, number> = {};
  const lower = headerRow.map((c) => String(c ?? "").toLowerCase());
  const mappings: { key: string; search: string }[] = [
    { key: "room", search: "#" },
    { key: "roomAlt", search: "room" },
    { key: "name", search: "name" },
    { key: "desc", search: "desc" },
    { key: "ref", search: "ref." },
    { key: "refAlt", search: "ref" },
    { key: "qty", search: "qty" },
    { key: "len", search: "length" },
    { key: "wid", search: "width" },
    { key: "splash", search: "splash" },
  ];
  for (const { key, search } of mappings) {
    const idx = lower.findIndex((c) => {
      const t = c.trim().replace(/\.$/, "");
      return t === search || (search.length > 1 && c.includes(search));
    });
    if (idx >= 0) indices[key] = idx;
  }
  return indices;
}

export function parseExcelFile(buffer: ArrayBuffer): SheetData[] {
  const workbook = XLSX.read(buffer, { type: "array" });
  const results: SheetData[] = [];

  for (const sheetName of workbook.SheetNames) {
    // Skip Recap, OUTPUT, Disclaimer - they typically don't have surface data
    const skip =
      /^recap$/i.test(sheetName) ||
      /^output$/i.test(sheetName) ||
      /^disclaimer$/i.test(sheetName);
    if (skip) continue;

    const worksheet = workbook.Sheets[sheetName];
    const data: unknown[][] = XLSX.utils.sheet_to_json(worksheet, {
      header: 1,
      defval: "",
      raw: false,
    });

    const headerRowIdx = findHeaderRow(data);
    if (headerRowIdx < 0) continue;

    const headerRow = data[headerRowIdx] as unknown[];
    const cols = getColumnIndices(headerRow);

    // Determine column indices - try named first, then fallback to known positions
    const roomCol = cols.room ?? cols.roomAlt ?? 2;
    const nameCol = cols.name ?? 3;
    const descCol = cols.desc ?? 4;
    const refCol = cols.ref ?? cols.refAlt ?? 5;
    const qtyCol = cols.qty ?? 6;
    const lengthCol = cols.len ?? 7;
    const widthCol = cols.wid ?? 8;
    const splashCol = cols.splash ?? 9;

    const surfaces: Surface[] = [];
    let lastRoom = "";
    let lastName = "";
    let surfaceId = 0;

    for (let r = headerRowIdx + 1; r < data.length; r++) {
      const row = data[r] as unknown[];
      if (!row || row.length < Math.max(lengthCol, widthCol) + 1) continue;

      const length = parseNum(row[lengthCol]);
      const width = parseNum(row[widthCol]);

      if (length <= 0 || width <= 0) continue;

      const roomVal = String(row[roomCol] ?? "").trim();
      const nameVal = String(row[nameCol] ?? "").trim();
      const room = roomVal || lastRoom;
      const name = nameVal || lastName;
      lastRoom = room;
      lastName = name;

      const desc = String(row[descCol] ?? "").trim();
      const ref = String(row[refCol] ?? "").trim();
      const qty = parseNum(row[qtyCol]) || 1;
      const splash = String(row[splashCol] ?? "").trim();

      surfaces.push({
        id: `${sheetName}-${r}-${++surfaceId}`,
        room,
        name,
        desc,
        ref,
        qty,
        length,
        width,
        splash,
        rowIndex: r,
      });
    }

    if (surfaces.length > 0) {
      results.push({
        sheetName,
        surfaces,
        headerRowIndex: headerRowIdx,
      });
    }
  }

  return results;
}
