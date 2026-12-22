// Which figure an article's plate shows, decided from its slug alone so that the card,
// the article and the share image agree without storing anything.
//
// A plain hash would repeat a figure somewhere on most screens: with 43 to choose from,
// any 12 articles are more likely than not to hold a pair. So the hash has two parts.
// One picks a bucket, and each bucket has an offset in SPREAD that shifts the other.
// The offsets were solved against the 3,122 articles published by 2026-12-22, so that
// no figure comes back within a screenful of the feed. Later articles fall into the
// same buckets, which for them amounts to a plain hash.
//
// Adding, removing or reordering figures changes every article's figure and undoes
// the spacing, since both count on there being 43.

export const FIGURE_COUNT = 43;

/** One offset per bucket, as a base-43 digit. */
const DIGITS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefg";
const SPREAD =
  "d00YX90WEV74dYX2cIbVK3I5D42D4eS6MYQ95DKAGOLLbVf30NOeIYg3Ye3PCW6JUBEA3M0D9KfW7Y97NCeSJZRNC0LW0PHI"
  + "V9c34UG0eSOR09D0V1cT67d3bB03f074a7VDUNYCJ6M2600aHZ94K8T0VYCQXfVTC0EC06HXfM64WXX49K9PfdJB4eAOFVV9"
  + "cYWcA4X87cLR0IdA5dba9TI4CSVP82WUL406M0V79DJZ4V05OKWVZCYJ3BH0LEUQRPabAeX5NEZD2g5VWcWT0VMP37U8gTg0"
  + "FYBCZ6Uf1PS6O3cC06W4LFFPEHaYKSF7I4K3QV89F0BOAT653G0DTgc9P0TPadWSYM1NR2BR2ULXQgc80Z3HZFbEI9CcJRMT"
  + "HFLgC3RO3dg31W5D28d2NdWNJB00RXF0FaWZaE4QeM3OeYVJDd0U6MW0705RQBP5LYAaWKNfFS17D5J00cJ5cFQ1AaE4IJ2H"
  + "TZDYO0J5XXR0CO0CbcLRgQfKf60EIQEdHWTZIG2aLNSWaX6EU5900OMHY21deSBVSdMX2I5BHKL80NRJVF2M4Hc1SIc588U2"
  + "d4AI95a1QDJ2eO2DFCcSMAG0AL0NQgKfg03YRQB48T7N1H3LRPdg01MFaO0LF5bFea4TS0R0PP00MASgCVbK09ZaOFfDUcB0"
  + "BTPNNTA09S1W5XH0GAC80eD9Ya0MaLbXOHNeW5YDOQWXG4UacAI92G0H0E0DG0I802BCKQSUNEMVOPI1YRdHf1Mc8EUgEPQU"
  + "A1BF8JP80eS0OHTHccHP545DbU9T0f9HIOGDJ00Y0ASW8DW4GWX04KPLbQQ52TFIgZ0HHc11YTWKKfSISeBL0GgUIDKTTKHF"
  + "C84W5abXGEBVW53OU3e0NTF80REDH1RR210gL9A0g50b5QYZQGRDJKKOHcLB0aOP08Aa4LLb0IgZ0JUcYe01EHUgSBdCD408"
  + "gCLOZ8e28E70TRABEX10SL0PV4KROPaE1N6a0XeNY0016VNMIP4P810fdKMT7gO5";

/** FNV-1a, 32 bits. */
export function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return h >>> 0;
}

export function figureIndex(slug: string): number {
  const h = hash(slug);
  return ((h >>> 10) + DIGITS.indexOf(SPREAD[h & 1023])) % FIGURE_COUNT;
}
