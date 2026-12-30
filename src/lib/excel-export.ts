import ExcelJS from "exceljs";

export interface ExcelColumnDef {
  header: string;
  key: string;
  width?: number;
  minWidth?: number;
  maxWidth?: number;
  align?: "left" | "center" | "right";
  type?: "text" | "number" | "currency" | "link";
  linkLabel?: string;
}

export interface ExcelSummaryRow {
  label: string;
  values: Record<string, string | number | { formula: string; result?: number }>;
  highlight?: "total" | "balance" | "info";
}

export interface ExportStyledExcelOptions {
  filename: string;
  sheetName: string;
  title: string;
  subtitle?: string;
  filterInfo?: string;
  columns: ExcelColumnDef[];
  rows: Record<string, string | number | null | undefined>[];
  summaryRows?: ExcelSummaryRow[];
  statusColumnKeys?: string[];
}

const NAVY_HEX = "002B54";
const GOLD_HEX = "B58A1E";
const HEADER_TEXT_HEX = "FFFFFF";
const ZEBRA_HEX = "F8FAFC";
const BORDER_HEX = "CBD5E1";
const SUBTITLE_BG_HEX = "F1F5F9";

const thinBorder: Partial<ExcelJS.Borders> = {
  top: { style: "thin", color: { argb: BORDER_HEX } },
  left: { style: "thin", color: { argb: BORDER_HEX } },
  bottom: { style: "thin", color: { argb: BORDER_HEX } },
  right: { style: "thin", color: { argb: BORDER_HEX } },
};

function sanitizeSheetName(name: string): string {
  const cleaned = name.replace(/[\\/*?:[\]]/g, " ").trim();
  return (cleaned || "Laporan").slice(0, 31);
}

function getStatusStyle(value: string): { fill: string; font: string } | null {
  const v = value.toLowerCase();
  if (
    v.includes("terverifikasi") ||
    v.includes("ada marbot") ||
    v === "attended" ||
    v === "hadir" ||
    v === "pemasukan"
  ) {
    return { fill: "DCFCE7", font: "166534" };
  }
  if (v.includes("menunggu") || v.includes("confirmed") || v.includes("belum")) {
    return { fill: "FEF3C7", font: "92400E" };
  }
  if (v.includes("tidak ada") || v === "cancelled" || v === "pengeluaran" || v === "manual") {
    return { fill: "FEE2E2", font: "991B1B" };
  }
  return null;
}

function estimateRowHeight(
  rowValues: Record<string, string | number | null | undefined>,
  columns: ExcelColumnDef[],
  colWidths: number[]
): number {
  let maxLines = 1;
  columns.forEach((col, idx) => {
    const raw = rowValues[col.key];
    if (raw === null || raw === undefined) return;
    const text = col.type === "link" && String(raw).startsWith("http")
      ? col.linkLabel || "Lihat Tautan"
      : String(raw);
    const width = Math.max(colWidths[idx] - 2, 8);
    const explicitLines = text.split(/\r?\n/);
    let totalLines = 0;
    for (const line of explicitLines) {
      totalLines += Math.max(1, Math.ceil(line.length / width));
    }
    if (totalLines > maxLines) maxLines = totalLines;
  });
  return Math.max(22, Math.min(maxLines * 15 + 8, 120));
}

export async function exportStyledExcel(options: ExportStyledExcelOptions): Promise<void> {
  const {
    filename,
    sheetName,
    title,
    subtitle = "Masjid Hj. Sudalmiyah Rais — Universitas Muhammadiyah Surakarta",
    filterInfo,
    columns,
    rows,
    summaryRows = [],
    statusColumnKeys = [],
  } = options;

  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Sistem Informasi Masjid Hj. Sudalmiyah Rais UMS";
  workbook.created = new Date();

  const worksheet = workbook.addWorksheet(sanitizeSheetName(sheetName), {
    pageSetup: {
      orientation: "landscape",
      paperSize: 9, // A4
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      margins: {
        left: 0.4,
        right: 0.4,
        top: 0.5,
        bottom: 0.5,
        header: 0.25,
        footer: 0.25,
      },
    },
  });

  const colCount = columns.length;
  const lastColLetter = worksheet.getColumn(colCount).letter;

  // Row 1: Institution Header
  const r1 = worksheet.addRow([subtitle.toUpperCase()]);
  worksheet.mergeCells(`A1:${lastColLetter}1`);
  r1.height = 24;
  r1.getCell(1).font = { name: "Calibri", size: 12, bold: true, color: { argb: HEADER_TEXT_HEX } };
  r1.getCell(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: NAVY_HEX } };
  r1.getCell(1).alignment = { vertical: "middle", horizontal: "left", indent: 1 };

  // Row 2: Report Title
  const r2 = worksheet.addRow([title]);
  worksheet.mergeCells(`A2:${lastColLetter}2`);
  r2.height = 22;
  r2.getCell(1).font = { name: "Calibri", size: 11, bold: true, color: { argb: NAVY_HEX } };
  r2.getCell(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: SUBTITLE_BG_HEX } };
  r2.getCell(1).alignment = { vertical: "middle", horizontal: "left", indent: 1 };
  r2.getCell(1).border = { bottom: { style: "medium", color: { argb: GOLD_HEX } } };

  // Row 3: Export Metadata
  const printedAt = new Date().toLocaleString("id-ID", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
  const metaParts = [`Diekspor: ${printedAt} WIB`, `Total Data: ${rows.length} baris`];
  if (filterInfo) metaParts.push(filterInfo);
  const r3 = worksheet.addRow([metaParts.join("   |   ")]);
  worksheet.mergeCells(`A3:${lastColLetter}3`);
  r3.height = 18;
  r3.getCell(1).font = { name: "Calibri", size: 9, italic: true, color: { argb: "475569" } };
  r3.getCell(1).alignment = { vertical: "middle", horizontal: "left", indent: 1 };

  // Row 4: Spacer
  const r4 = worksheet.addRow([]);
  r4.height = 8;

  // Compute optimal column widths first
  const colWidths = columns.map((col) => {
    if (col.width) return col.width;
    let maxLen = col.header.length + 3;
    for (const row of rows) {
      const raw = row[col.key];
      if (raw === null || raw === undefined) continue;
      let displayLen = 0;
      if (col.type === "link" && String(raw).startsWith("http")) {
        displayLen = (col.linkLabel || "Lihat Tautan").length + 2;
      } else if (col.type === "currency" && typeof raw === "number") {
        displayLen = raw.toLocaleString("id-ID").length + 5;
      } else {
        const firstLine = String(raw).split(/\r?\n/)[0] || "";
        displayLen = firstLine.length + 2;
      }
      if (displayLen > maxLen) maxLen = displayLen;
    }
    const minW = col.minWidth ?? 8;
    const maxW = col.maxWidth ?? 38;
    return Math.max(minW, Math.min(maxLen, maxW));
  });

  columns.forEach((_, idx) => {
    worksheet.getColumn(idx + 1).width = colWidths[idx];
  });

  // Row 5: Table Header
  const headerRowIndex = 5;
  const headerRow = worksheet.addRow(columns.map((c) => c.header));
  headerRow.height = 28;
  headerRow.eachCell((cell, colNumber) => {
    const col = columns[colNumber - 1];
    cell.font = { name: "Calibri", size: 10, bold: true, color: { argb: HEADER_TEXT_HEX } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: NAVY_HEX } };
    cell.alignment = {
      vertical: "middle",
      horizontal: col?.align || (col?.type === "number" || col?.type === "currency" ? "right" : "center"),
      wrapText: true,
    };
    cell.border = thinBorder;
  });

  // Freeze header & add autoFilter
  worksheet.views = [{ state: "frozen", ySplit: headerRowIndex }];
  worksheet.autoFilter = {
    from: { row: headerRowIndex, column: 1 },
    to: { row: headerRowIndex, column: colCount },
  };

  // Data rows
  const firstDataRow = headerRowIndex + 1;
  rows.forEach((rowData, rowIdx) => {
    const isEven = rowIdx % 2 === 1;
    const rowValues = columns.map((col) => {
      const val = rowData[col.key];
      if (val === null || val === undefined || val === "") return "-";
      if (col.type === "number" || col.type === "currency") {
        const num = Number(val);
        return Number.isNaN(num) ? 0 : num;
      }
      if (col.type === "link") {
        const urlStr = String(val).trim();
        if (urlStr.startsWith("http://") || urlStr.startsWith("https://")) {
          return {
            text: col.linkLabel || "Lihat Tautan",
            hyperlink: urlStr,
          };
        }
        return "-";
      }
      return String(val);
    });

    const excelRow = worksheet.addRow(rowValues);
    excelRow.height = estimateRowHeight(rowData, columns, colWidths);

    excelRow.eachCell((cell, colNumber) => {
      const col = columns[colNumber - 1];
      const rawStr = String(rowData[col.key] ?? "");

      cell.border = thinBorder;
      cell.alignment = {
        vertical: "middle",
        horizontal:
          col.align ||
          (col.type === "number" || col.type === "currency" ? "right" : "left"),
        wrapText: true,
      };

      if (col.type === "text") {
        cell.numFmt = "@";
      } else if (col.type === "currency") {
        cell.numFmt = '"Rp "#,##0;-"Rp "#,##0;"-"';
      } else if (col.type === "number") {
        cell.numFmt = "#,##0";
      }

      if (col.type === "link" && (rawStr.startsWith("http://") || rawStr.startsWith("https://"))) {
        cell.font = { name: "Calibri", size: 10, color: { argb: "0369A1" }, underline: true };
        cell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
      } else {
        cell.font = { name: "Calibri", size: 10, color: { argb: "1E293B" } };
      }

      const statusStyle = statusColumnKeys.includes(col.key) ? getStatusStyle(rawStr) : null;
      if (statusStyle) {
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: statusStyle.fill } };
        cell.font = { name: "Calibri", size: 10, bold: true, color: { argb: statusStyle.font } };
      } else if (isEven) {
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: ZEBRA_HEX } };
      }
    });
  });

  const lastDataRow = firstDataRow + rows.length - 1;

  // Summary rows
  summaryRows.forEach((summary) => {
    const rowVals = columns.map((col, idx) => {
      if (idx === 0) return "";
      if (idx === 1) return summary.label;
      const val = summary.values[col.key];
      if (val === undefined) return "";
      if (typeof val === "object" && "formula" in val) {
        return { formula: val.formula, result: val.result };
      }
      return val;
    });

    const sRow = worksheet.addRow(rowVals);
    sRow.height = 24;

    const bgHex =
      summary.highlight === "balance"
        ? "EFF6FF"
        : summary.highlight === "total"
        ? "F1F5F9"
        : "F8FAFC";

    sRow.eachCell((cell, colNumber) => {
      const col = columns[colNumber - 1];
      cell.border = {
        top: { style: "thin", color: { argb: NAVY_HEX } },
        bottom: { style: summary.highlight === "balance" ? "double" : "thin", color: { argb: NAVY_HEX } },
        left: { style: "thin", color: { argb: BORDER_HEX } },
        right: { style: "thin", color: { argb: BORDER_HEX } },
      };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: bgHex } };
      cell.font = {
        name: "Calibri",
        size: 10,
        bold: true,
        color: { argb: summary.highlight === "balance" ? NAVY_HEX : "0F172A" },
      };
      cell.alignment = {
        vertical: "middle",
        horizontal:
          colNumber === 2
            ? "left"
            : col?.align || (col?.type === "number" || col?.type === "currency" ? "right" : "center"),
      };
      if (col?.type === "currency" && summary.values[col.key] !== undefined) {
        cell.numFmt = '"Rp "#,##0;-"Rp "#,##0;"Rp "0';
      } else if (col?.type === "number" && summary.values[col.key] !== undefined) {
        cell.numFmt = "#,##0";
      }
    });
  });

  // Ensure lastDataRow is referenced cleanly if needed by callers
  void lastDataRow;

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", filename.endsWith(".xlsx") ? filename : `${filename}.xlsx`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
