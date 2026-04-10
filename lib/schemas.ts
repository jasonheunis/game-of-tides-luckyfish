import { z } from "zod";

export const drawSettingsSchema = z.object({
  winnerCount: z.coerce.number().int().min(1).max(20),
  excludePreviousWinners: z.boolean(),
  requirePresent: z.boolean(),
  revealDurationMs: z.coerce.number().int().min(1500).max(12000)
});

export const eventSchema = z.object({
  name: z.string().min(2).max(120),
  venue: z.string().min(2).max(120),
  scheduledFor: z.string().min(1),
  description: z.string().max(250).default(""),
  drawSettings: drawSettingsSchema
});

export const entrantImportSchema = z.object({
  fullName: z.string().min(2, "Name is required"),
  phone: z.string().optional(),
  email: z.string().email("Email is invalid").optional().or(z.literal("")),
  ticketNumber: z.string().optional(),
  present: z.boolean().default(true),
  eligible: z.boolean().default(true),
  notes: z.string().optional(),
  tags: z.array(z.string()).default([])
});
