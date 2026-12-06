/* Display-side price helpers — mirror backend/src/services/pricing.js.
   The server always recomputes prices; these only drive previews. */
const roundTo9 = (n) => Math.max(9, Math.round(n / 10) * 10 - 1);

export function optionPrice(product, value) {
  if (!product?.option || !value || product.option.flat) return product?.price ?? 0;
  const idx = Math.max(0, product.option.values.indexOf(value));
  return roundTo9(product.price * (1 + idx * 0.14));
}

export const tierFor = (tiers, qty) => [...tiers].sort((a, b) => b.min - a.min).find((t) => qty >= t.min) ?? { min: 1, off: 0 };
