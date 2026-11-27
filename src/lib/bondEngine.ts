export type HouseState = 'high' | 'medium' | 'low' | 'crisis' | 'stormy';
export type TreeStage = 'seed' | 'sprout' | 'sapling' | 'young' | 'flowering' | 'full' | 'ancient';
export type PetMood = 'happy' | 'content' | 'sleepy' | 'sad' | 'worried' | 'unwell' | 'excited';
export type BondSeason = 'spring' | 'summer' | 'autumn' | 'winter';

export function getBondSeason(date = new Date()): BondSeason {
  const m = date.getMonth();
  if (m >= 2 && m <= 4) return 'spring';
  if (m >= 5 && m <= 7) return 'summer';
  if (m >= 8 && m <= 10) return 'autumn';
  return 'winter';
}

export interface BondGuidance {
  houseState: HouseState;
  houseLabel: string;
  moodLabel: string;
  suggestion: string;
}

/**
 * Deterministic if/else engine converting couple signals into Bond World state and coaching tips.
 */
export function evaluateBondGuidance(params: {
  score: number;
  inConflict: boolean;
  petMood: PetMood;
  petName: string;
  answeredToday: boolean;
  partnerAnsweredToday: boolean;
  streak: number;
}): BondGuidance {
  const { score, inConflict, petName, answeredToday, partnerAnsweredToday, streak } = params;

  let houseState: HouseState;
  let houseLabel: string;

  if (inConflict && score < 35) {
    houseState = 'stormy';
    houseLabel = 'Stormy sky · Pause & repair';
  } else if (inConflict) {
    houseState = 'crisis';
    houseLabel = 'Rainy windows · Take 20 min to cool down';
  } else if (score >= 80) {
    houseState = 'high';
    houseLabel = 'Warm porch lights · Blooming';
  } else if (score >= 55) {
    houseState = 'medium';
    houseLabel = 'Cozy & steady';
  } else {
    houseState = 'low';
    houseLabel = 'Quiet dusk · Needs a small check-in';
  }

  let moodLabel: string;
  if (inConflict) {
    moodLabel = `${petName} is worried and waiting for calm`;
  } else if (score >= 85) {
    moodLabel = `${petName} is bouncing with excitement`;
  } else if (score >= 70) {
    moodLabel = `${petName} feels happy and loved`;
  } else if (score >= 50) {
    moodLabel = `${petName} is relaxed and curled up`;
  } else if (score >= 30) {
    moodLabel = `${petName} seems a bit sleepy`;
  } else {
    moodLabel = `${petName} misses hearing from you two`;
  }

  let suggestion: string;
  if (inConflict) {
    suggestion = 'Focus on one gentle "How I feel" note before trying to solve everything.';
  } else if (!answeredToday) {
    suggestion = 'Answer today’s question to keep your streak alive and brighten home.';
  } else if (!partnerAnsweredToday) {
    suggestion = 'You answered. Wait for your partner’s reveal or send a quick check-in.';
  } else if (streak >= 7) {
    suggestion = `${streak}-day streak. Leave a short shared journal memory tonight.`;
  } else {
    suggestion = 'Give your pet a quick feed or cuddle on Connect to lift the home warmth.';
  }

  return {
    houseState,
    houseLabel,
    moodLabel,
    suggestion,
  };
}
