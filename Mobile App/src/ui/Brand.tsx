import { Circle, Defs, LinearGradient, Path, Stop, Svg } from 'react-native-svg';
import { BRAND_GRADIENT } from './palette';

// Same shape as tools/make-brand-art.mjs, so the splash logo and this one line up exactly
const star = (x: number, y: number, r: number) => {
  const q = r * 0.17;
  return `M${x} ${y - r}Q${x + q} ${y - q} ${x + r} ${y}Q${x + q} ${y + q} ${x} ${y + r}Q${x - q} ${y + q} ${x - r} ${y}Q${x - q} ${y - q} ${x} ${y - r}Z`;
};

export function BrandMark({ size = 64 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" accessible={false}>
      <Defs>
        <LinearGradient id="brand" gradientUnits="userSpaceOnUse" x1={8} y1={12} x2={92} y2={92}>
          <Stop offset={0} stopColor={BRAND_GRADIENT[0]} />
          <Stop offset={1} stopColor={BRAND_GRADIENT[1]} />
        </LinearGradient>
      </Defs>
      <Path d={`${star(45, 54, 39)}${star(82, 19, 14)}`} fill="url(#brand)" stroke="url(#brand)" strokeWidth={4} strokeLinejoin="round" />
      <Circle cx={83} cy={84} r={6} fill="url(#brand)" />
    </Svg>
  );
}
