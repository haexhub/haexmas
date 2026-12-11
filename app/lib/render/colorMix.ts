/**
 * Tones derived from a color of the user: a texture draws its grain in a darker or lighter tone of
 * the color it sits on, so no color is written in the code (DESIGN.md section 8: values come from
 * the data). Input and output are `#rrggbb`; anything else is returned as it came.
 */

const HEX = /^#[0-9a-fA-F]{6}$/;
const CHANNEL_MIN = 0;
const CHANNEL_MAX = 255;

/** How far a tone moves toward black (`dark`) or white (`light`) when the caller gives no share. */
const DEFAULT_SHARE = 0.25;

export type Tone = "dark" | "light";

const hex2 = (n: number): string => n.toString(16).padStart(2, "0");

/**
 * Moves every channel of `hex` toward `toward` (a channel value, 0 to 255) by `amount` (0 keeps the
 * color, 1 reaches the target). `amount` is held between 0 and 1.
 */
export function mix(hex: string, toward: number, amount: number): string {
  if (!HEX.test(hex)) return hex;
  const share = Math.min(1, Math.max(0, amount));
  const channels = [1, 3, 5].map((start) => {
    const from = parseInt(hex.slice(start, start + 2), 16);
    return Math.round(from + (toward - from) * share);
  });
  return `#${channels.map((c) => hex2(Math.min(CHANNEL_MAX, Math.max(CHANNEL_MIN, c)))).join("")}`;
}

/** The darker or the lighter tone of `hex`. */
export function tones(hex: string, tone: Tone, amount: number = DEFAULT_SHARE): string {
  return mix(hex, tone === "dark" ? CHANNEL_MIN : CHANNEL_MAX, amount);
}
