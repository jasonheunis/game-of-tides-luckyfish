"use client";

import { useEffect, useMemo, useRef, useState, startTransition, useDeferredValue } from "react";
import confetti from "canvas-confetti";
import { motion } from "framer-motion";
import {
  ColumnDef,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  useReactTable
} from "@tanstack/react-table";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { createDemoEvent } from "@/lib/demo-data";
import { runDraw } from "@/lib/draw";
import { buildPreviewRows, readImportFile } from "@/lib/import";
import { eventSchema } from "@/lib/schemas";
import { clearEvent, loadEvent, saveEvent } from "@/lib/storage";
import {
  AuditEntry,
  EntrantRecord,
  ImportPreviewRow,
  LuckyFishEvent,
  ToggleState
} from "@/lib/types";
import { createId, formatDate } from "@/lib/utils";
import styles from "./lucky-fish-dashboard.module.css";

type EventFormValues = {
  name: string;
  venue: string;
  scheduledFor: string;
  description: string;
  drawSettings: {
    winnerCount: number;
    excludePreviousWinners: boolean;
    requirePresent: boolean;
    revealDurationMs: number;
  };
};

const defaultFormValues: EventFormValues = {
  name: "LuckyFish MVP Event",
  venue: "Main Stage",
  scheduledFor: new Date(Date.now() + 86400000).toISOString().slice(0, 16),
  description: "Ocean-lit lucky draw session with secure winner selection and theatrical reveal.",
  drawSettings: {
    winnerCount: 1,
    excludePreviousWinners: true,
    requirePresent: true,
    revealDurationMs: 4200
  }
};

const entrantColumns: ColumnDef<EntrantRecord>[] = [
  { header: "Entrant", accessorKey: "fullName" },
  { header: "Ticket", accessorKey: "ticketNumber" },
  { header: "Status", accessorFn: (row) => (row.removedAt ? "Removed" : "Active") },
  { header: "Present", accessorFn: (row) => (row.present ? "Yes" : "No") },
  { header: "Eligible", accessorFn: (row) => (row.eligible ? "Yes" : "No") },
  { header: "Tags", accessorFn: (row) => row.tags.join(", ") }
];

function createAuditEntry(action: AuditEntry["action"], details: AuditEntry["details"]): AuditEntry {
  return {
    id: createId("audit"),
    at: new Date().toISOString(),
    action,
    actor: "operator",
    details
  };
}

function createAudioCue(type: "reveal" | "draw") {
  const context = new AudioContext();
  const oscillator = context.createOscillator();
  const gainNode = context.createGain();
  oscillator.type = type === "reveal" ? "triangle" : "sine";
  oscillator.frequency.value = type === "reveal" ? 880 : 220;
  gainNode.gain.value = 0.02;
  oscillator.connect(gainNode);
  gainNode.connect(context.destination);
  oscillator.start();
  oscillator.frequency.exponentialRampToValueAtTime(type === "reveal" ? 1320 : 520, context.currentTime + 0.6);
  gainNode.gain.exponentialRampToValueAtTime(0.001, context.currentTime + 0.75);
  oscillator.stop(context.currentTime + 0.8);
}

export function LuckyFishDashboard() {
  const [event, setEvent] = useState<LuckyFishEvent | null>(null);
  const [previewRows, setPreviewRows] = useState<ImportPreviewRow[]>([]);
  const [revealWinner, setRevealWinner] = useState("");
  const [isDrawing, setIsDrawing] = useState(false);
  const [search, setSearch] = useState("");
  const [announcement, setAnnouncement] = useState("");
  const [toggles, setToggles] = useState<ToggleState>({
    projectorMode: false,
    soundEnabled: true,
    ttsEnabled: true,
    testMode: true
  });
  const deferredSearch = useDeferredValue(search);
  const speechRef = useRef<SpeechSynthesisUtterance | null>(null);

  const form = useForm<EventFormValues>({
    resolver: zodResolver(eventSchema),
    defaultValues: defaultFormValues
  });

  useEffect(() => {
    const stored = loadEvent();
    if (stored) {
      setEvent(stored);
      form.reset({
        name: stored.name,
        venue: stored.venue,
        scheduledFor: stored.scheduledFor.slice(0, 16),
        description: stored.description,
        drawSettings: stored.drawSettings
      });
      return;
    }

    setEvent(createDemoEvent());
  }, [form]);

  useEffect(() => {
    if (event) {
      saveEvent(event);
    }
  }, [event]);

  const filteredEntrants = useMemo(() => {
    if (!event) {
      return [];
    }
    const query = deferredSearch.trim().toLowerCase();
    return event.entrants.filter((entrant) => {
      if (!query) {
        return true;
      }
      const haystack = [
        entrant.fullName,
        entrant.ticketNumber,
        entrant.email,
        entrant.phone,
        entrant.tags.join(" "),
        entrant.removedAt ? "removed" : "active"
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(query);
    });
  }, [deferredSearch, event]);

  const table = useReactTable({
    data: filteredEntrants,
    columns: entrantColumns,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel()
  });

  const stats = useMemo(() => {
    if (!event) {
      return null;
    }
    const activeEntrants = event.entrants.filter((entrant) => !entrant.removedAt);
    return {
      entrants: activeEntrants.length,
      eligible: activeEntrants.filter((entrant) => entrant.eligible).length,
      present: activeEntrants.filter((entrant) => entrant.present).length,
      winners: event.winners.length
    };
  }, [event]);

  function patchEvent(updater: (current: LuckyFishEvent) => LuckyFishEvent) {
    setEvent((current) => (current ? updater(current) : current));
  }

  function speak(text: string) {
    if (!toggles.ttsEnabled || typeof window === "undefined" || !("speechSynthesis" in window)) {
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 0.95;
    utterance.pitch = 1.05;
    speechRef.current = utterance;
    window.speechSynthesis.speak(utterance);
  }

  async function onImportFile(file: File) {
    const rows = await readImportFile(file);
    setPreviewRows(buildPreviewRows(rows));
  }

  function applyImport() {
    const validRows = previewRows.filter((row) => row.issues.length === 0);
    const now = new Date().toISOString();
    patchEvent((current) => ({
      ...current,
      updatedAt: now,
      entrants: [
        ...current.entrants,
        ...validRows.map((row) => ({
          id: createId("entrant"),
          fullName: row.fullName,
          phone: row.phone,
          email: row.email,
          ticketNumber: row.ticketNumber,
          present: row.present,
          eligible: row.eligible,
          notes: row.notes,
          tags: row.tags,
          createdAt: now,
          updatedAt: now
        }))
      ],
      auditLog: [
        createAuditEntry("entrant.imported", {
          rows: validRows.length,
          invalidRows: previewRows.length - validRows.length
        }),
        ...current.auditLog
      ]
    }));
    setPreviewRows([]);
  }

  function onSubmit(values: EventFormValues) {
    const parsed = eventSchema.parse(values);
    const now = new Date().toISOString();
    patchEvent((current) => ({
      ...(current ?? createDemoEvent()),
      ...parsed,
      scheduledFor: new Date(parsed.scheduledFor).toISOString(),
      updatedAt: now,
      auditLog: [
        createAuditEntry("settings.updated", {
          winnerCount: parsed.drawSettings.winnerCount,
          requirePresent: parsed.drawSettings.requirePresent
        }),
        ...(current?.auditLog ?? [])
      ]
    }));
  }

  function seedDemo() {
    const demo = createDemoEvent();
    setEvent(demo);
    form.reset({
      name: demo.name,
      venue: demo.venue,
      scheduledFor: demo.scheduledFor.slice(0, 16),
      description: demo.description,
      drawSettings: demo.drawSettings
    });
    setPreviewRows([]);
    setRevealWinner("");
    setAnnouncement("Demo event restored.");
  }

  function resetTestMode() {
    if (!toggles.testMode) {
      return;
    }
    clearEvent();
    seedDemo();
  }

  async function triggerDraw() {
    if (!event || isDrawing) {
      return;
    }
    const result = runDraw(event, `Round ${event.winners.length + 1}`);
    if (!result.winners.length) {
      setAnnouncement("No eligible entrants are available for this draw.");
      return;
    }

    setIsDrawing(true);
    setRevealWinner("");
    setAnnouncement("Secure draw locked. Reveal sequence in progress.");

    if (toggles.soundEnabled) {
      createAudioCue("draw");
    }

    const [winner] = result.winners;
    window.setTimeout(() => {
      startTransition(() => {
        setRevealWinner(winner.fullName);
        setAnnouncement(`${winner.fullName} has been selected.`);
        patchEvent((current) => ({
          ...current,
          updatedAt: new Date().toISOString(),
          winners: [winner, ...current.winners],
          auditLog: [
            createAuditEntry("draw.completed", {
              winner: winner.fullName,
              eligiblePool: result.eligibleCount
            }),
            ...current.auditLog
          ]
        }));
      });

      if (toggles.soundEnabled) {
        createAudioCue("reveal");
      }
      speak(`Congratulations ${winner.fullName}, you are the LuckyFish winner.`);
      confetti({
        particleCount: 160,
        spread: 70,
        origin: { y: 0.58 },
        colors: ["#50d2ff", "#ffd166", "#7df2b3", "#edf8ff"]
      });
      setIsDrawing(false);
    }, event.drawSettings.revealDurationMs);
  }

  function removeEntrant(id: string) {
    patchEvent((current) => ({
      ...current,
      updatedAt: new Date().toISOString(),
      entrants: current.entrants.map((entrant) =>
        entrant.id === id
          ? { ...entrant, removedAt: new Date().toISOString(), updatedAt: new Date().toISOString() }
          : entrant
      ),
      auditLog: [createAuditEntry("entrant.removed", { entrantId: id }), ...current.auditLog]
    }));
  }

  function restoreEntrant(id: string) {
    patchEvent((current) => ({
      ...current,
      updatedAt: new Date().toISOString(),
      entrants: current.entrants.map((entrant) =>
        entrant.id === id ? { ...entrant, removedAt: undefined, updatedAt: new Date().toISOString() } : entrant
      ),
      auditLog: [createAuditEntry("entrant.restored", { entrantId: id }), ...current.auditLog]
    }));
  }

  function exportAudit() {
    if (!event) {
      return;
    }
    const payload = JSON.stringify(event.auditLog, null, 2);
    const blob = new Blob([payload], { type: "application/json" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `${event.name.replace(/\s+/g, "-").toLowerCase()}-audit-log.json`;
    link.click();
    URL.revokeObjectURL(link.href);
    patchEvent((current) => ({
      ...current,
      auditLog: [createAuditEntry("results.exported", { type: "audit-log" }), ...current.auditLog]
    }));
  }

  async function toggleFullscreen() {
    if (document.fullscreenElement) {
      await document.exitFullscreen();
      return;
    }
    await document.documentElement.requestFullscreen();
  }

  if (!event || !stats) {
    return null;
  }

  return (
    <main className={`${styles.page} ${toggles.projectorMode ? styles.projector : ""}`}>
      <section className={styles.hero}>
        <motion.div className={styles.heroCopy} initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7 }}>
          <p className={styles.kicker}>Game of Tides</p>
          <h1>LuckyFish MVP</h1>
          <p className={styles.lead}>
            Secure winner selection first, ocean-stage drama second. This scaffold is built for live events, demo resets,
            projector mode, and audit-safe reveals.
          </p>
          <div className={styles.heroMeta}>
            <span>{event.name}</span>
            <span>{event.venue}</span>
            <span>{formatDate(event.scheduledFor)}</span>
          </div>
        </motion.div>

        <motion.div className={styles.revealShell} initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.8, delay: 0.15 }}>
          <div className={styles.revealGlow} />
          <p className={styles.revealLabel}>Winner Reveal</p>
          <div className={styles.revealName}>{isDrawing ? "Scanning the tide..." : revealWinner || "Awaiting draw"}</div>
          <p className={styles.revealHint}>{announcement || "Load entrants, lock settings, and begin the first round."}</p>
        </motion.div>
      </section>

      <section className={styles.statsRow}>
        {[
          ["Entrants", stats.entrants],
          ["Eligible", stats.eligible],
          ["Present", stats.present],
          ["Winners", stats.winners]
        ].map(([label, value]) => (
          <div key={label} className={styles.stat}>
            <span>{label}</span>
            <strong>{value}</strong>
          </div>
        ))}
      </section>

      <section className={styles.grid}>
        <section className={styles.panel}>
          <div className={styles.panelHeading}>
            <div>
              <p className={styles.eyebrow}>Event Setup</p>
              <h2>Draw controls and operating mode</h2>
            </div>
            <div className={styles.toggleRow}>
              {[
                ["Projector", "projectorMode"],
                ["Sound", "soundEnabled"],
                ["Voice", "ttsEnabled"],
                ["Test", "testMode"]
              ].map(([label, key]) => (
                <label key={key} className={styles.switch}>
                  <input
                    type="checkbox"
                    checked={toggles[key as keyof ToggleState]}
                    onChange={(eventChange) =>
                      setToggles((current) => ({
                        ...current,
                        [key]: eventChange.target.checked
                      }))
                    }
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          </div>

          <form className={styles.form} onSubmit={form.handleSubmit(onSubmit)}>
            <label><span>Event name</span><input {...form.register("name")} /></label>
            <label><span>Venue</span><input {...form.register("venue")} /></label>
            <label><span>Schedule</span><input type="datetime-local" {...form.register("scheduledFor")} /></label>
            <label className={styles.fullWidth}><span>Description</span><textarea rows={3} {...form.register("description")} /></label>
            <label><span>Winner count</span><input type="number" min={1} max={20} {...form.register("drawSettings.winnerCount", { valueAsNumber: true })} /></label>
            <label><span>Reveal duration (ms)</span><input type="number" min={1500} max={12000} step={100} {...form.register("drawSettings.revealDurationMs", { valueAsNumber: true })} /></label>
            <label className={styles.switch}><input type="checkbox" {...form.register("drawSettings.excludePreviousWinners")} /><span>Exclude previous winners</span></label>
            <label className={styles.switch}><input type="checkbox" {...form.register("drawSettings.requirePresent")} /><span>Require present attendees</span></label>

            <div className={styles.actionRow}>
              <button type="submit" className={styles.primaryButton}>Save settings</button>
              <button type="button" className={styles.secondaryButton} onClick={triggerDraw}>Start draw</button>
              <button type="button" className={styles.secondaryButton} onClick={toggleFullscreen}>Full screen</button>
            </div>
            <div className={styles.actionRow}>
              <button type="button" className={styles.ghostButton} onClick={seedDemo}>Seed demo event</button>
              <button type="button" className={styles.ghostButton} onClick={resetTestMode}>Quick reset</button>
              <button type="button" className={styles.ghostButton} onClick={exportAudit}>Export audit log</button>
            </div>
          </form>
        </section>

        <section className={styles.panel}>
          <div className={styles.panelHeading}>
            <div>
              <p className={styles.eyebrow}>Import Flow</p>
              <h2>Excel and CSV validation preview</h2>
            </div>
            <label className={styles.uploadButton}>
              <input type="file" accept=".csv,.xlsx,.xls" className={styles.hiddenInput} onChange={(eventChange) => {
                const file = eventChange.target.files?.[0];
                if (file) {
                  void onImportFile(file);
                }
              }} />
              Upload file
            </label>
          </div>

          <div className={styles.templateNote}>
            Template columns: <code>fullName</code>, <code>ticketNumber</code>, <code>phone</code>, <code>email</code>, <code>present</code>, <code>eligible</code>, <code>notes</code>, <code>tags</code>.
          </div>

          <div className={styles.previewList}>
            {previewRows.length === 0 ? (
              <p className={styles.emptyState}>Imported rows will appear here with validation issues before they touch the live event.</p>
            ) : (
              previewRows.slice(0, 8).map((row) => (
                <div key={`${row.ticketNumber}-${row.index}`} className={styles.previewRow}>
                  <div>
                    <strong>{row.fullName || "Unnamed row"}</strong>
                    <span>{row.ticketNumber || "No ticket number"}</span>
                  </div>
                  <div className={row.issues.length ? styles.issueBadge : styles.validBadge}>
                    {row.issues.length ? `${row.issues.length} issue(s)` : "Valid"}
                  </div>
                </div>
              ))
            )}
          </div>

          <div className={styles.actionRow}>
            <button type="button" className={styles.primaryButton} onClick={applyImport} disabled={previewRows.length === 0}>Apply valid rows</button>
            <span className={styles.helperText}>
              {previewRows.length > 0 ? `${previewRows.filter((row) => row.issues.length === 0).length} valid of ${previewRows.length} row(s)` : "No file loaded"}
            </span>
          </div>
        </section>

        <section className={`${styles.panel} ${styles.widePanel}`}>
          <div className={styles.panelHeading}>
            <div>
              <p className={styles.eyebrow}>Entrant Grid</p>
              <h2>Search, remove, restore, and monitor eligibility</h2>
            </div>
            <input className={styles.search} placeholder="Search names, tickets, email, tags" value={search} onChange={(eventChange) => setSearch(eventChange.target.value)} />
          </div>

          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                {table.getHeaderGroups().map((headerGroup) => (
                  <tr key={headerGroup.id}>
                    {headerGroup.headers.map((header) => (
                      <th key={header.id}>{flexRender(header.column.columnDef.header, header.getContext())}</th>
                    ))}
                    <th>Action</th>
                  </tr>
                ))}
              </thead>
              <tbody>
                {table.getRowModel().rows.map((row) => (
                  <tr key={row.id}>
                    {row.getVisibleCells().map((cell) => (
                      <td key={cell.id}>
                        {cell.column.columnDef.cell
                          ? flexRender(cell.column.columnDef.cell, cell.getContext())
                          : String(cell.getValue() ?? "")}
                      </td>
                    ))}
                    <td>
                      {row.original.removedAt ? (
                        <button className={styles.inlineButton} onClick={() => restoreEntrant(row.original.id)}>Restore</button>
                      ) : (
                        <button className={styles.inlineButton} onClick={() => removeEntrant(row.original.id)}>Remove</button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className={styles.panel}>
          <div className={styles.panelHeading}>
            <div>
              <p className={styles.eyebrow}>Winner History</p>
              <h2>Rounds, timestamps, and redraw-ready context</h2>
            </div>
          </div>
          <div className={styles.timeline}>
            {event.winners.length === 0 ? (
              <p className={styles.emptyState}>No winners yet. The next draw will populate this history feed.</p>
            ) : (
              event.winners.map((winner) => (
                <div key={`${winner.entrantId}-${winner.drawnAt}`} className={styles.timelineItem}>
                  <strong>{winner.fullName}</strong>
                  <span>{winner.roundLabel}</span>
                  <span>{formatDate(winner.drawnAt)}</span>
                </div>
              ))
            )}
          </div>
        </section>

        <section className={styles.panel}>
          <div className={styles.panelHeading}>
            <div>
              <p className={styles.eyebrow}>Audit Trail</p>
              <h2>Operator-visible event record</h2>
            </div>
          </div>
          <div className={styles.timeline}>
            {event.auditLog.slice(0, 8).map((entry) => (
              <div key={entry.id} className={styles.timelineItem}>
                <strong>{entry.action}</strong>
                <span>{formatDate(entry.at)}</span>
                <span>{Object.entries(entry.details).map(([key, value]) => `${key}: ${String(value)}`).join(" • ")}</span>
              </div>
            ))}
          </div>
        </section>
      </section>
    </main>
  );
}
