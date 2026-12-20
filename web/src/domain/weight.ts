export const kgToGrams = (kg: number): number => Math.round(kg * 1000);

export const gramsToKg = (grams: number): number => grams / 1000;

export const formatKg = (grams: number): string =>
  `${(grams / 1000).toFixed(2)} kg`;

// Matches the plan's sanity check: reject a single entry over 5,000 kg
export const MAX_ENTRY_GRAMS = 5_000_000;

export const isValidWeight = (grams: number): boolean =>
  Number.isInteger(grams) && grams > 0 && grams <= MAX_ENTRY_GRAMS;