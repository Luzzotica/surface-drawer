"use client";

import { useRef } from "react";
import { TransformWrapper, TransformComponent } from "react-zoom-pan-pinch";
import type { Surface, SheetData } from "@/lib/excel-parser";

// Use inches for CAD accuracy - 1 SVG unit = 1 inch
const UNITS_PER_INCH = 1;
const PADDING = 2; // inches
const ITEM_GAP_X = 4; // inches between surfaces horizontally
const ITEM_GAP_Y = 3; // inches between rows vertically
const MAX_ROW_WIDTH = 600; // inches before wrapping - spread surfaces horizontally
const MAX_DIMENSION = 250; // cap outlier dimensions (e.g. 1112" typos) so one shape doesn't dominate

// Scale factor for display (SVG units to pixels)
const DISPLAY_SCALE = 4;

interface LayoutRect {
  surface: Surface;
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Split text into lines that fit within maxWidth (SVG units) */
function wrapText(
  text: string,
  maxWidth: number,
  fontSize: number,
  charWidthRatio = 0.55,
): string[] {
  const maxCharsPerLine = Math.max(
    5,
    Math.floor(maxWidth / (fontSize * charWidthRatio)),
  );
  const tokens = text.split(/\s*•\s*|\s+/).filter(Boolean);
  if (tokens.length === 0) return [""];
  const lines: string[] = [];
  let currentLine = tokens[0];
  for (let i = 1; i < tokens.length; i++) {
    const next = " • " + tokens[i];
    if (currentLine.length + next.length <= maxCharsPerLine) {
      currentLine += next;
    } else {
      lines.push(currentLine);
      currentLine = tokens[i];
    }
  }
  lines.push(currentLine);
  return lines;
}

function layoutSurfaces(surfaces: Surface[]): {
  rects: LayoutRect[];
  width: number;
  height: number;
} {
  const rects: LayoutRect[] = [];
  let x = PADDING;
  let y = PADDING;
  let rowHeight = 0;
  let maxX = PADDING;

  for (const surface of surfaces) {
    const rawW = surface.length * UNITS_PER_INCH;
    const rawH = surface.width * UNITS_PER_INCH;
    const w = Math.min(rawW, MAX_DIMENSION);
    const h = Math.min(rawH, MAX_DIMENSION);

    if (x + w > MAX_ROW_WIDTH && x > PADDING) {
      x = PADDING;
      y += rowHeight + ITEM_GAP_Y;
      rowHeight = 0;
    }

    rects.push({ surface, x, y, w, h });
    rowHeight = Math.max(rowHeight, h);
    x += w + ITEM_GAP_X;
    maxX = Math.max(maxX, x);
  }

  const totalHeight = y + rowHeight + PADDING;
  const totalWidth = maxX + PADDING;

  return { rects, width: totalWidth, height: totalHeight };
}

export function SurfaceDrawing({ data }: { data: SheetData }) {
  const svgRef = useRef<SVGSVGElement>(null);

  const { rects, width, height } = layoutSurfaces(data.surfaces);

  const handleExportSVG = () => {
    if (!svgRef.current) return;
    const svg = svgRef.current.cloneNode(true) as SVGSVGElement;
    // Set dimensions in inches for CAD compatibility (1 unit = 1 inch)
    svg.setAttribute("width", `${width}in`);
    svg.setAttribute("height", `${height}in`);
    svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
    svg.querySelector("desc")?.remove();
    const desc = document.createElementNS("http://www.w3.org/2000/svg", "desc");
    desc.textContent = `Surface drawing from ${data.sheetName}. 1 unit = 1 inch.`;
    svg.insertBefore(desc, svg.firstChild);
    const svgData = new XMLSerializer().serializeToString(svg);
    const blob = new Blob([svgData], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${data.sheetName.replace(/[^a-z0-9]/gi, "_")}_drawing.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex flex-col h-full gap-3">
      <div className="flex items-center justify-between px-2">
        <h3 className="font-medium text-stone-800 truncate">
          {data.sheetName}
        </h3>
        <button
          onClick={handleExportSVG}
          className="px-4 py-1.5 text-sm font-medium rounded-md bg-amber-600 text-white hover:bg-amber-700 transition-colors"
        >
          Export SVG
        </button>
      </div>
      <div className="flex-1 min-h-0 rounded-lg border border-stone-300 bg-stone-100 overflow-hidden">
        <TransformWrapper
          initialScale={1}
          minScale={0.1}
          maxScale={4}
          centerOnInit
          limitToBounds={false}
        >
          {({ resetTransform }) => (
            <>
              <div className="absolute top-2 left-2 z-10 flex gap-2">
                <button
                  onClick={() => resetTransform()}
                  className="px-2 py-1 text-xs font-medium rounded bg-white/90 border border-stone-300 hover:bg-stone-50"
                >
                  Reset view
                </button>
              </div>
              <TransformComponent
                wrapperStyle={{ width: "100%", height: "100%" }}
                contentStyle={{
                  width: "100%",
                  height: "100%",
                  minHeight: "400px",
                }}
              >
                <svg
                  ref={svgRef}
                  width={width * DISPLAY_SCALE}
                  height={height * DISPLAY_SCALE}
                  viewBox={`0 0 ${width} ${height}`}
                  preserveAspectRatio="xMidYMid meet"
                  className="drop-shadow-sm"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <defs>
                    <filter
                      id="surface-shadow"
                      x="-20%"
                      y="-20%"
                      width="140%"
                      height="140%"
                    >
                      <feDropShadow
                        dx="1"
                        dy="1"
                        stdDeviation="2"
                        floodOpacity="0.2"
                      />
                    </filter>
                  </defs>
                  {rects.map(({ surface, x, y, w, h }, i) => {
                    const label = [
                      surface.room,
                      surface.name,
                      surface.desc,
                      surface.ref,
                    ]
                      .filter(Boolean)
                      .join(" • ");
                    const dimLabel = `${surface.length}" × ${surface.width}"`;

                    const titleFontSize = Math.min(2.5, w / 18, h / 4);
                    const dimFontSize = Math.min(2, w / 25, h / 6);
                    const textPadding = 1;
                    const maxTitleWidth = w - textPadding * 2;
                    const titleLines = wrapText(
                      label || surface.id,
                      maxTitleWidth,
                      titleFontSize,
                    );
                    const lineHeight = 1.15;
                    const titleBlockHeight =
                      titleLines.length * titleFontSize * lineHeight;

                    const textGap = Math.max(0.8, Math.min(2, h / 6));
                    const titleY = y + h / 2 - textGap - titleBlockHeight / 2;
                    const dimY = y + h / 2 + textGap;
                    return (
                      <g key={surface.id} filter="url(#surface-shadow)">
                        <rect
                          x={x}
                          y={y}
                          width={w}
                          height={h}
                          fill="#f5f5f4"
                          stroke="#78716c"
                          strokeWidth={1}
                        />
                        <text
                          x={x + w / 2}
                          y={titleY}
                          textAnchor="middle"
                          dominantBaseline="hanging"
                          className="fill-stone-900"
                          style={{
                            fontSize: titleFontSize,
                            fontFamily: "system-ui, sans-serif",
                            fontWeight: 500,
                          }}
                        >
                          {titleLines.map((line, idx) => (
                            <tspan
                              key={idx}
                              x={x + w / 2}
                              dy={idx === 0 ? 0 : titleFontSize * lineHeight}
                            >
                              {line}
                            </tspan>
                          ))}
                        </text>
                        <text
                          x={x + w / 2}
                          y={dimY}
                          textAnchor="middle"
                          dominantBaseline="middle"
                          className="fill-stone-600"
                          style={{
                            fontSize: dimFontSize,
                            fontFamily: "system-ui, sans-serif",
                          }}
                        >
                          {dimLabel}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </TransformComponent>
            </>
          )}
        </TransformWrapper>
      </div>
    </div>
  );
}
