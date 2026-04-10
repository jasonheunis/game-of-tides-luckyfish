import { LuckyFishEvent } from "@/lib/types";
import { createId } from "@/lib/utils";

export function createDemoEvent(): LuckyFishEvent {
  const now = new Date().toISOString();
  const seedRows: Array<[string, string, boolean]> = [
    ["Lebo Mokoena", "A001", true],
    ["Anita Singh", "A002", true],
    ["Sipho Dlamini", "A003", true],
    ["Nandi Khumalo", "A004", true],
    ["Trevor Jacobs", "A005", false],
    ["Mia Naidoo", "A006", true],
    ["Themba Zulu", "A007", true],
    ["Priya Patel", "A008", true],
    ["Mpho Moloi", "A009", true],
    ["Ayesha Khan", "A010", true]
  ];

  const entrants = seedRows.map(([fullName, ticketNumber, present]) => ({
    id: createId("entrant"),
    fullName,
    ticketNumber,
    phone: "",
    email: "",
    present,
    eligible: true,
    notes: "",
    tags: present ? ["checked-in"] : ["missing"],
    createdAt: now,
    updatedAt: now
  }));

  return {
    id: createId("event"),
    name: "LuckyFish Friday Splash",
    venue: "Harbour Hall",
    scheduledFor: new Date(Date.now() + 86400000).toISOString(),
    description: "Demo event for rehearsal, projector checks, and draw theatrics.",
    status: "ready",
    createdAt: now,
    updatedAt: now,
    drawSettings: {
      winnerCount: 1,
      excludePreviousWinners: true,
      requirePresent: true,
      revealDurationMs: 4200
    },
    entrants,
    winners: [],
    auditLog: [
      {
        id: createId("audit"),
        at: now,
        action: "demo.seeded",
        actor: "system",
        details: {
          entrantCount: entrants.length,
          mode: "demo"
        }
      }
    ]
  };
}
