export type PermissionLevel = 0 | 1 | 2 | 3;

export type HealthSectionTier = 'open' | 'sensitive' | 'tier_a';

export interface CanonicalHealthSection {
  key: string;
  label: string;
  tier: HealthSectionTier;
  defaultLevel: PermissionLevel;
}

export const HEALTH_SECTIONS: CanonicalHealthSection[] = [
  { key: 'emergency', label: 'Emergency profile', tier: 'open', defaultLevel: 3 },
  { key: 'allergies', label: 'Allergies', tier: 'open', defaultLevel: 2 },
  { key: 'vaccinations', label: 'Vaccinations', tier: 'open', defaultLevel: 2 },
  { key: 'medications', label: 'Medications', tier: 'open', defaultLevel: 1 },
  { key: 'appointments', label: 'Appointments', tier: 'open', defaultLevel: 1 },
  { key: 'vital_signs', label: 'Vital signs', tier: 'open', defaultLevel: 1 },
  { key: 'dental', label: 'Dental', tier: 'open', defaultLevel: 1 },
  { key: 'vision', label: 'Vision', tier: 'open', defaultLevel: 1 },
  { key: 'chronic_conditions', label: 'Chronic conditions', tier: 'open', defaultLevel: 1 },
  { key: 'surgeries', label: 'Surgeries & procedures', tier: 'open', defaultLevel: 1 },
  { key: 'family_history', label: 'Family history', tier: 'open', defaultLevel: 1 },
  { key: 'lab_results', label: 'Lab results', tier: 'sensitive', defaultLevel: 0 },
  { key: 'prescriptions', label: 'Prescriptions', tier: 'sensitive', defaultLevel: 0 },
  { key: 'imaging_scans', label: 'Imaging & scans', tier: 'sensitive', defaultLevel: 0 },
  { key: 'mental_health', label: 'Mental health', tier: 'tier_a', defaultLevel: 0 },
  { key: 'sexual_reproductive', label: 'Sexual & reproductive', tier: 'tier_a', defaultLevel: 0 },
  { key: 'private_notes', label: 'Private health notes', tier: 'tier_a', defaultLevel: 0 },
];

export const PERMISSION_LEVEL_LABELS: Record<PermissionLevel, string> = {
  0: 'Hidden (0)',
  1: 'Locked (1)',
  2: 'View only (2)',
  3: 'Contributor (3)',
};

/**
 * Resolves effective partner visibility level enforcing Tier A and sensitive clinical caps.
 */
export function resolveSectionVisibility(
  sectionKey: string,
  configuredLevel: number | undefined,
): PermissionLevel {
  const section = HEALTH_SECTIONS.find((item) => item.key === sectionKey);
  if (!section || section.tier === 'tier_a') {
    return 0;
  }
  const raw = (configuredLevel ?? section.defaultLevel) as PermissionLevel;
  if (section.tier === 'sensitive' && raw > 2) {
    return 2;
  }
  if (raw < 0) return 0;
  if (raw > 3) return 3;
  return raw;
}

/**
 * Resolves effective visibility for a single item override atop its section visibility.
 */
export function resolveItemVisibility(
  sectionKey: string,
  sectionLevel: number | undefined,
  itemOverrideLevel: number | undefined,
): PermissionLevel {
  const base = resolveSectionVisibility(sectionKey, sectionLevel);
  if (base === 0) return 0;
  if (itemOverrideLevel === undefined) return base;
  return resolveSectionVisibility(sectionKey, itemOverrideLevel);
}

/**
 * Rule-based vital outlier & preventive care check replacing Claude AI (KNOT-051b / KNOT-062).
 */
export function evaluateVitalRuleAlert(
  metricType: string,
  primary: number,
  secondary?: number | null,
): { status: 'normal' | 'watch' | 'alert'; message: string } {
  if (metricType === 'bp') {
    const sys = primary;
    const dia = secondary ?? 80;
    if (sys >= 140 || dia >= 90) {
      return { status: 'alert', message: 'Elevated blood pressure — recheck after rest and consult a doctor if persistent.' };
    }
    if (sys < 90 || dia < 60) {
      return { status: 'watch', message: 'Lower blood pressure reading — hydrate and monitor if dizzy.' };
    }
    return { status: 'normal', message: 'Blood pressure is within typical resting range.' };
  }

  if (metricType === 'spo2') {
    if (primary < 94) {
      return { status: 'alert', message: 'Low SpO2 (<94%) — retest warm finger and seek clinical advice if repeated.' };
    }
    return { status: 'normal', message: 'Oxygen saturation looks healthy.' };
  }

  if (metricType === 'temperature') {
    if (primary >= 38.0) {
      return { status: 'watch', message: 'Fever range (>=38.0 C) — rest, hydrate, and track symptoms.' };
    }
    return { status: 'normal', message: 'Temperature is within normal range.' };
  }

  if (metricType === 'glucose') {
    if (primary > 180) {
      return { status: 'watch', message: 'Elevated blood glucose reading — log meal timing alongside it.' };
    }
    if (primary < 70) {
      return { status: 'alert', message: 'Low blood glucose (<70) — address promptly if symptomatic.' };
    }
    return { status: 'normal', message: 'Glucose reading logged cleanly.' };
  }

  if (metricType === 'heart_rate') {
    if (primary > 100 || primary < 50) {
      return { status: 'watch', message: 'Outside typical 50–100 bpm resting zone.' };
    }
    return { status: 'normal', message: 'Heart rate is in typical resting range.' };
  }

  return { status: 'normal', message: 'Logged to your private vitals timeline.' };
}

/**
 * Deterministic preventive checklist gaps replacing AI gap analysis (KNOT-062).
 */
export function evaluateHealthGaps(params: {
  hasAllergies: boolean;
  hasVaccinations: boolean;
  hasEmergencyCard: boolean;
  hasRecentVitals: boolean;
}): string[] {
  const gaps: string[] = [];
  if (!params.hasEmergencyCard) {
    gaps.push('Complete your Emergency Card (blood type, allergies, ICE contact) for offline QR readiness.');
  }
  if (!params.hasAllergies) {
    gaps.push('No allergy record logged yet — add known allergies or "None known".');
  }
  if (!params.hasVaccinations) {
    gaps.push('Log your key vaccinations (tetanus, flu, COVID, hepatitis) with dates.');
  }
  if (!params.hasRecentVitals) {
    gaps.push('Record a baseline BP, resting heart rate, or weight check this month.');
  }
  return gaps;
}
