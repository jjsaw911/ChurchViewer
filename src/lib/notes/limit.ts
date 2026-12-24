/**
 * A cap on free notes, so the feature can stay free.
 *
 * Every request spends a fraction of a cent of the platform's own AI credit and
 * nobody has to sign in, so without a cap one script could spend the month's
 * server budget in an afternoon. Two limits: per address, which a real person
 * never meets (a service a day, with retries), and one for the whole server,
 * which is the bill's ceiling.
 *
 * Held in memory, which is right for one VM: a restart forgets the counts, and
 * the worst that does is give a few people an extra try.
 */
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

const PER_ADDRESS_PER_HOUR = Number(process.env.NOTES_PER_HOUR ?? 6);
const PER_ADDRESS_PER_DAY = Number(process.env.NOTES_PER_DAY ?? 15);
const SERVER_PER_DAY = Number(process.env.NOTES_SERVER_PER_DAY ?? 1000);

const byAddress = new Map<string, number[]>();
let serverDay: number[] = [];

export type LimitResult = { ok: true } | { ok: false; reason: string };

export function takeNotesAllowance(address: string, now = Date.now()): LimitResult {
  serverDay = serverDay.filter((at) => now - at < DAY);
  if (serverDay.length >= SERVER_PER_DAY) {
    return { ok: false, reason: "Sermon notes are very busy today. Your transcript is safe here — try again tomorrow." };
  }

  const times = (byAddress.get(address) ?? []).filter((at) => now - at < DAY);
  if (times.filter((at) => now - at < HOUR).length >= PER_ADDRESS_PER_HOUR) {
    return { ok: false, reason: "That's a lot of notes in one hour. Your transcript is safe here — try again in a little while." };
  }
  if (times.length >= PER_ADDRESS_PER_DAY) {
    return { ok: false, reason: "That's today's limit for free notes. Your transcript is safe here — try again tomorrow." };
  }

  times.push(now);
  byAddress.set(address, times);
  serverDay.push(now);

  // Keep the map from growing for ever on a long-running process.
  if (byAddress.size > 5000) {
    for (const [key, value] of byAddress) {
      if (value.every((at) => now - at >= DAY)) byAddress.delete(key);
    }
  }
  return { ok: true };
}

/** Give a try back when the AI call failed, so an outage doesn't eat the allowance. */
export function returnNotesAllowance(address: string): void {
  byAddress.get(address)?.pop();
  serverDay.pop();
}
