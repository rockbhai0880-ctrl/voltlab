import { useId } from 'react';
import type { ArtKind, PartPin } from '../data/components';

/** Lightweight SVG product illustrations — crisp on every screen and no image requests. */
export function DeviceArt({ kind, className = '', accent = '#ff7a1a' }: { kind: ArtKind; className?: string; accent?: string }) {
  const uid = useId().replace(/:/g, '');
  const body = `body-${uid}`;
  const metal = `metal-${uid}`;
  const glow = `glow-${uid}`;

  const defs = (
    <defs>
      <linearGradient id={body} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#2a3648" />
        <stop offset="0.5" stopColor="#182230" />
        <stop offset="1" stopColor="#0c131d" />
      </linearGradient>
      <linearGradient id={metal} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#e8eef6" />
        <stop offset="0.45" stopColor="#9aa8b8" />
        <stop offset="1" stopColor="#5a6878" />
      </linearGradient>
      <radialGradient id={glow} cx="0.35" cy="0.3" r="0.8">
        <stop offset="0" stopColor="#fff" stopOpacity="0.55" />
        <stop offset="0.4" stopColor={accent} stopOpacity="0.5" />
        <stop offset="1" stopColor={accent} stopOpacity="0" />
      </radialGradient>
    </defs>
  );

  const terminal = (x: number, y: number, label?: string) => (
    <g key={`${x}-${y}`}>
      <circle cx={x} cy={y} r="5.5" fill="#0a1018" stroke="#8b9bb0" strokeWidth="1.6" />
      <circle cx={x} cy={y} r="2" fill="#c8d4e2" />
      {label && (
        <text x={x} y={y + 16} textAnchor="middle" fontSize="7" fill="#8ea3ba" fontFamily="var(--mono)">
          {label}
        </text>
      )}
    </g>
  );

  let art: React.ReactNode = null;

  if (kind === 'contactor') {
    art = (
      <>
        <rect x="58" y="24" width="104" height="112" rx="9" fill={`url(#${body})`} stroke="#3a4a5f" strokeWidth="2" />
        <rect x="68" y="34" width="84" height="26" rx="4" fill="#0a111a" stroke="#2b3a4d" />
        <text x="110" y="51" textAnchor="middle" fontSize="10" fill="#dbe6f2" fontWeight="700" fontFamily="var(--mono)">LC1D18</text>
        <rect x="74" y="68" width="72" height="30" rx="4" fill="#0e1723" stroke="#2b3a4d" />
        <rect x="96" y="72" width="28" height="22" rx="3" fill={accent} opacity="0.9" />
        <rect x="101" y="77" width="18" height="12" rx="2" fill="#1a0d02" opacity="0.5" />
        <rect x="68" y="104" width="84" height="22" rx="3" fill="#0a111a" stroke="#2b3a4d" />
        <text x="110" y="118" textAnchor="middle" fontSize="8" fill="#8ea3ba" fontFamily="var(--mono)">3 NO · 1 NO AUX</text>
        {[78, 110, 142].map((x) => (
          <g key={x}>
            {terminal(x, 18)}
            {terminal(x, 142)}
          </g>
        ))}
        {terminal(42, 44, 'A1')}
        {terminal(42, 116, 'A2')}
        {terminal(178, 44, '13')}
        {terminal(178, 116, '14')}
        <path d="M48 44 H58 M48 116 H58 M162 44 H172 M162 116 H172" stroke="#6b7c92" strokeWidth="2" />
      </>
    );
  } else if (kind === 'overload') {
    art = (
      <>
        <rect x="60" y="26" width="100" height="108" rx="9" fill={`url(#${body})`} stroke="#3a4a5f" strokeWidth="2" />
        <rect x="70" y="36" width="80" height="22" rx="4" fill="#0a111a" stroke="#2b3a4d" />
        <text x="110" y="51" textAnchor="middle" fontSize="9" fill="#dbe6f2" fontWeight="700" fontFamily="var(--mono)">LRD16</text>
        <circle cx="92" cy="84" r="15" fill="#0b131d" stroke={accent} strokeWidth="2.4" />
        <line x1="92" y1="84" x2="101" y2="75" stroke="#f5f7fa" strokeWidth="2.4" strokeLinecap="round" />
        <circle cx="130" cy="84" r="15" fill="#0b131d" stroke="#4b5d73" strokeWidth="2" />
        <line x1="130" y1="84" x2="123" y2="75" stroke="#9fb3c8" strokeWidth="2.2" strokeLinecap="round" />
        <text x="92" y="112" textAnchor="middle" fontSize="7" fill="#8ea3ba" fontFamily="var(--mono)">9–13 A</text>
        <text x="130" y="112" textAnchor="middle" fontSize="7" fill="#8ea3ba" fontFamily="var(--mono)">CLASS 10A</text>
        {[78, 110, 142].map((x) => (
          <g key={x}>
            {terminal(x, 18)}
            {terminal(x, 142)}
          </g>
        ))}
        {terminal(42, 44, '95')}
        {terminal(42, 116, '96')}
        <path d="M48 44 H60 M48 116 H60" stroke="#6b7c92" strokeWidth="2" />
      </>
    );
  } else if (kind === 'mcb') {
    art = (
      <>
        <rect x="66" y="22" width="88" height="116" rx="7" fill="#e6ebf1" stroke="#9aa8b8" strokeWidth="2" />
        <rect x="74" y="32" width="72" height="24" rx="3" fill="#f7f9fc" stroke="#c3ccd6" />
        <text x="110" y="48" textAnchor="middle" fontSize="10" fill="#1b2634" fontWeight="800" fontFamily="var(--mono)">C16</text>
        <rect x="86" y="64" width="48" height="44" rx="5" fill="#111a25" stroke="#3a4a5f" />
        <rect x="94" y="72" width="32" height="28" rx="3" fill={accent} />
        <text x="110" y="90" textAnchor="middle" fontSize="9" fill="#1a0d02" fontWeight="800" fontFamily="var(--mono)">ON</text>
        <text x="110" y="124" textAnchor="middle" fontSize="7" fill="#5b6b7d" fontFamily="var(--mono)">iC60N · 3P · 6 kA</text>
        {[86, 110, 134].map((x) => (
          <g key={x}>
            {terminal(x, 16)}
            {terminal(x, 144)}
          </g>
        ))}
      </>
    );
  } else if (kind === 'pushbutton') {
    art = (
      <>
        <rect x="64" y="34" width="92" height="92" rx="16" fill={`url(#${body})`} stroke="#3a4a5f" strokeWidth="2" />
        <circle cx="110" cy="80" r="34" fill="#0a111a" stroke="#4b5d73" strokeWidth="3" />
        <circle cx="110" cy="80" r="26" fill={accent} />
        <circle cx="110" cy="80" r="26" fill={`url(#${glow})`} />
        <circle cx="102" cy="71" r="8" fill="#fff" opacity="0.25" />
        <text x="110" y="85" textAnchor="middle" fontSize="16" fill="#fff" fontWeight="800">I</text>
        {terminal(80, 140, '3')}
        {terminal(140, 140, '4')}
      </>
    );
  } else if (kind === 'lamp') {
    art = (
      <>
        <rect x="66" y="34" width="88" height="92" rx="16" fill={`url(#${body})`} stroke="#3a4a5f" strokeWidth="2" />
        <circle cx="110" cy="80" r="34" fill="#0a111a" stroke="#4b5d73" strokeWidth="3" />
        <circle cx="110" cy="80" r="26" fill={accent} />
        <circle cx="110" cy="80" r="26" fill={`url(#${glow})`} />
        <circle cx="101" cy="70" r="9" fill="#fff" opacity="0.35" />
        {terminal(80, 140, 'X1')}
        {terminal(140, 140, 'X2')}
      </>
    );
  } else if (kind === 'motor') {
    art = (
      <>
        <rect x="30" y="52" width="132" height="66" rx="12" fill={`url(#${body})`} stroke="#3a4a5f" strokeWidth="2" />
        {[46, 58, 70, 82, 94, 106, 118, 130, 142].map((x) => (
          <line key={x} x1={x} y1="58" x2={x} y2="112" stroke="#3e5068" strokeWidth="2.4" />
        ))}
        <rect x="162" y="62" width="26" height="46" rx="5" fill={`url(#${metal})`} stroke="#5a6878" />
        <rect x="188" y="78" width="18" height="14" rx="3" fill="#c8d4e2" />
        <rect x="66" y="34" width="58" height="22" rx="5" fill="#1a2636" stroke="#3a4a5f" />
        <text x="95" y="49" textAnchor="middle" fontSize="9" fill="#dbe6f2" fontWeight="700" fontFamily="var(--mono)">M3~</text>
        <rect x="58" y="118" width="76" height="12" rx="3" fill="#1a2636" stroke="#3a4a5f" />
        <rect x="74" y="130" width="44" height="8" rx="2" fill="#0e1723" />
        <circle cx="52" cy="84" r="10" fill="#0b131d" stroke={accent} strokeWidth="2" />
        <text x="52" y="87" textAnchor="middle" fontSize="7" fill={accent} fontFamily="var(--mono)">PE</text>
      </>
    );
  } else if (kind === 'vfd') {
    art = (
      <>
        <rect x="52" y="20" width="116" height="120" rx="10" fill={`url(#${body})`} stroke="#3a4a5f" strokeWidth="2" />
        <rect x="64" y="32" width="92" height="34" rx="4" fill="#04121a" stroke="#2b3a4d" />
        <text x="72" y="47" fontSize="9" fill="#7dd3fc" fontFamily="var(--mono)">50.0 Hz</text>
        <text x="72" y="59" fontSize="8" fill={accent} fontFamily="var(--mono)">RUN · 6.8 A</text>
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <rect key={i} x={66 + i * 15} y="76" width="10" height="7" rx="2" fill={i === 0 ? accent : '#3a4a5f'} />
        ))}
        <circle cx="84" cy="108" r="12" fill="#0b131d" stroke="#4b5d73" strokeWidth="2" />
        <circle cx="112" cy="108" r="12" fill="#0b131d" stroke="#4b5d73" strokeWidth="2" />
        <circle cx="140" cy="108" r="12" fill="#0b131d" stroke={accent} strokeWidth="2" />
        <text x="84" y="111" textAnchor="middle" fontSize="8" fill="#9fb3c8" fontFamily="var(--mono)">ESC</text>
        <text x="112" y="111" textAnchor="middle" fontSize="8" fill="#9fb3c8" fontFamily="var(--mono)">▲</text>
        <text x="140" y="111" textAnchor="middle" fontSize="8" fill={accent} fontFamily="var(--mono)">RUN</text>
        {[74, 92, 110, 128, 146].map((x) => (
          <g key={x}>
            {terminal(x, 14)}
            {terminal(x, 146)}
          </g>
        ))}
      </>
    );
  } else if (kind === 'softstarter') {
    art = (
      <>
        <rect x="52" y="24" width="116" height="112" rx="10" fill={`url(#${body})`} stroke="#3a4a5f" strokeWidth="2" />
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
          <rect key={i} x="62" y={34 + i * 11} width="96" height="6" rx="2" fill="#3b4c62" />
        ))}
        <rect x="64" y="34" width="92" height="26" rx="4" fill="#0a111a" stroke="#2b3a4d" />
        <text x="110" y="51" textAnchor="middle" fontSize="9" fill="#dbe6f2" fontWeight="700" fontFamily="var(--mono)">ATS22 · 17 A</text>
        <circle cx="84" cy="112" r="10" fill="#0b131d" stroke={accent} strokeWidth="2" />
        <circle cx="110" cy="112" r="10" fill="#0b131d" stroke="#4b5d73" strokeWidth="2" />
        <circle cx="136" cy="112" r="10" fill="#0b131d" stroke="#4b5d73" strokeWidth="2" />
        <text x="84" y="115" textAnchor="middle" fontSize="7" fill={accent} fontFamily="var(--mono)">RUN</text>
        <text x="110" y="115" textAnchor="middle" fontSize="7" fill="#9fb3c8" fontFamily="var(--mono)">STOP</text>
        <text x="136" y="115" textAnchor="middle" fontSize="7" fill="#9fb3c8" fontFamily="var(--mono)">RST</text>
        {[74, 92, 110, 128, 146].map((x) => (
          <g key={x}>
            {terminal(x, 18)}
            {terminal(x, 142)}
          </g>
        ))}
      </>
    );
  } else if (kind === 'plc') {
    art = (
      <>
        <rect x="38" y="22" width="144" height="116" rx="8" fill={`url(#${body})`} stroke="#3a4a5f" strokeWidth="2" />
        <rect x="48" y="32" width="124" height="30" rx="4" fill="#e6ebf1" stroke="#9aa8b8" />
        <text x="56" y="46" fontSize="8" fill="#1b2634" fontWeight="800" fontFamily="var(--mono)">SIEMENS</text>
        <text x="56" y="57" fontSize="7" fill="#3d4b5c" fontFamily="var(--mono)">SIMATIC S7-1200</text>
        {[0, 1, 2, 3].map((i) => (
          <g key={i}>
            <circle cx={56 + i * 12} cy="76" r="3" fill={i === 0 ? '#22c55e' : i === 1 ? accent : '#3a4a5f'} />
            <circle cx={56 + i * 12} cy="88" r="3" fill={i === 2 ? '#22c55e' : '#3a4a5f'} />
          </g>
        ))}
        <rect x="112" y="72" width="56" height="26" rx="3" fill="#0a111a" stroke="#2b3a4d" />
        <text x="140" y="89" textAnchor="middle" fontSize="8" fill="#7dd3fc" fontFamily="var(--mono)">Q0.0 · Q0.1</text>
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
          <circle key={i} cx={54 + i * 16} cy="126" r="3.6" fill="#0a1018" stroke="#8b9bb0" strokeWidth="1.2" />
        ))}
        <rect x="150" y="108" width="24" height="16" rx="3" fill="#0a111a" stroke="#4b5d73" />
        <text x="162" y="119" textAnchor="middle" fontSize="6" fill="#8ea3ba" fontFamily="var(--mono)">RJ45</text>
      </>
    );
  } else if (kind === 'timer') {
    art = (
      <>
        <rect x="66" y="24" width="88" height="112" rx="8" fill={`url(#${body})`} stroke="#3a4a5f" strokeWidth="2" />
        <rect x="76" y="34" width="68" height="20" rx="3" fill="#0a111a" stroke="#2b3a4d" />
        <text x="110" y="48" textAnchor="middle" fontSize="8" fill="#dbe6f2" fontFamily="var(--mono)">RE22R2</text>
        <circle cx="110" cy="84" r="24" fill="#0b131d" stroke={accent} strokeWidth="2.4" />
        <line x1="110" y1="84" x2="122" y2="70" stroke="#f5f7fa" strokeWidth="2.6" strokeLinecap="round" />
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
          const a = (i / 8) * Math.PI * 2;
          return <circle key={i} cx={110 + Math.cos(a) * 30} cy={84 + Math.sin(a) * 30} r="1.6" fill="#6b7c92" />;
        })}
        <text x="110" y="124" textAnchor="middle" fontSize="7" fill="#8ea3ba" fontFamily="var(--mono)">0.1 s – 100 h</text>
        {terminal(84, 142, '15')}
        {terminal(110, 142, '16')}
        {terminal(136, 142, '18')}
      </>
    );
  } else {
    art = (
      <>
        <rect x="46" y="66" width="128" height="28" rx="14" fill={`url(#${metal})`} stroke="#5a6878" strokeWidth="2" />
        <rect x="58" y="66" width="104" height="28" rx="14" fill="#f4f7fb" opacity="0.75" />
        <rect x="46" y="62" width="16" height="36" rx="5" fill="#b9c4d0" stroke="#6b7c92" />
        <rect x="158" y="62" width="16" height="36" rx="5" fill="#b9c4d0" stroke="#6b7c92" />
        <path d="M70 80 H90 L96 70 L104 90 L112 72 L118 80 H150" fill="none" stroke={accent} strokeWidth="2.2" strokeLinecap="round" />
        <text x="110" y="118" textAnchor="middle" fontSize="8" fill="#8ea3ba" fontFamily="var(--mono)">gG · 500 V · 100 kA</text>
      </>
    );
  }

  return (
    <svg viewBox="0 0 220 160" className={className} role="img" aria-label={`${kind} product illustration`}>
      {defs}
      {art}
    </svg>
  );
}

/** Pinout diagram for a datasheet: terminals arranged in groups around the device. */
export function Pinout({ pins, accent = '#ff7a1a' }: { pins: PartPin[]; accent?: string }) {
  const groups = Array.from(new Set(pins.map((p) => p.group ?? 'Terminals')));
  const W = 520;
  const rowH = 26;
  const H = Math.max(190, groups.length * 34 + 60);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label="Pinout diagram">
      <rect width={W} height={H} rx="14" fill="#08101a" stroke="#1c2a3d" />
      <rect x={W / 2 - 62} y={H / 2 - 34} width="124" height="68" rx="10" fill="#111b2a" stroke={accent} strokeWidth="1.6" />
      <text x={W / 2} y={H / 2 - 4} textAnchor="middle" fontSize="11" fill="#e8f0f8" fontWeight="700" fontFamily="var(--mono)">DEVICE</text>
      <text x={W / 2} y={H / 2 + 14} textAnchor="middle" fontSize="8" fill="#8ea3ba" fontFamily="var(--mono)">PINOUT</text>
      {groups.map((g, gi) => {
        const items = pins.filter((p) => (p.group ?? 'Terminals') === g);
        const left = gi % 2 === 0;
        const col = Math.floor(gi / 2);
        const x = left ? 22 : W - 22;
        const y0 = 26 + col * 92;
        return (
          <g key={g}>
            <text x={left ? x : x} y={y0} textAnchor={left ? 'start' : 'end'} fontSize="8" fill={accent} fontWeight="700" letterSpacing="1.2" fontFamily="var(--mono)">
              {g.toUpperCase()}
            </text>
            {items.slice(0, 4).map((p, i) => {
              const y = y0 + 18 + i * rowH;
              const tx = left ? x : x - 34;
              const lx = left ? x + 40 : x - 40;
              return (
                <g key={p.id}>
                  <line x1={left ? x + 34 : x - 34} y1={y} x2={left ? W / 2 - 62 : W / 2 + 62} y2={H / 2} stroke="#2a3d55" strokeWidth="1" strokeDasharray="3 4" />
                  <rect x={tx} y={y - 9} width="34" height="18" rx="4" fill="#0d1724" stroke="#3a4f68" />
                  <text x={tx + 17} y={y + 3} textAnchor="middle" fontSize="8" fill="#e8f0f8" fontFamily="var(--mono)">{p.label}</text>
                  <text x={lx} y={y + 3} textAnchor={left ? 'start' : 'end'} fontSize="8" fill="#9fb3c8">{p.name}</text>
                </g>
              );
            })}
          </g>
        );
      })}
    </svg>
  );
}
