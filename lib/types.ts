export type ToggleState = {
  projectorMode: boolean;
  soundEnabled: boolean;
  ttsEnabled: boolean;
  testMode: boolean;
};

export type DrawSettings = {
  winnerCount: number;
  excludePreviousWinners: boolean;
  requirePresent: boolean;
  revealDurationMs: number;
};

export type EventStatus = "draft" | "ready" | "live" | "closed";

export type EntrantRecord = {
  id: string;
  fullName: string;
  phone?: string;
  email?: string;
  ticketNumber?: string;
  present: boolean;
  eligible: boolean;
  notes?: string;
  tags: string[];
  createdAt: string;
  updatedAt: string;
  removedAt?: string;
};

export type WinnerRecord = {
  entrantId: string;
  fullName: string;
  drawnAt: string;
  roundLabel: string;
  revealDurationMs: number;
  reason?: string;
};

export type AuditAction =
  | "event.created"
  | "demo.seeded"
  | "entrant.imported"
  | "entrant.restored"
  | "entrant.removed"
  | "draw.completed"
  | "draw.redraw"
  | "settings.updated"
  | "results.exported";

export type AuditEntry = {
  id: string;
  at: string;
  action: AuditAction;
  actor: string;
  details: Record<string, string | number | boolean | null>;
};

export type LuckyFishEvent = {
  id: string;
  name: string;
  venue: string;
  scheduledFor: string;
  description: string;
  status: EventStatus;
  createdAt: string;
  updatedAt: string;
  drawSettings: DrawSettings;
  entrants: EntrantRecord[];
  winners: WinnerRecord[];
  auditLog: AuditEntry[];
};

export type ImportPreviewRow = {
  index: number;
  fullName: string;
  phone?: string;
  email?: string;
  ticketNumber?: string;
  present: boolean;
  eligible: boolean;
  notes?: string;
  tags: string[];
  issues: string[];
};

export type DrawResult = {
  winners: WinnerRecord[];
  pickedEntrantIds: string[];
  eligibleCount: number;
};
