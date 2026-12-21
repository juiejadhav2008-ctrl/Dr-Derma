import { memo } from 'react';
import { Circle, Ellipse, Line, Path, Polygon, Polyline, Rect, Svg } from 'react-native-svg';
import { ICONS, type IconName, type IconNode } from './icon-paths';
import { useTheme } from './theme';

const SHAPES: Record<string, React.ComponentType<object>> = {
  path: Path,
  circle: Circle,
  rect: Rect,
  line: Line,
  polyline: Polyline,
  polygon: Polygon,
  ellipse: Ellipse,
};

interface Props {
  name: IconName;
  size?: number;
  color?: string;
  filled?: boolean;
  weight?: number;
}

/** Decorative by default: the control around it carries the label for screen readers. */
export const Icon = memo(function Icon({ name, size = 22, color, filled, weight = 2 }: Props) {
  const { colors } = useTheme();
  const stroke = color ?? colors.text;
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={filled ? stroke : 'none'}
      stroke={stroke}
      strokeWidth={weight}
      strokeLinecap="round"
      strokeLinejoin="round"
      accessible={false}
      importantForAccessibility="no"
    >
      {(ICONS[name] as IconNode[]).map(([tag, attributes], index) => {
        const Shape = SHAPES[tag];
        return Shape ? <Shape key={index} {...attributes} /> : null;
      })}
    </Svg>
  );
});

export type { IconName };
