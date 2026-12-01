export const CASH_DENOMINATIONS = [
  100,
  500,
  1000,
  2000,
  10000,
  20000,
  50000,
] as const;

const QUICK_CHANGE_DENOMINATIONS = CASH_DENOMINATIONS.filter(
  (denomination) => denomination <= 2000,
);

export function getCashPaymentSuggestions(total: number): number[] {
  if (!Number.isFinite(total) || total < 0) {
    throw new RangeError("El total debe ser un importe finito no negativo");
  }
  if (total === 0) return [0];

  return [
    total,
    ...QUICK_CHANGE_DENOMINATIONS.map((denomination) => total + denomination),
  ];
}
