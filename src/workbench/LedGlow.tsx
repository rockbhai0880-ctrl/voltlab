/* Soft, animated LED halo. Uses the element colour so red, green, blue,
   yellow and white LEDs each glow with their own light. */
export function LedGlow({
  color,
  x = 0,
  y = 0,
  r = 26,
  hot = false,
}: {
  color: string;
  x?: number;
  y?: number;
  r?: number;
  hot?: boolean;
}) {
  return (
    <g pointerEvents="none" style={{ color }}>
      <circle cx={x} cy={y} r={r * 1.35} className="wb-led-aura" />
      <circle cx={x} cy={y} r={r * 0.86} className="wb-led-aura-inner" />
      {hot && <circle cx={x - r * 0.18} cy={y - r * 0.22} r={Math.max(3.2, r * 0.2)} className="wb-led-hotspot" />}
    </g>
  );
}
