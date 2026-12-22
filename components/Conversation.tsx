// The podcast's mark: one line of talk with two voices. The host reads above the
// line in teal and the guest below it in copper, each taking turns to lead.
const BARS = 72;

function bars(voice: 0 | 1): string {
  let d = "";
  for (let i = 0; i < BARS; i++) {
    const t = i / BARS;
    const lead = 0.5 + 0.5 * Math.sin(t * Math.PI * 5 + voice * Math.PI);
    const texture = Math.abs(Math.sin(i * 1.93 + voice * 2.1) * 0.6 + Math.sin(i * 0.71 + voice) * 0.4);
    const height = 3 + (4 + 38 * texture) * (0.16 + 0.84 * lead * lead);
    d += `M${i * 8 + 4} ${voice ? 53 : 47}v${((voice ? 1 : -1) * height).toFixed(1)}`;
  }
  return d;
}

export default function Conversation({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox={`0 0 ${BARS * 8} 100`} preserveAspectRatio="xMidYMid slice" fill="none" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true">
      <path d={bars(0)} stroke="#80d7c6" />
      <path d={bars(1)} stroke="#e7b576" />
    </svg>
  );
}
