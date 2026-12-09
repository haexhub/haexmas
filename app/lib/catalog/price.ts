import type { VariantSource } from "~/lib/document/types";

/** Digits after the decimal point in the smallest unit of a currency; everything else has 2. */
const EXPONENTS: Record<string, number> = { JPY: 0, KRW: 0, VND: 0, CLP: 0, ISK: 0, KWD: 3, BHD: 3, OMR: 3 };

export const currencyExponent = (currency: string): number => EXPONENTS[currency.toUpperCase()] ?? 2;

/** A price in the currency's usual unit (1.20 euros) as a whole number of its smallest unit (120). */
export function toMinor(amount: number, currency: string): number {
  // toPrecision drops float noise such as 1.005 * 100 = 100.49999999999999 before rounding.
  return Math.round(Number((amount * 10 ** currencyExponent(currency)).toPrecision(12)));
}

export function fromMinor(minor: number, currency: string): number {
  return minor / 10 ** currencyExponent(currency);
}

export interface LowestPrice {
  currency: string;
  priceMinor: number;
}

/**
 * The price of a variant, computed when read (data-model.md, variant_sources): the lowest price
 * per currency over its sources. Prices in different currencies are never compared.
 */
export function lowestPrices(sources: readonly Pick<VariantSource, "priceMinor" | "currency">[]): LowestPrice[] {
  const lowest = new Map<string, number>();
  for (const { priceMinor, currency } of sources) {
    if (priceMinor === null || currency === null) continue;
    const key = currency.toUpperCase();
    const current = lowest.get(key);
    if (current === undefined || priceMinor < current) lowest.set(key, priceMinor);
  }
  return [...lowest].map(([currency, priceMinor]) => ({ currency, priceMinor })).sort((a, b) => (a.currency < b.currency ? -1 : 1));
}

/** The lowest price in one currency, or the lowest in the first currency when none is given. */
export function lowestPrice(
  sources: readonly Pick<VariantSource, "priceMinor" | "currency">[],
  currency?: string,
): LowestPrice | null {
  const all = lowestPrices(sources);
  return (currency ? all.find((p) => p.currency === currency.toUpperCase()) : all[0]) ?? null;
}
