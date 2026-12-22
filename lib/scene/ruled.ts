// The engraver's line, shared by the homepage scene and the article plates.
export const RULED = `
// Ruled lines at the whole numbers of 'coord', 'tone' of the gap wide (0 to 1), where
// 'coord' changes by 'perPixel' from one pixel to the next.
// Every second line fades out as the surface recedes, so on screen the lines stay
// about 'gap' pixels apart at any distance and never close up into moire.
float ruledAt(float coord, float perPixel, float tone, float gap) {
  float level = max(log2(perPixel * gap), 0.0);
  float whole = floor(level);
  float scale = exp2(-whole);
  float c = coord * scale;
  float odd = mod(floor(c + 0.5), 2.0);
  float width = clamp(tone, 0.0, 0.96) * (1.0 - odd * (level - whole));
  float pixel = perPixel * scale;
  float d = abs(fract(c + 0.5) - 0.5);
  return clamp((width * 0.5 - d) / pixel + 0.5, 0.0, 1.0) * min(1.0, width / pixel);
}
float ruled(float coord, float tone, float gap) {
  return ruledAt(coord, max(length(vec2(dFdx(coord), dFdy(coord))), 1e-6), tone, gap);
}`;
