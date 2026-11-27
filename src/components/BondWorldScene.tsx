import { useEffect } from 'react';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Ellipse, Line, Path, Rect } from 'react-native-svg';

import { type BondSeason, getBondSeason, type HouseState, type PetMood, type TreeStage } from '@/lib/bondEngine';

export interface BondWorldSceneProps {
  houseState: HouseState;
  treeStage: TreeStage;
  petType: 'cat' | 'dog' | 'fox' | 'bunny';
  petMood: PetMood;
  isLdr?: boolean;
  season?: BondSeason;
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
 * Vector SVG Bond World scene combining the 5-state House, 7-stage Tree, seasonal overlays, LDR bridge, and animated 4-species Mood Pet.
 */
export function BondWorldScene({
  houseState,
  treeStage,
  petType,
  petMood,
  isLdr = false,
  season = getBondSeason(),
  width = 300,
  height = 148,
}: BondWorldSceneProps) {
  const reducedMotion = useReducedMotion();
  const petBob = useSharedValue(0);

  useEffect(() => {
    if (reducedMotion || petMood === 'sleepy') {
      petBob.value = 0;
      return;
    }
    const amplitude = petMood === 'excited' || petMood === 'happy' ? -4 : -2;
    const duration = petMood === 'excited' ? 650 : 1250;
    petBob.value = withRepeat(
      withSequence(
        withTiming(amplitude, { duration, easing: Easing.inOut(Easing.ease) }),
        withTiming(0, { duration, easing: Easing.inOut(Easing.ease) }),
      ),
      -1,
      false,
    );
  }, [petBob, petMood, reducedMotion]);

  const petAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: petBob.value }],
  }));

  const sky = SKY_BY_HOUSE[houseState];
  const windowGlow = WINDOW_BY_HOUSE[houseState];
  const treeTopOffset = 118 - STAGE_HEIGHT[treeStage];
  const canopyRadius = 10 + STAGE_HEIGHT[treeStage] * 0.25;
  const isBareTree = houseState === 'crisis' || houseState === 'stormy';
  const lushColor = isBareTree
    ? '#B7A7AE'
    : season === 'autumn'
      ? '#E37C54'
      : houseState === 'low'
        ? '#86EFAC'
        : '#34D399';
  const seasonParticleColor =
    season === 'spring'
      ? '#F9A8D4'
      : season === 'summer'
        ? '#FDE047'
        : season === 'autumn'
          ? '#D97706'
          : '#FFFFFF';

  return (
    <Animated.View style={{ width, height, position: 'relative' }}>
      <Svg width={width} height={height} viewBox="0 0 300 148">
        {/* Sky & ground */}
        <Rect x={0} y={0} width={300} height={148} rx={18} fill={sky} />
        <Path d="M0 116 Q150 104 300 116 L300 148 L0 148 Z" fill={season === 'winter' ? '#F3EAEE' : '#F2DCE3'} />

        {/* Season accents & sun/storm */}
        {houseState === 'high' ? (
          <Circle cx={256} cy={28} r={14} fill="#FCD34D" opacity={0.85} />
        ) : null}
        {!isBareTree ? (
          <>
            <Circle cx={34} cy={24} r={3} fill={seasonParticleColor} opacity={0.8} />
            <Circle cx={142} cy={20} r={2.5} fill={seasonParticleColor} opacity={0.75} />
            <Circle cx={202} cy={34} r={3} fill={seasonParticleColor} opacity={0.7} />
          </>
        ) : (
          <>
            <Line x1={48} y1={16} x2={42} y2={32} stroke="#94A3B8" strokeWidth={2} strokeLinecap="round" />
            <Line x1={88} y1={12} x2={82} y2={28} stroke="#94A3B8" strokeWidth={2} strokeLinecap="round" />
            <Line x1={232} y1={18} x2={226} y2={34} stroke="#94A3B8" strokeWidth={2} strokeLinecap="round" />
          </>
        )}

        {/* Tree (KNOT-072 7 stages x lush/normal/bare variants) */}
        <Line x1={236} y1={116} x2={236} y2={treeTopOffset + 12} stroke="#79354C" strokeWidth={6} strokeLinecap="round" />
        {isBareTree ? (
          <>
            <Line x1={236} y1={treeTopOffset + 28} x2={222} y2={treeTopOffset + 12} stroke="#79354C" strokeWidth={3} strokeLinecap="round" />
            <Line x1={236} y1={treeTopOffset + 22} x2={252} y2={treeTopOffset + 8} stroke="#79354C" strokeWidth={3} strokeLinecap="round" />
            <Circle cx={236} cy={treeTopOffset + 10} r={canopyRadius * 0.72} fill={lushColor} opacity={0.45} />
          </>
        ) : (
          <Circle cx={236} cy={treeTopOffset + 10} r={canopyRadius} fill={lushColor} />
        )}
        {!isBareTree && (treeStage === 'flowering' || treeStage === 'full' || treeStage === 'ancient') ? (
          <>
            <Circle cx={225} cy={treeTopOffset + 4} r={3.5} fill="#E36064" />
            <Circle cx={247} cy={treeTopOffset + 12} r={3.5} fill="#EE696B" />
          </>
        ) : null}

        {/* House (KNOT-071 5 states & KNOT-077 LDR rose/plum twin windows + bridge) */}
        <Rect x={118} y={38} width={10} height={18} rx={2} fill="#79354C" />
        <Path d="M40 68 L94 28 L148 68 Z" fill="#79354C" />
        <Rect x={52} y={66} width={84} height={52} rx={4} fill="#FFFFFF" stroke="#E2C3CE" strokeWidth={2} />
        <Rect x={86} y={84} width={18} height={34} rx={3} fill="#E36064" />
        <Rect x={62} y={78} width={16} height={16} rx={3} fill={isLdr ? '#F43F5E' : windowGlow} />
        <Rect x={112} y={78} width={16} height={16} rx={3} fill={isLdr ? '#79354C' : windowGlow} />
        {isLdr ? (
          <Path d="M78 86 Q95 76 112 86" stroke="#BE3F44" strokeWidth={2} fill="none" strokeDasharray="3 2" />
        ) : null}
        {houseState === 'stormy' ? (
          <Line x1={112} y1={78} x2={128} y2={94} stroke="#1E293B" strokeWidth={1.8} />
        ) : null}
        {houseState === 'high' ? (
          <>
            <Circle cx={123} cy={30} r={3} fill="#F9A8D4" opacity={0.75} />
            <Circle cx={58} cy={116} r={3.5} fill="#E36064" />
            <Circle cx={132} cy={116} r={3.5} fill="#EE696B" />
          </>
        ) : null}

        {/* Ground shadow under pet */}
        <Ellipse cx={175} cy={126} rx={20} ry={6} fill="#DFC3CD" />
      </Svg>

      {/* Animated Pet layer */}
      <Animated.View
        pointerEvents="none"
        style={[{ position: 'absolute', left: 0, top: 0, width, height }, petAnimatedStyle]}>
        <Svg width={width} height={height} viewBox="0 0 300 148">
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
          {petMood === 'worried' || petMood === 'sad' || petMood === 'unwell' ? (
            <Path d="M170 113 Q175 109 180 113" stroke="#55273D" strokeWidth={2} fill="none" strokeLinecap="round" />
          ) : (
            <Path d="M170 110 Q175 115 180 110" stroke="#55273D" strokeWidth={2} fill="none" strokeLinecap="round" />
          )}
        </Svg>
      </Animated.View>
    </Animated.View>
  );
}
