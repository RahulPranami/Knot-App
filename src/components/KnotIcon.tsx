import { type ColorValue } from 'react-native';
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';

export type KnotIconName =
  | 'flame'
  | 'message'
  | 'book'
  | 'calendar'
  | 'more'
  | 'heart'
  | 'smile'
  | 'laugh'
  | 'sparkles'
  | 'lock'
  | 'unlock'
  | 'pin'
  | 'check'
  | 'plus'
  | 'play'
  | 'moon'
  | 'droplets'
  | 'utensils'
  | 'cart'
  | 'home'
  | 'bolt'
  | 'plane'
  | 'gift'
  | 'box'
  | 'target'
  | 'camera'
  | 'qr'
  | 'refresh'
  | 'shield'
  | 'alert'
  | 'chevron-left'
  | 'chevron-right'
  | 'eye'
  | 'eye-off'
  | 'clock'
  | 'search'
  | 'wallet'
  | 'activity'
  | 'users'
  | 'edit'
  | 'send'
  | 'info';

export interface KnotIconProps {
  name: KnotIconName | string;
  size?: number;
  color?: ColorValue;
  filled?: boolean;
  /** Decorative icons alongside visible text should stay hidden from screen readers. */
  decorative?: boolean;
}

/**
 * Canonical SVG icon primitive (react-native-svg). Replaces all Unicode emojis and text arrows across Knot.
 */
export function KnotIcon({
  name,
  size = 18,
  color = '#55273D',
  filled = false,
  decorative = true,
}: KnotIconProps) {
  const strokeWidth = 2;
  const fill = filled ? color : 'none';

  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      accessible={!decorative}
      importantForAccessibility={decorative ? 'no-hide-descendants' : 'auto'}
      accessibilityElementsHidden={decorative}>
      {name === 'flame' ? (
        <Path
          d="M12 2C9.5 6 6 8.5 6 13.5C6 17.5 8.7 21 12 21C15.3 21 18 17.5 18 13.5C18 10.5 16.5 8.2 14.8 6.5C14.5 8.3 13.5 9.2 12.2 9.5C12.8 7.3 12.6 4.6 12 2Z"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill={filled ? color : 'none'}
        />
      ) : null}

      {name === 'message' ? (
        <Path
          d="M21 12C21 16.4 17 20 12 20C10.3 20 8.7 19.6 7.3 18.8L3 20L4.3 16.2C3.5 14.9 3 13.5 3 12C3 7.6 7 4 12 4C17 4 21 7.6 21 12Z"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill={fill}
        />
      ) : null}

      {name === 'book' ? (
        <>
          <Path
            d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <Path
            d="M6.5 2H20V22H6.5A2.5 2.5 0 0 1 4 19.5V4.5A2.5 2.5 0 0 1 6.5 2Z"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill={fill}
          />
        </>
      ) : null}

      {name === 'calendar' ? (
        <>
          <Rect x={3} y={4} width={18} height={18} rx={3} stroke={color} strokeWidth={strokeWidth} />
          <Line x1={16} y1={2} x2={16} y2={6} stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
          <Line x1={8} y1={2} x2={8} y2={6} stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
          <Line x1={3} y1={10} x2={21} y2={10} stroke={color} strokeWidth={strokeWidth} />
        </>
      ) : null}

      {name === 'more' ? (
        <>
          <Circle cx={5} cy={12} r={1.8} fill={color} />
          <Circle cx={12} cy={12} r={1.8} fill={color} />
          <Circle cx={19} cy={12} r={1.8} fill={color} />
        </>
      ) : null}

      {name === 'heart' ? (
        <Path
          d="M12 20.5C12 20.5 4 15.2 4 9.2C4 6.5 6.1 4.5 8.7 4.5C10.3 4.5 11.4 5.3 12 6.3C12.6 5.3 13.7 4.5 15.3 4.5C17.9 4.5 20 6.5 20 9.2C20 15.2 12 20.5 12 20.5Z"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill={fill}
        />
      ) : null}

      {name === 'smile' ? (
        <>
          <Circle cx={12} cy={12} r={9} stroke={color} strokeWidth={strokeWidth} />
          <Path d="M8.5 14.5C9.5 16 11 16.5 12 16.5C13 16.5 14.5 16 15.5 14.5" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
          <Circle cx={9} cy={10} r={1} fill={color} />
          <Circle cx={15} cy={10} r={1} fill={color} />
        </>
      ) : null}

      {name === 'laugh' ? (
        <>
          <Circle cx={12} cy={12} r={9} stroke={color} strokeWidth={strokeWidth} />
          <Path d="M8 14H16C15.5 16.2 14 17.5 12 17.5C10 17.5 8.5 16.2 8 14Z" stroke={color} strokeWidth={strokeWidth} strokeLinejoin="round" />
          <Path d="M8 9.5L10 10.5L8 11.5" stroke={color} strokeWidth={1.6} strokeLinecap="round" />
          <Path d="M16 9.5L14 10.5L16 11.5" stroke={color} strokeWidth={1.6} strokeLinecap="round" />
        </>
      ) : null}

      {name === 'sparkles' ? (
        <>
          <Path
            d="M12 3L13.8 8.2L19 10L13.8 11.8L12 17L10.2 11.8L5 10L10.2 8.2L12 3Z"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinejoin="round"
            fill={fill}
          />
          <Path d="M19 16L19.7 18.3L22 19L19.7 19.7L19 22L18.3 19.7L16 19L18.3 18.3L19 16Z" fill={color} />
        </>
      ) : null}

      {name === 'lock' ? (
        <>
          <Rect x={5} y={11} width={14} height={10} rx={2.5} stroke={color} strokeWidth={strokeWidth} />
          <Path d="M8 11V7A4 4 0 0 1 16 7V11" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
        </>
      ) : null}

      {name === 'unlock' ? (
        <>
          <Rect x={5} y={11} width={14} height={10} rx={2.5} stroke={color} strokeWidth={strokeWidth} />
          <Path d="M8 11V7A4 4 0 0 1 15.6 5.5" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
        </>
      ) : null}

      {name === 'pin' ? (
        <>
          <Path
            d="M12 21S6 14.5 6 9.5A6 6 0 1 1 18 9.5C18 14.5 12 21 12 21Z"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinejoin="round"
          />
          <Circle cx={12} cy={9.5} r={2} fill={color} />
        </>
      ) : null}

      {name === 'check' ? (
        <Path
          d="M5 12.5L9.5 17L19 7.5"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : null}

      {name === 'plus' ? (
        <>
          <Line x1={12} y1={5} x2={12} y2={19} stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
          <Line x1={5} y1={12} x2={19} y2={12} stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
        </>
      ) : null}

      {name === 'play' ? (
        <Path
          d="M7 5L19 12L7 19V5Z"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinejoin="round"
          fill={fill}
        />
      ) : null}

      {name === 'moon' ? (
        <Path
          d="M20 14.5A8.5 8.5 0 0 1 9.5 4A8.5 8.5 0 1 0 20 14.5Z"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinejoin="round"
          fill={fill}
        />
      ) : null}

      {name === 'droplets' ? (
        <Path
          d="M12 3C12 3 6.5 9.5 6.5 14A5.5 5.5 0 0 0 17.5 14C17.5 9.5 12 3 12 3Z"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinejoin="round"
          fill={fill}
        />
      ) : null}

      {name === 'utensils' ? (
        <>
          <Path d="M6 3V11M9 3V11M6 7H9M7.5 11V21" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
          <Path d="M16 3C18.5 5 18.5 10 16 12V21" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
        </>
      ) : null}

      {name === 'cart' ? (
        <>
          <Path d="M3 4H5L7.5 15H18.5L20.5 7H6" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
          <Circle cx={9} cy={19} r={1.5} fill={color} />
          <Circle cx={17} cy={19} r={1.5} fill={color} />
        </>
      ) : null}

      {name === 'home' ? (
        <Path
          d="M3 10.5L12 3L21 10.5V20A1 1 0 0 1 20 21H15V14H9V21H4A1 1 0 0 1 3 20V10.5Z"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinejoin="round"
          fill={fill}
        />
      ) : null}

      {name === 'bolt' ? (
        <Path
          d="M13 2L5 13H12L11 22L19 11H12L13 2Z"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinejoin="round"
          fill={fill}
        />
      ) : null}

      {name === 'plane' ? (
        <Path
          d="M21 3L3 10L10 13L13 20L21 3Z"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinejoin="round"
          fill={fill}
        />
      ) : null}

      {name === 'gift' ? (
        <>
          <Rect x={3} y={8} width={18} height={4} rx={1} stroke={color} strokeWidth={strokeWidth} />
          <Rect x={5} y={12} width={14} height={9} rx={1} stroke={color} strokeWidth={strokeWidth} />
          <Line x1={12} y1={8} x2={12} y2={21} stroke={color} strokeWidth={strokeWidth} />
        </>
      ) : null}

      {name === 'box' || !KNOWN_ICONS.has(name) ? (
        <>
          <Rect x={4} y={5} width={16} height={14} rx={2} stroke={color} strokeWidth={strokeWidth} />
          <Line x1={4} y1={10} x2={20} y2={10} stroke={color} strokeWidth={strokeWidth} />
        </>
      ) : null}

      {name === 'target' ? (
        <>
          <Circle cx={12} cy={12} r={8.5} stroke={color} strokeWidth={strokeWidth} />
          <Circle cx={12} cy={12} r={4.5} stroke={color} strokeWidth={strokeWidth} />
          <Circle cx={12} cy={12} r={1.5} fill={color} />
        </>
      ) : null}

      {name === 'camera' ? (
        <>
          <Path d="M4 8H7L9 5H15L17 8H20A2 2 0 0 1 22 10V18A2 2 0 0 1 20 20H4A2 2 0 0 1 2 18V10A2 2 0 0 1 4 8Z" stroke={color} strokeWidth={strokeWidth} />
          <Circle cx={12} cy={13.5} r={3.2} stroke={color} strokeWidth={strokeWidth} />
        </>
      ) : null}

      {name === 'qr' ? (
        <>
          <Rect x={3} y={3} width={7} height={7} rx={1} stroke={color} strokeWidth={strokeWidth} />
          <Rect x={14} y={3} width={7} height={7} rx={1} stroke={color} strokeWidth={strokeWidth} />
          <Rect x={3} y={14} width={7} height={7} rx={1} stroke={color} strokeWidth={strokeWidth} />
          <Rect x={15} y={15} width={5} height={5} fill={color} />
        </>
      ) : null}

      {name === 'refresh' ? (
        <Path
          d="M20 11A8 8 0 0 0 6.5 6.5L4 9M4 4V9H9M4 13A8 8 0 0 0 17.5 17.5L20 15M20 20V15H15"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : null}

      {name === 'shield' ? (
        <Path
          d="M12 3L19 6V11C19 16 15.8 19.5 12 21C8.2 19.5 5 16 5 11V6L12 3Z"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinejoin="round"
        />
      ) : null}

      {name === 'alert' ? (
        <>
          <Circle cx={12} cy={12} r={9} stroke={color} strokeWidth={strokeWidth} />
          <Line x1={12} y1={8} x2={12} y2={13} stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
          <Circle cx={12} cy={16.5} r={1} fill={color} />
        </>
      ) : null}

      {name === 'chevron-left' ? (
        <Path
          d="M15 6L9 12L15 18"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : null}

      {name === 'chevron-right' ? (
        <Path
          d="M9 6L15 12L9 18"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : null}

      {name === 'eye' ? (
        <>
          <Path
            d="M2 12C4.5 7.5 8 5.5 12 5.5C16 5.5 19.5 7.5 22 12C19.5 16.5 16 18.5 12 18.5C8 18.5 4.5 16.5 2 12Z"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinejoin="round"
          />
          <Circle cx={12} cy={12} r={3} stroke={color} strokeWidth={strokeWidth} />
        </>
      ) : null}

      {name === 'eye-off' ? (
        <>
          <Path
            d="M3 3L21 21M10.6 10.6A2.5 2.5 0 0 0 13.4 13.4M6.5 6.5C4.5 7.9 3 9.8 2 12C4.5 16.5 8 18.5 12 18.5C13.9 18.5 15.6 18 17.2 17.1M9.9 5.8C10.6 5.6 11.3 5.5 12 5.5C16 5.5 19.5 7.5 22 12C21.3 13.3 20.5 14.4 19.5 15.3"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      ) : null}

      {name === 'clock' ? (
        <>
          <Circle cx={12} cy={12} r={9} stroke={color} strokeWidth={strokeWidth} />
          <Path d="M12 7V12L15.5 14" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
        </>
      ) : null}

      {name === 'search' ? (
        <>
          <Circle cx={11} cy={11} r={7} stroke={color} strokeWidth={strokeWidth} />
          <Line x1={16.5} y1={16.5} x2={21} y2={21} stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
        </>
      ) : null}

      {name === 'wallet' ? (
        <>
          <Rect x={3} y={6} width={18} height={13} rx={2.5} stroke={color} strokeWidth={strokeWidth} />
          <Path d="M16 12.5H21V14.5H16A1 1 0 0 1 16 12.5Z" stroke={color} strokeWidth={strokeWidth} />
          <Path d="M5 6V5A2 2 0 0 1 7 3H17" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
        </>
      ) : null}

      {name === 'activity' ? (
        <Path
          d="M3 12H7L10 5L14 19L17 12H21"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : null}

      {name === 'users' ? (
        <>
          <Circle cx={9} cy={8.5} r={3} stroke={color} strokeWidth={strokeWidth} />
          <Path d="M3.5 19.5C3.5 16.5 6 14.5 9 14.5C12 14.5 14.5 16.5 14.5 19.5" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
          <Circle cx={16.5} cy={9.5} r={2.3} stroke={color} strokeWidth={strokeWidth} />
          <Path d="M16 14.8C18.5 15.1 20.5 16.9 20.5 19.5" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
        </>
      ) : null}

      {name === 'edit' ? (
        <Path
          d="M4 20H8L18.5 9.5A2.1 2.1 0 0 0 15.5 6.5L5 17V20Z"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinejoin="round"
        />
      ) : null}

      {name === 'send' ? (
        <Path
          d="M21 3L10 14M21 3L14 21L10 14L3 10L21 3Z"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : null}

      {name === 'info' ? (
        <>
          <Circle cx={12} cy={12} r={9} stroke={color} strokeWidth={strokeWidth} />
          <Line x1={12} y1={11} x2={12} y2={16} stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
          <Circle cx={12} cy={8} r={1} fill={color} />
        </>
      ) : null}
    </Svg>
  );
}

const KNOWN_ICONS = new Set([
  'flame',
  'message',
  'book',
  'calendar',
  'more',
  'heart',
  'smile',
  'laugh',
  'sparkles',
  'lock',
  'unlock',
  'pin',
  'check',
  'plus',
  'play',
  'moon',
  'droplets',
  'utensils',
  'cart',
  'home',
  'bolt',
  'plane',
  'gift',
  'box',
  'target',
  'camera',
  'qr',
  'refresh',
  'shield',
  'alert',
  'chevron-left',
  'chevron-right',
  'eye',
  'eye-off',
  'clock',
  'search',
  'wallet',
  'activity',
  'users',
  'edit',
  'send',
  'info',
]);
