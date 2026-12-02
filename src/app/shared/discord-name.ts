/**
 * Emoji and the invisible characters that build them: pictographs, skin tones, flags (regional
 * indicators), keycaps, joiners, variation selectors and tag sequences.
 */
const EMOJI =
  /[\p{Extended_Pictographic}\p{Emoji_Modifier}\p{Regional_Indicator}\u{20E3}\u{200D}\u{FE0E}\u{FE0F}\u{E0020}-\u{E007F}]/gu;

/** A Discord name without emoji, with the spaces they left collapsed. */
export function stripEmoji(name: string): string {
  return name.replace(EMOJI, '').replace(/\s+/g, ' ').trim();
}

/** The first name that still says something once emoji are removed, e.g. nick, then profile. */
export function discordName(...candidates: (string | null | undefined)[]): string | null {
  for (const candidate of candidates) {
    const name = candidate ? stripEmoji(candidate) : '';
    if (name) return name;
  }
  return null;
}
