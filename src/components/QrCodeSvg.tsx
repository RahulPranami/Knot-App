import QRCode from 'qrcode';
import { useMemo } from 'react';
import { View } from 'react-native';
import Svg, { Rect } from 'react-native-svg';

import { knotTheme } from '@/lib/theme';

export interface QrCodeSvgProps {
  value: string;
  size?: number;
  color?: string;
  backgroundColor?: string;
}

/**
 * Pure vector SVG QR code renderer powered by `qrcode` BitMatrix + `react-native-svg`.
 */
export function QrCodeSvg({
  value,
  size = 156,
  color = knotTheme.plumDeep,
  backgroundColor = '#FFFFFF',
}: QrCodeSvgProps) {
  const matrix = useMemo(() => {
    const qr = QRCode.create(value, { errorCorrectionLevel: 'M' });
    const count = qr.modules.size;
    const cells: { x: number; y: number }[] = [];
    for (let r = 0; r < count; r += 1) {
      for (let c = 0; c < count; c += 1) {
        if (qr.modules.get(r, c)) {
          cells.push({ x: c, y: r });
        }
      }
    }
    return { count, cells };
  }, [value]);

  const quiet = 2;
  const viewSize = matrix.count + quiet * 2;

  return (
    <View
      style={{
        padding: 10,
        borderRadius: 16,
        backgroundColor,
        borderWidth: 1,
        borderColor: knotTheme.border,
      }}>
      <Svg width={size} height={size} viewBox={`0 0 ${viewSize} ${viewSize}`}>
        <Rect x={0} y={0} width={viewSize} height={viewSize} fill={backgroundColor} />
        {matrix.cells.map((cell) => (
          <Rect
            key={`${cell.x}-${cell.y}`}
            x={cell.x + quiet}
            y={cell.y + quiet}
            width={1.03}
            height={1.03}
            fill={color}
          />
        ))}
      </Svg>
    </View>
  );
}
