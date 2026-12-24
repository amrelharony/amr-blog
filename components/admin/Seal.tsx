// The console's mark: a rosette turned the way banknote printers turn them, one
// ring of loops in each of the site's two inks.
function ring(loops: number, inner: number, outer: number, turn: number) {
  const mid = (inner + outer) / 2, reach = (outer - inner) / 2, steps = loops * 14;
  let d = "";
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const r = mid + reach * Math.cos(a * loops + turn);
    d += `${i ? "L" : "M"}${(r * Math.cos(a)).toFixed(2)} ${(r * Math.sin(a)).toFixed(2)}`;
  }
  return d + "Z";
}
const TECH = [0, 1, 2].map((i) => ring(9, 13, 47, (i * Math.PI * 2) / 3)).join("");
const BUSINESS = [0, 1].map((i) => ring(12, 5, 28, i * Math.PI)).join("");

export default function Seal() {
  return (
    <svg viewBox="-50 -50 100 100" fill="none" strokeWidth="1.5" aria-hidden="true">
      <path d={TECH} stroke="var(--ink-tech)" />
      <path d={BUSINESS} stroke="var(--ink-business)" />
    </svg>
  );
}
