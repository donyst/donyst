// Column maths. Images that share a row sit edge to edge at 100/n percent, and
// the gutter is drawn inside them, so rows line up with the full-width cards.
export const GAP = 17; // about the 16px GitHub leaves between paragraphs
export const half = (width) => (width - GAP) / 2;
// Column i of n: its width, and where it starts inside its own image.
export function slot(width, n, i) {
  const w = (width - GAP * (n - 1)) / n;
  return { w, x: i * (w + GAP - width / n) };
}
