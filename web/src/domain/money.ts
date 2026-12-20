export const rupeesToPaise = (rupees: number): number =>
  Math.round(rupees * 100);

export const formatRupees = (paise: number): string =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
  }).format(paise / 100);

// amount = weight * rate / 1000 (rate is paise per kg, weight is grams)
export const lineAmountPaise = (grams: number, ratePaisePerKg: number): number =>
  Math.round((grams * ratePaisePerKg) / 1000);