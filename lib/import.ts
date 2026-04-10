import * as XLSX from "xlsx";
import { z } from "zod";
import { entrantImportSchema } from "@/lib/schemas";
import { ImportPreviewRow } from "@/lib/types";
import { normalizeText } from "@/lib/utils";

const rowSchema = z.record(z.any());

function parseBoolean(value: unknown, defaultValue: boolean) {
  if (typeof value === "boolean") {
    return value;
  }
  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase();
    if (["yes", "y", "true", "1"].includes(normalized)) {
      return true;
    }
    if (["no", "n", "false", "0"].includes(normalized)) {
      return false;
    }
  }
  return defaultValue;
}

function asString(value: unknown) {
  return typeof value === "string" ? value : value == null ? "" : String(value);
}

export async function readImportFile(file: File) {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: "array" });
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  return XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: "" });
}

export function buildPreviewRows(inputRows: Record<string, unknown>[]) {
  const preview = inputRows.map((raw, index) => {
    const row = rowSchema.parse(raw);
    const candidate = {
      fullName: normalizeText(asString(row.fullName || row.name)),
      phone: normalizeText(asString(row.phone)),
      email: normalizeText(asString(row.email)),
      ticketNumber: normalizeText(asString(row.ticketNumber || row.ticket || row.code)),
      present: parseBoolean(row.present, true),
      eligible: parseBoolean(row.eligible, true),
      notes: normalizeText(asString(row.notes)),
      tags: normalizeText(asString(row.tags))
        .split(",")
        .map((tag) => tag.trim())
        .filter(Boolean)
    };
    const parsed = entrantImportSchema.safeParse(candidate);
    return {
      index,
      ...candidate,
      issues: parsed.success ? [] : parsed.error.issues.map((issue) => issue.message)
    } satisfies ImportPreviewRow;
  });

  const duplicateTickets = new Set<string>();
  const ticketCounts = new Map<string, number>();

  for (const row of preview) {
    if (!row.ticketNumber) {
      continue;
    }
    ticketCounts.set(row.ticketNumber, (ticketCounts.get(row.ticketNumber) || 0) + 1);
  }

  for (const [ticket, count] of ticketCounts.entries()) {
    if (count > 1) {
      duplicateTickets.add(ticket);
    }
  }

  return preview.map((row) => ({
    ...row,
    issues:
      row.ticketNumber && duplicateTickets.has(row.ticketNumber)
        ? [...row.issues, "Ticket number is duplicated in import file"]
        : row.issues
  }));
}
