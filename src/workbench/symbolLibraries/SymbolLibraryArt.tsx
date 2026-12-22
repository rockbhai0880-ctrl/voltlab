/* Renders installed vendor symbol libraries on the schematic sheet and in the Add modal. */
import type { CSSProperties } from 'react';
import type { WBComp } from '../model';
import { PartRotationContext } from '../IecSymbols';
import { useContext } from 'react';
import { symbolForVariant, type LibrarySymbolDef } from './catalog';

const INK = '#f2f7fd';

export function LibSymbolSvg({
  symbol,
  className,
  style,
}: {
  symbol: LibrarySymbolDef;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <svg
      viewBox={symbol.vb.join(' ')}
      className={className}
      style={style}
      preserveAspectRatio="xMidYMid meet"
      aria-hidden="true"
    >
      <g dangerouslySetInnerHTML={{ __html: symbol.m }} />
    </svg>
  );
}

/** Small preview for the component library tray. */
export function VendorSymbolIcon({ variant }: { variant: string }) {
  const sym = symbolForVariant(variant);
  if (!sym) return null;
  return <LibSymbolSvg symbol={sym} className="wb-lib-svg wb-lib-vendor-svg" />;
}

/** Graphic symbol stamp on the drafting sheet (no electrical terminals). */
export function LibrarySymbolArt({ comp }: { comp: WBComp }) {
  const rot = useContext(PartRotationContext);
  const sym = symbolForVariant(comp.variant);
  if (!sym) return null;
  const box = 78;
  const [, , vw, vh] = sym.vb;
  const sc = Math.min(box / vw, box / vh);
  const w = vw * sc;
  const h = vh * sc;
  return (
    <g pointerEvents="none">
      <svg
        x={-w / 2}
        y={-h / 2 - 6}
        width={w}
        height={h}
        viewBox={sym.vb.join(' ')}
        preserveAspectRatio="xMidYMid meet"
        style={{ color: INK, overflow: 'visible' }}
      >
        <g dangerouslySetInnerHTML={{ __html: sym.m }} />
      </svg>
      <g transform={rot !== 0 ? `rotate(${-rot} 0 44)` : undefined}>
      <text
        className="wb-ref"
        x={0}
        y={44}
        textAnchor="middle"
        fontSize={10}
        fill="#7ee787"
        fontFamily="Georgia, 'Times New Roman', serif"
        fontStyle="italic"
        fontWeight={700}
      >
        {comp.label}
      </text>
      </g>
    </g>
  );
}
