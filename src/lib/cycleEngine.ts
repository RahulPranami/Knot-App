export type CyclePhase = 'menstrual' | 'follicular' | 'ovulation' | 'luteal';
export type PredictionConfidence = 'estimated' | 'predicted' | 'high-confidence';

export interface CyclePrediction {
  cycleDay: number;
  phase: CyclePhase;
  phaseLabel: string;
  selfCareTip: string;
  partnerSupportTip: string;
  nextPeriodDate: string | null;
  ovulationDate: string | null;
  confidence: PredictionConfidence;
}

/**
 * Deterministic if/else cycle phase & prediction engine (KNOT-052 / KNOT-054).
 */
export function evaluateCycleState(params: {
  lastPeriodStart: string | null;
  avgCycleLength: number;
  avgPeriodLength: number;
  loggedCyclesCount: number;
}): CyclePrediction {
  const { lastPeriodStart, avgCycleLength, avgPeriodLength, loggedCyclesCount } = params;

  const confidence: PredictionConfidence =
    loggedCyclesCount >= 3 ? 'high-confidence' : loggedCyclesCount >= 1 ? 'predicted' : 'estimated';

  if (!lastPeriodStart) {
    return {
      cycleDay: 1,
      phase: 'follicular',
      phaseLabel: 'Log a period start to calibrate',
      selfCareTip: 'Tap "Period today" on any cycle day to begin tracking.',
      partnerSupportTip: 'Check in gently—cycle sharing stays off until enabled.',
      nextPeriodDate: null,
      ovulationDate: null,
      confidence,
    };
  }

  const startMs = new Date(`${lastPeriodStart}T00:00:00Z`).getTime();
  const todayStr = new Date().toISOString().slice(0, 10);
  const todayMs = new Date(`${todayStr}T00:00:00Z`).getTime();
  const diffDays = Math.max(0, Math.floor((todayMs - startMs) / 86_400_000));
  const cycleDay = (diffDays % avgCycleLength) + 1;

  const ovulationDay = Math.max(avgPeriodLength + 2, avgCycleLength - 14);

  let phase: CyclePhase;
  let phaseLabel: string;
  let selfCareTip: string;
  let partnerSupportTip: string;

  if (cycleDay <= avgPeriodLength) {
    phase = 'menstrual';
    phaseLabel = `Menstrual · Day ${cycleDay}`;
    selfCareTip = 'Prioritize warmth, iron-rich meals, and lighter commitments today.';
    partnerSupportTip = 'Offer comfort without pressure—warm tea, snacks, or handling chores helps.';
  } else if (cycleDay < ovulationDay - 1) {
    phase = 'follicular';
    phaseLabel = `Follicular · Day ${cycleDay}`;
    selfCareTip = 'Energy typically rises here—great window for plans or new workouts.';
    partnerSupportTip = 'Great time for playful date ideas or shared outdoor plans.';
  } else if (cycleDay <= ovulationDay + 1) {
    phase = 'ovulation';
    phaseLabel = `Ovulation · Day ${cycleDay}`;
    selfCareTip = 'Peak energy and social bandwidth for most cycles; stay hydrated.';
    partnerSupportTip = 'High-energy window—be present, affectionate, and spontaneous.';
  } else {
    phase = 'luteal';
    phaseLabel = `Luteal · Day ${cycleDay}`;
    selfCareTip = 'Winding down; give yourself buffer time and extra sleep before bleeding.';
    partnerSupportTip = 'Extra patience, reassurance, and calm evenings go a long way.';
  }

  const cyclesElapsed = Math.floor(diffDays / avgCycleLength);
  const nextPeriodMs = startMs + (cyclesElapsed + 1) * avgCycleLength * 86_400_000;
  const nextPeriodDate = new Date(nextPeriodMs).toISOString().slice(0, 10);

  const currentCycleStartMs = startMs + cyclesElapsed * avgCycleLength * 86_400_000;
  const ovulationMs = currentCycleStartMs + (ovulationDay - 1) * 86_400_000;
  const ovulationDate = new Date(ovulationMs).toISOString().slice(0, 10);

  return {
    cycleDay,
    phase,
    phaseLabel,
    selfCareTip,
    partnerSupportTip,
    nextPeriodDate,
    ovulationDate,
    confidence,
  };
}
