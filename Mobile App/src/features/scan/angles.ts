import type { PhotoField } from '@/data/api';

export interface Angle {
  key: PhotoField;
  name: string;
  short: string;
  guide: string;
  /** The person cannot see the screen in these positions, so the timer starts switched on. */
  timer: boolean;
}

export const ANGLES: readonly Angle[] = [
  { key: 'front', name: 'Front of face', short: 'Front', guide: 'Look straight at the camera, in good light, with a relaxed face.', timer: false },
  { key: 'left_profile', name: 'Left side', short: 'Left', guide: 'Turn your head to the right, so your left cheek faces the camera.', timer: true },
  { key: 'right_profile', name: 'Right side', short: 'Right', guide: 'Turn your head to the left, so your right cheek faces the camera.', timer: true },
  { key: 'hairline', name: 'Hairline', short: 'Hairline', guide: 'Hold your hair back, so your forehead and hairline are clear.', timer: false },
  { key: 'top_scalp', name: 'Top of head', short: 'Scalp', guide: 'Tilt your head forward. If someone can help, switch to the back camera.', timer: true },
];

export type Photos = Partial<Record<PhotoField, string>>;
