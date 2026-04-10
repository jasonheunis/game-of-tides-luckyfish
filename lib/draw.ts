import { DrawResult, EntrantRecord, LuckyFishEvent, WinnerRecord } from "@/lib/types";

function secureRandomIndex(maxExclusive: number) {
  if (maxExclusive <= 0) {
    return 0;
  }

  const values = new Uint32Array(1);
  crypto.getRandomValues(values);
  return values[0] % maxExclusive;
}

function buildEligiblePool(event: LuckyFishEvent) {
  const previousWinnerIds = new Set(event.winners.map((winner) => winner.entrantId));

  return event.entrants.filter((entrant) => {
    if (!entrant.eligible || entrant.removedAt) {
      return false;
    }
    if (event.drawSettings.requirePresent && !entrant.present) {
      return false;
    }
    if (event.drawSettings.excludePreviousWinners && previousWinnerIds.has(entrant.id)) {
      return false;
    }
    return true;
  });
}

export function runDraw(event: LuckyFishEvent, roundLabel: string): DrawResult {
  const eligible = [...buildEligiblePool(event)];
  const pickedEntrantIds: string[] = [];
  const winners: WinnerRecord[] = [];
  const drawCount = Math.min(event.drawSettings.winnerCount, eligible.length);

  for (let index = 0; index < drawCount; index += 1) {
    const pickedIndex = secureRandomIndex(eligible.length);
    const picked = eligible.splice(pickedIndex, 1)[0] as EntrantRecord;
    pickedEntrantIds.push(picked.id);
    winners.push({
      entrantId: picked.id,
      fullName: picked.fullName,
      drawnAt: new Date().toISOString(),
      roundLabel,
      revealDurationMs: event.drawSettings.revealDurationMs
    });
  }

  return {
    winners,
    pickedEntrantIds,
    eligibleCount: buildEligiblePool(event).length
  };
}
