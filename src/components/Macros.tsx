import type { Macros as Four } from '@/domain/foods';
import { Stats } from './Stats';

export const whole = (n: number): string => Math.round(n).toLocaleString('en-US');
export const gramsText = ([, protein, carbs, fat]: Four): string => `${whole(protein)} g protein, ${whole(carbs)} g carbs, ${whole(fat)} g fat`;

/** Calories, protein, carbs and fat, side by side. */
export const Macros = ({ of: [calories, ...grams] }: { of: Four }) => (
  <Stats items={[[whole(calories), 'calories'], ...(['protein', 'carbs', 'fat'] as const).map((name, i) => [`${whole(grams[i]!)} g`, name] as const)]} />
);
