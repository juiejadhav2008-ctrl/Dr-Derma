import type { ReactNode } from 'react';
import { G, Path, Svg } from 'react-native-svg';
import type { PhotoField } from '@/data/api';

// All outlines are drawn in a 300 x 400 box, the 3:4 shape of the photo
const FACE = 'M150 66C208 66 242 110 242 170C242 244 202 318 150 318C98 318 58 244 58 170C58 110 92 66 150 66Z';
const FACE_LOW = 'M150 112C208 112 244 156 244 216C244 290 204 360 150 360C96 360 56 290 56 216C56 156 92 112 150 112Z';
// Seen from the side, nose pointing to the right
const SIDE =
  'M128 62C182 54 220 84 224 130C225 143 222 152 227 163L246 200C249 206 243 210 234 211C238 219 237 225 232 229C236 235 235 242 229 246C232 262 224 275 207 277C194 279 183 277 175 274C170 290 170 306 175 326L92 326C97 300 92 274 80 250C62 216 56 172 69 130C78 98 98 68 128 62Z';
const CROWN = 'M150 84C208 84 246 134 246 204C246 274 206 322 150 322C94 322 54 274 54 204C54 134 92 84 150 84Z';

const OUTLINE: Record<PhotoField, string> = {
  front: FACE,
  left_profile: SIDE,
  right_profile: SIDE,
  hairline: FACE_LOW,
  top_scalp: CROWN,
};

const DETAILS: Partial<Record<PhotoField, ReactNode>> = {
  hairline: <Path d="M76 190C92 158 122 146 150 146C178 146 208 158 224 190" stroke="#5ccbd8" strokeWidth={4} strokeLinecap="round" fill="none" />,
  // The line where the hair parts
  top_scalp: <Path d="M150 104V262" stroke="#5ccbd8" strokeWidth={3} strokeLinecap="round" strokeDasharray="2 10" fill="none" />,
};

interface Props {
  angle: PhotoField;
  width: number;
  height: number;
  /** The front camera shows a mirror image, where turning right also moves right on the screen. */
  mirrored: boolean;
  dim?: string;
}

/** Darkens everything outside the outline, so it is obvious where the head belongs. */
export function Guide({ angle, width, height, mirrored, dim = 'rgba(7, 13, 23, 0.55)' }: Props) {
  const facesRight = (angle === 'left_profile') === mirrored;
  const flip = (angle === 'left_profile' || angle === 'right_profile') && !facesRight;
  return (
    <Svg width={width} height={height} viewBox="0 0 300 400" preserveAspectRatio="none" pointerEvents="none" accessible={false}>
      <G transform={flip ? 'translate(300 0) scale(-1 1)' : undefined}>
        <Path d={`M0 0H300V400H0Z${OUTLINE[angle]}`} fillRule="evenodd" fill={dim} />
        <Path d={OUTLINE[angle]} fill="none" stroke="#ffffff" strokeWidth={2.5} strokeOpacity={0.9} strokeLinejoin="round" />
        {DETAILS[angle]}
      </G>
    </Svg>
  );
}
