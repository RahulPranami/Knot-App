import Svg, { Circle, Ellipse, Line, Path, Rect } from 'react-native-svg';

import type { HouseState, PetMood, TreeStage } from '@/lib/bondEngine';

export interface BondWorldSceneProps {
  houseState: HouseState;
  treeStage: TreeStage;
  petType: 'cat' | 'dog' | 'fox' | 'bunny';
  petMood: PetMood;
  width?: number;
  height?: number;
}

const SKY_BY_HOUSE: Record<HouseState, string> = {
  high: '#FFF1F2',
  medium: '#FDF6F8',
  low: '#F3ECEF',
  crisis: '#E6DFE5',
  stormy: '#D7CDD6',
};

const WINDOW_BY_HOUSE: Record<HouseState, string> = {
  high: '#FBBF24',
  medium: '#FDE68A',
  low: '#D1C4CB',
  crisis: '#64748B',
  stormy: '#334155',
};

const STAGE_HEIGHT: Record<TreeStage, number> = {
  seed: 12,
  sprout: 24,
  sapling: 40,
  young: 56,
  flowering: 68,
  full: 78,
  ancient: 86,
};

/**
 * Vector SVG Bond World scene combining the 5-state House, 7-stage Tree, and 4-species Mood Pet.
 */
export function BondWorldScene({
  houseState,
  treeStage,
  petType,
  petMood,
  width = 300,
  height = 148,
}: BondWorldSceneProps) {
  const sky = SKY_BY_HOUSE[houseState];
  const windowGlow = WINDOW_BY_HOUSE[houseState];
  const treeTopOffset = 118 - STAGE_HEIGHT[treeStage];
  const canopyRadius = 10 + STAGE_HEIGHT[treeStage] * 0.25;
  const lushColor =
    houseState === 'crisis' || houseState === 'stormy'
      ? '#9CA3AF'
      : houseState === 'low'
        ? '#86EFAC'
        : '#34D399';

  return (
    <Svg width={width} height={height} viewBox="0 0 300 148">
      {/* Sky & ground */}
      <Rect x={0} y={0} width={300} height={148} rx={18} fill={sky} />
      <Path d="M0 116 Q150 104 300 116 L300 148 L0 148 Z" fill="#F2DCE3" />

      {/* Storm rain / high sun accent */}
      {houseState === 'high' ? (
        <Circle cx={256} cy={28} r={14} fill="#FCD34D" opacity={0.85} />
      ) : null}
      {houseState === 'crisis' || houseState === 'stormy' ? (
        <>
          <Line x1={48} y1={16} x2={42} y2={32} stroke="#94A3B8" strokeWidth={2} strokeLinecap="round" />
          <Line x1={88} y1={12} x2={82} y2={28} stroke="#94A3B8" strokeWidth={2} strokeLinecap="round" />
          <Line x1={232} y1={18} x2={226} y2={34} stroke="#94A3B8" strokeWidth={2} strokeLinecap="round" />
        </>
      ) : null}

      {/* Tree (KNOT-072 7 stages + health tint) */}
      <Line x1={234} y1={116} x2={234} y2={treeTopOffset + 12} stroke="#79354C" strokeWidth={6} strokeLinecap="round" />
      <Circle cx={234} cy={treeTopOffset + 10} r={canopyRadius} fill={lushColor} />
      {treeStage === 'flowering' || treeStage === 'full' || treeStage === 'ancient' ? (
        <>
          <Circle cx={224} cy={treeTopOffset + 4} r={3.5} fill="#E36064" />
          <Circle cx={245} cy={treeTopOffset + 12} r={3.5} fill="#EE696B" />
        </>
      ) : null}

      {/* House (KNOT-071 5 states) */}
      <Path d="M40 68 L94 28 L148 68 Z" fill="#79354C" />
      <Rect x={52} y={66} width={84} height={52} rx={4} fill="#FFFFFF" stroke="#E2C3CE" strokeWidth={2} />
      <Rect x={86} y={84} width={18} height={34} rx={3} fill="#E36064" />
      <Rect x={62} y={78} width={16} height={16} rx={3} fill={windowGlow} />
      <Rect x={112} y={78} width={16} height={16} rx={3} fill={windowGlow} />
      {houseState === 'stormy' ? (
        <Line x1={112} y1={78} x2={128} y2={94} stroke="#1E293B" strokeWidth={1.8} />
      ) : null}
      {houseState === 'high' ? (
        <>
          <Circle cx={58} cy={116} r={3.5} fill="#E36064" />
          <Circle cx={132} cy={116} r={3.5} fill="#EE696B" />
        </>
      ) : null}

      {/* Pet (cat / dog / fox / bunny + mood eyes/mouth) */}
      <Ellipse cx={175} cy={126} rx={20} ry={6} fill="#DFC3CD" />
      {petType === 'bunny' ? (
        <>
          <Ellipse cx={167} cy={80} rx={4} ry={12} fill="#FFFFFF" stroke="#55273D" strokeWidth={2} />
          <Ellipse cx={183} cy={80} rx={4} ry={12} fill="#FFFFFF" stroke="#55273D" strokeWidth={2} />
        </>
      ) : (
        <>
          <Path d="M161 96 L165 82 L173 92 Z" fill={petType === 'fox' ? '#E36064' : '#79354C'} />
          <Path d="M189 96 L185 82 L177 92 Z" fill={petType === 'fox' ? '#E36064' : '#79354C'} />
        </>
      )}
      <Circle
        cx={175}
        cy={106}
        r={16}
        fill={petType === 'fox' ? '#EE696B' : petType === 'dog' ? '#FDE68A' : '#FFFFFF'}
        stroke="#55273D"
        strokeWidth={2}
      />

      {/* Mood eyes */}
      {petMood === 'sleepy' ? (
        <>
          <Line x1={167} y1={104} x2={172} y2={104} stroke="#55273D" strokeWidth={2} strokeLinecap="round" />
          <Line x1={178} y1={104} x2={183} y2={104} stroke="#55273D" strokeWidth={2} strokeLinecap="round" />
        </>
      ) : (
        <>
          <Circle cx={169.5} cy={104} r={2} fill="#55273D" />
          <Circle cx={180.5} cy={104} r={2} fill="#55273D" />
        </>
      )}

      {/* Mood mouth */}
      {petMood === 'worried' || petMood === 'sad' || petMood === 'unwell' ? (
        <Path d="M170 113 Q175 109 180 113" stroke="#55273D" strokeWidth={2} fill="none" strokeLinecap="round" />
      ) : (
        <Path d="M170 110 Q175 115 180 110" stroke="#55273D" strokeWidth={2} fill="none" strokeLinecap="round" />
      )}
    </Svg>
  );
}
