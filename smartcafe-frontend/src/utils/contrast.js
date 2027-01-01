const HEX = /^#[0-9a-f]{6}$/i;

function luminance(rgb) {
  const [r, g, b] = rgb.map((value) => {
    const c = value / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

const channels = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

export const contrastWithWhite = (hex) => 1.05 / (luminance(channels(hex)) + 0.05);

// The accent carries white text, so a light one is darkened until it has 3:1.
// Returns null for anything that is not #RRGGBB.
export function readableAccent(hex) {
  if (!HEX.test(hex || "")) {
    return null;
  }
  let rgb = channels(hex);
  let result = hex;
  while (contrastWithWhite(result) < 3) {
    rgb = rgb.map((value) => Math.floor(value * 0.92));
    result = `#${rgb.map((value) => value.toString(16).padStart(2, "0")).join("")}`;
  }
  return result;
}
