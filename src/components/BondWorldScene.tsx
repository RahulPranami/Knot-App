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
import Svg, {
  Circle,
  Defs,
  Ellipse,
  Line,
  LinearGradient,
  Path,
  Rect,
  Stop,
} from 'react-native-svg';

import {
  type BondSeason,
  getBondSeason,
  type HouseState,
  type PetMood,
  type TreeStage,
} from '@/lib/bondEngine';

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

const SKY_GRADIENT_BY_HOUSE: Record<HouseState, [string, string]> = {
  high: ['#FFE8EE', '#FFF9FA'],
  medium: ['#F8EBF0', '#FFF9FA'],
  low: ['#EFE6EB', '#FBF5F7'],
  crisis: ['#DED6DC', '#EFEAED'],
  stormy: ['#CBC1CC', '#E2DAE3'],
};

const WINDOW_BY_HOUSE: Record<HouseState, string> = {
  high: '#FBBF24',
  medium: '#FDE68A',
  low: '#D6C9D0',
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
 * Vector SVG Bond World scene combining layered aurora sky, rolling hills, 5-state House,
 * 7-stage Tree, seasonal particles, LDR twin-window bridge, and animated 4-species Mood Pet.
 */
export function BondWorldScene({
  houseState,
  treeStage,
  petType,
  petMood,
  isLdr = false,
  season = getBondSeason(),
  width = 300,
  height = 152,
}: BondWorldSceneProps) {
  const reducedMotion = useReducedMotion();
  const petBob = useSharedValue(0);

  useEffect(() => {
    if (reducedMotion || petMood === 'sleepy') {
      petBob.value = 0;
      return;
    }
    const amplitude = petMood === 'excited' || petMood === 'happy' ? -4 : -2;
    const duration = petMood === 'excited' ? 680 : 1350;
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

  const [skyTop, skyBottom] = SKY_GRADIENT_BY_HOUSE[houseState];
  const windowGlow = WINDOW_BY_HOUSE[houseState];
  const treeTopOffset = 116 - STAGE_HEIGHT[treeStage];
  const canopyRadius = 11 + STAGE_HEIGHT[treeStage] * 0.25;
  const isBareTree = houseState === 'crisis' || houseState === 'stormy';
  const lushColor = isBareTree
    ? '#B7A7AE'
    : season === 'autumn'
      ? '#E37C54'
      : houseState === 'low'
        ? '#86EFAC'
        : '#34D399';
  const lushHighlight = isBareTree
    ? '#C9BCC2'
    : season === 'autumn'
      ? '#F59E6C'
      : houseState === 'low'
        ? '#BBF7D0'
        : '#6EE7B7';
  const seasonParticleColor =
    season === 'spring'
      ? '#F472B6'
      : season === 'summer'
        ? '#FACC15'
        : season === 'autumn'
          ? '#D97706'
          : '#FFFFFF';

  const petFill =
    petType === 'fox'
      ? '#F27D6D'
      : petType === 'dog'
        ? '#FDE68A'
        : petType === 'bunny'
          ? '#FFFDFE'
          : '#FFFFFF';

  return (
    <Animated.View style={{ width, height, position: 'relative' }}>
      <Svg width={width} height={height} viewBox="0 0 300 152">
        <Defs>
          <LinearGradient id="knotSky" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor={skyTop} />
            <Stop offset="100%" stopColor={skyBottom} />
          </LinearGradient>
          <LinearGradient id="knotHill" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor={season === 'winter' ? '#F5EFF2' : '#F6E2E8'} />
            <Stop offset="100%" stopColor={season === 'winter' ? '#E9DDE3' : '#ECCBD6'} />
          </LinearGradient>
        </Defs>

        {/* Layered sky & rolling horizon */}
        <Rect x={0} y={0} width={300} height={152} rx={18} fill="url(#knotSky)" />
        <Path
          d="M0 118 Q85 104 175 114 T300 112 L300 152 L0 152 Z"
          fill="#F9EDF1"
          opacity={0.75}
        />
        <Path
          d="M0 120 Q145 104 300 120 L300 152 L0 152 Z"
          fill="url(#knotHill)"
        />

        {/* Sun / clouds / storm rain */}
        {houseState === 'high' ? (
          <>
            <Circle cx={256} cy={30} r={20} fill="#FDE68A" opacity={0.45} />
            <Circle cx={256} cy={30} r={13} fill="#FCD34D" opacity={0.95} />
          </>
        ) : null}
        {!isBareTree ? (
          <>
            <Path
              d="M28 36 Q34 26 44 28 Q50 20 60 26 Q68 26 70 36 Z"
              fill="#FFFFFF"
              opacity={0.85}
            />
            <Path
              d="M168 28 Q174 20 183 22 Q188 15 196 20 Q203 20 205 28 Z"
              fill="#FFFFFF"
              opacity={0.72}
            />
            <Circle cx={40} cy={52} r={2.5} fill={seasonParticleColor} opacity={0.8} />
            <Circle cx={148} cy={22} r={2.5} fill={seasonParticleColor} opacity={0.75} />
            <Circle cx={212} cy={42} r={2.8} fill={seasonParticleColor} opacity={0.7} />
          </>
        ) : (
          <>
            <Path
              d="M36 28 Q45 16 58 20 Q68 12 80 20 Q88 22 90 30 Z"
              fill="#B6ACB5"
              opacity={0.8}
            />
            <Line x1={48} y1={34} x2={42} y2={48} stroke="#94A3B8" strokeWidth={2} strokeLinecap="round" />
            <Line x1={68} y1={34} x2={62} y2={48} stroke="#94A3B8" strokeWidth={2} strokeLinecap="round" />
            <Line x1={232} y1={20} x2={226} y2={36} stroke="#94A3B8" strokeWidth={2} strokeLinecap="round" />
          </>
        )}

        {/* Tree (KNOT-072 7 stages x lush/normal/bare) */}
        <Path
          d={`M232 120 Q235 110 236 ${treeTopOffset + 14} Q238 110 241 120 Z`}
          fill="#79354C"
        />
        <Line
          x1={236.5}
          y1={120}
          x2={236.5}
          y2={treeTopOffset + 12}
          stroke="#79354C"
          strokeWidth={6}
          strokeLinecap="round"
        />
        {isBareTree ? (
          <>
            <Line x1={236} y1={treeTopOffset + 28} x2={222} y2={treeTopOffset + 12} stroke="#79354C" strokeWidth={3} strokeLinecap="round" />
            <Line x1={236} y1={treeTopOffset + 22} x2={252} y2={treeTopOffset + 8} stroke="#79354C" strokeWidth={3} strokeLinecap="round" />
            <Circle cx={236} cy={treeTopOffset + 10} r={canopyRadius * 0.72} fill={lushColor} opacity={0.45} />
          </>
        ) : (
          <>
            <Circle cx={236} cy={treeTopOffset + 11} r={canopyRadius} fill={lushColor} />
            <Circle cx={228} cy={treeTopOffset + 7} r={canopyRadius * 0.62} fill={lushHighlight} opacity={0.7} />
          </>
        )}
        {!isBareTree && (treeStage === 'flowering' || treeStage === 'full' || treeStage === 'ancient') ? (
          <>
            <Circle cx={224} cy={treeTopOffset + 5} r={3.5} fill="#E36064" />
            <Circle cx={246} cy={treeTopOffset + 13} r={3.5} fill="#EE696B" />
            <Circle cx={238} cy={treeTopOffset - 1} r={2.8} fill="#F9A8D4" />
          </>
        ) : null}

        {/* Cozy Cottage (KNOT-071 5 states & KNOT-077 LDR bridge) */}
        <Rect x={118} y={36} width={11} height={20} rx={2.5} fill="#55273D" />
        <Rect x={116} y={35} width={15} height={4} rx={2} fill="#79354C" />
        {/* Roof + trim */}
        <Path d="M38 70 L94 26 L150 70 Z" fill="#79354C" />
        <Path d="M36 70 L94 25 L152 70" stroke="#55273D" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        {/* Walls & stone doorstep */}
        <Rect x={50} y={68} width={88} height={52} rx={5} fill="#FFFFFF" stroke="#DFBAC7" strokeWidth={2} />
        <Rect x={80} y={118} width={28} height={5} rx={2.5} fill="#DFBAC7" />
        {/* Door + brass handle */}
        <Rect x={85} y={84} width={18} height={34} rx={4} fill="#E36064" />
        <Circle cx={99} cy={101} r={1.6} fill="#FDE68A" />
        {/* Windows */}
        <Rect x={60} y={78} width={17} height={17} rx={3.5} fill={isLdr ? '#F43F5E' : windowGlow} stroke="#DFBAC7" strokeWidth={1.2} />
        <Rect x={111} y={78} width={17} height={17} rx={3.5} fill={isLdr ? '#79354C' : windowGlow} stroke="#DFBAC7" strokeWidth={1.2} />
        <Line x1={68.5} y1={78} x2={68.5} y2={95} stroke="#FFFFFF" strokeWidth={1.1} opacity={0.7} />
        <Line x1={119.5} y1={78} x2={119.5} y2={95} stroke="#FFFFFF" strokeWidth={1.1} opacity={0.7} />

        {isLdr ? (
          <Path
            d="M77 86 Q94 74 111 86"
            stroke="#B83238"
            strokeWidth={2}
            fill="none"
            strokeDasharray="3 2"
          />
        ) : null}
        {houseState === 'stormy' ? (
          <Line x1={112} y1={79} x2={127} y2={94} stroke="#1E293B" strokeWidth={1.8} />
        ) : null}
        {houseState === 'high' ? (
          <>
            <Circle cx={124} cy={27} r={3.2} fill="#F9A8D4" opacity={0.75} />
            <Circle cx={129} cy={20} r={2.3} fill="#F9A8D4" opacity={0.55} />
            <Circle cx={56} cy={118} r={3.6} fill="#E36064" />
            <Circle cx={63} cy={119} r={2.6} fill="#F9A8D4" />
            <Circle cx={133} cy={118} r={3.6} fill="#EE696B" />
          </>
        ) : null}

        {/* Ground shadow under pet */}
        <Ellipse cx={176} cy={130} rx={21} ry={6} fill="#D9B9C5" />
      </Svg>

      {/* Expressive Animated Pet layer */}
      <Animated.View
        pointerEvents="none"
        style={[{ position: 'absolute', left: 0, top: 0, width, height }, petAnimatedStyle]}>
        <Svg width={width} height={height} viewBox="0 0 300 152">
          {/* Tail */}
          <Path
            d="M190 116 Q204 112 200 100"
            stroke="#55273D"
            strokeWidth={3.5}
            strokeLinecap="round"
            fill="none"
          />
          {/* Body */}
          <Ellipse
            cx={176}
            cy={118}
            rx={14}
            ry={11}
            fill={petFill}
            stroke="#55273D"
            strokeWidth={2}
          />
          {/* Ears */}
          {petType === 'bunny' ? (
            <>
              <Ellipse cx={168} cy={78} rx={4.2} ry={13} fill={petFill} stroke="#55273D" strokeWidth={2} />
              <Ellipse cx={184} cy={78} rx={4.2} ry={13} fill={petFill} stroke="#55273D" strokeWidth={2} />
              <Ellipse cx={168} cy={79} rx={2} ry={8} fill="#F9A8D4" opacity={0.65} />
              <Ellipse cx={184} cy={79} rx={2} ry={8} fill="#F9A8D4" opacity={0.65} />
            </>
          ) : (
            <>
              <Path d="M161 96 L165 81 L174 92 Z" fill={petType === 'fox' ? '#E36064' : '#79354C'} stroke="#55273D" strokeWidth={1.6} strokeLinejoin="round" />
              <Path d="M191 96 L187 81 L178 92 Z" fill={petType === 'fox' ? '#E36064' : '#79354C'} stroke="#55273D" strokeWidth={1.6} strokeLinejoin="round" />
            </>
          )}
          {/* Head */}
          <Circle
            cx={176}
            cy={104}
            r={16}
            fill={petFill}
            stroke="#55273D"
            strokeWidth={2}
          />
          {/* Rosy cheeks */}
          <Ellipse cx={165.5} cy={107} rx={3} ry={1.8} fill="#F9A8D4" opacity={0.75} />
          <Ellipse cx={186.5} cy={107} rx={3} ry={1.8} fill="#F9A8D4" opacity={0.75} />
          {/* Eyes */}
          {petMood === 'sleepy' ? (
            <>
              <Line x1={168} y1={102} x2={173} y2={102} stroke="#55273D" strokeWidth={2} strokeLinecap="round" />
              <Line x1={179} y1={102} x2={184} y2={102} stroke="#55273D" strokeWidth={2} strokeLinecap="round" />
            </>
          ) : (
            <>
              <Circle cx={170.5} cy={102} r={2.2} fill="#55273D" />
              <Circle cx={181.5} cy={102} r={2.2} fill="#55273D" />
              <Circle cx={171.2} cy={101.2} r={0.7} fill="#FFFFFF" />
              <Circle cx={182.2} cy={101.2} r={0.7} fill="#FFFFFF" />
            </>
          )}
          {/* Mouth */}
          {petMood === 'worried' || petMood === 'sad' || petMood === 'unwell' ? (
            <Path d="M171 112 Q176 108 181 112" stroke="#55273D" strokeWidth={2} fill="none" strokeLinecap="round" />
          ) : (
            <Path d="M171 109 Q176 114 181 109" stroke="#55273D" strokeWidth={2} fill="none" strokeLinecap="round" />
          )}
          {/* Mood sparkle for happy/excited */}
          {petMood === 'happy' || petMood === 'excited' ? (
            <Path d="M198 86 L200 90 L204 92 L200 94 L198 98 L196 94 L192 92 L196 90 Z" fill="#E36064" />
          ) : null}
        </Svg>
      </Animated.View>
    </Animated.View>
  );
}
