/**
 * Goal progress and projection logic. Pure functions — unit tested.
 */
import { round2 } from "./calc";

export interface GoalProgressInput {
  target: number;
  current: number;
  /** Start of the goal period */
  periodStart: Date;
  /** End of the goal period */
  periodEnd: Date;
  /** "Now" — injectable for tests */
  now: Date;
}

export interface GoalProgressResult {
  pct: number; // % of target achieved (can exceed 100)
  elapsedPct: number; // % of period elapsed
  projectedTotal: number; // run-rate projection at period end
  onTrack: boolean;
  achieved: boolean;
  /** Estimated date the target will be hit at current run-rate, null if never */
  projectedCompletion: Date | null;
}

export function goalProgress({ target, current, periodStart, periodEnd, now }: GoalProgressInput): GoalProgressResult {
  const total = periodEnd.getTime() - periodStart.getTime();
  const elapsed = Math.min(Math.max(now.getTime() - periodStart.getTime(), 0), total);
  const elapsedFrac = total > 0 ? elapsed / total : 1;

  const pct = target > 0 ? round2((current / target) * 100) : current > 0 ? 100 : 0;
  const achieved = target > 0 && current >= target;

  // Run-rate projection
  const projectedTotal = elapsedFrac > 0 ? round2(current / elapsedFrac) : 0;
  const onTrack = achieved || projectedTotal >= target;

  let projectedCompletion: Date | null = null;
  if (achieved) {
    projectedCompletion = now;
  } else if (current > 0 && elapsed > 0 && target > 0) {
    const rate = current / elapsed; // per ms
    const msToTarget = (target - current) / rate;
    projectedCompletion = new Date(now.getTime() + msToTarget);
  }

  return { pct, elapsedPct: round2(elapsedFrac * 100), projectedTotal, onTrack, achieved, projectedCompletion };
}
