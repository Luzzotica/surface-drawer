"use client";

import { useState, useCallback } from "react";
import { parseExcelFile, type SheetData } from "@/lib/excel-parser";
import { SurfaceDrawing } from "@/components/SurfaceDrawing";

export default function Home() {
  const [sheets, setSheets] = useState<SheetData[]>([]);
  const [selectedSheet, setSelectedSheet] = useState<number>(0);
  const [error, setError] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);

  const handleFileChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;

      setError(null);
      setFileName(file.name);

      const reader = new FileReader();
      reader.onload = (event) => {
        try {
          const buffer = event.target?.result;
          if (!buffer || !(buffer instanceof ArrayBuffer)) {
            throw new Error("Failed to read file");
          }
          const parsed = parseExcelFile(buffer);
          if (parsed.length === 0) {
            setError(
              "No surface data found in this file. Make sure sheets have Length and Width columns.",
            );
            setSheets([]);
            return;
          }
          setSheets(parsed);
          setSelectedSheet(0);
        } catch (err) {
          setError(
            err instanceof Error ? err.message : "Failed to parse Excel file",
          );
          setSheets([]);
        }
      };
      reader.readAsArrayBuffer(file);
    },
    [],
  );

  return (
    <div className="min-h-screen bg-stone-50">
      <header className="border-b border-stone-200 bg-white px-6 py-4">
        <h1 className="text-xl font-semibold text-stone-900">
          Surface Drawing Export
        </h1>
        <p className="mt-1 text-sm text-stone-500">
          Upload an Excel file to generate CAD-ready drawings from surface data
        </p>
      </header>

      <main className="p-6">
        <div className="mb-6">
          <label className="block">
            <span className="sr-only">Choose Excel file</span>
            <input
              type="file"
              accept=".xlsx,.xls"
              onChange={handleFileChange}
              className="block w-full text-sm text-stone-600 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-medium file:bg-amber-100 file:text-amber-800 hover:file:bg-amber-200"
            />
          </label>
          {fileName && (
            <p className="mt-2 text-sm text-stone-500">Loaded: {fileName}</p>
          )}
          {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
        </div>

        {sheets.length > 0 && (
          <div className="flex flex-col lg:flex-row gap-6">
            <aside className="lg:w-56 flex-shrink-0">
              <h2 className="text-sm font-medium text-stone-700 mb-2">
                Sheets
              </h2>
              <nav className="flex flex-col gap-1">
                {sheets.map((sheet, i) => (
                  <button
                    key={sheet.sheetName}
                    onClick={() => setSelectedSheet(i)}
                    className={`px-3 py-2 text-left text-sm rounded-lg transition-colors ${
                      selectedSheet === i
                        ? "bg-amber-100 text-amber-900 font-medium"
                        : "hover:bg-stone-200 text-stone-700"
                    }`}
                  >
                    {sheet.sheetName}
                    <span className="block text-xs opacity-75">
                      {sheet.surfaces.length} surfaces
                    </span>
                  </button>
                ))}
              </nav>
            </aside>

            <section className="flex-1 min-h-[500px]">
              <SurfaceDrawing data={sheets[selectedSheet]} />
            </section>
          </div>
        )}

        {sheets.length === 0 && !error && (
          <div className="rounded-xl border-2 border-dashed border-stone-300 bg-stone-100/50 p-16 text-center">
            <p className="text-stone-500">
              Upload an Excel file to get started. Supported files should have
              sheets with Length and Width columns.
            </p>
            <p className="mt-2 text-sm text-stone-400">
              Drag & drop or click the file input above
            </p>
          </div>
        )}
      </main>
    </div>
  );
}
