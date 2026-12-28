import { useId } from 'react';

// Decorative brand sculptures drawn in SVG. They do not depict ingredients, packaging or effects.
type Palette = [bgTop: string, bgBottom: string, light: string, mid: string, deep: string];
const palettes: Record<string, Palette> = {
  tirza: ['#e9fbfd', '#bfeaf1', '#f4ffff', '#43c6d9', '#117f93'],
  rete: ['#fbf6ea', '#eddfc0', '#fffdf6', '#e4c992', '#a98643'],
  glow: ['#f6f3fb', '#dcecf4', '#ffffff', '#cbb8ee', '#7fb9c9'],
  glee: ['#fff4f6', '#e8f2fb', '#ffffff', '#f4bcd0', '#9fc6ea'],
  lipove: ['#fcefea', '#f1d3c8', '#fff3ee', '#dc9a8b', '#a35f5a'],
  aque: ['#effcfd', '#c9eef2', '#ffffff', '#7fdbe8', '#2596a8'],
  kpv: ['#f6f6f4', '#e2e1dc', '#ffffff', '#e6e2da', '#a9a293'],
  nade: ['#fdfaf2', '#efe6d0', '#ffffff', '#f0dfb6', '#c6a35f'],
  coppere: ['#f8ece4', '#e8c9b4', '#ffe1c9', '#c67b4e', '#71381f'],
  duoe: ['#eef9fa', '#f3ead6', '#ffffff', '#57c9d9', '#c9a057'],
  lemone: ['#fffce8', '#fbf0b4', '#fffef0', '#f6dc4c', '#c99f12'],
  amine: ['#fbf9f3', '#e9e0cb', '#ffffff', '#e9dcbc', '#b39a6b'],
};

function Shape({ k, fill, shine, pearl }: { k: string; fill: string; shine: string; pearl: string }) {
  const glass = { fill, opacity: 0.85 };
  switch (k) {
    case 'tirza':
      return (<g fill="none" stroke={fill} strokeLinecap="round">
        <path d="M95 300C60 190 190 90 255 150s-90 150 0 185 110-130 55-190" strokeWidth="58" />
        <path d="M100 290C75 195 190 105 248 160s-85 140 2 170" stroke={shine} strokeWidth="14" /></g>);
    case 'rete':
      return (<g>{[[188, 196, 108], [296, 262, 56], [112, 298, 40], [300, 112, 24], [238, 318, 30]].map(([x, y, r]) =>
        <circle key={x} cx={x} cy={y} r={r} fill={pearl} />)}</g>);
    case 'glow':
      return (<g><circle cx="200" cy="205" r="118" fill={pearl} />
        <ellipse cx="200" cy="205" rx="165" ry="48" fill="none" stroke={shine} strokeWidth="5" transform="rotate(-18 200 205)" /></g>);
    case 'glee':
      return (<g {...glass}><path d="M200 70c60 0 40 70 90 100s40 130-40 140-70-50-130-40-70-90-10-120 30-80 90-80z" />
        <circle cx="255" cy="130" r="48" fill={shine} /><circle cx="135" cy="295" r="34" /></g>);
    case 'lipove':
      return (<g><path d="M200 55c55 90 115 145 115 210a115 105 0 0 1-230 0c0-65 60-120 115-210z" fill={fill} />
        <path d="M128 262c0 40 25 68 60 76" fill="none" stroke={shine} strokeWidth="16" strokeLinecap="round" /></g>);
    case 'aque':
      return (<g {...glass}><path d="M200 55l85 100-30 180-55 25-60-35-25-165z" />
        <path d="M200 55l5 135-90-30zM205 190l80-35-30 180zM205 190l-5 170-60-35z" fill={shine} opacity=".45" /></g>);
    case 'kpv':
      return (<g><circle cx="200" cy="210" r="112" fill={pearl} />
        <rect x="90" y="328" width="220" height="12" rx="6" fill={fill} /></g>);
    case 'nade':
      return (<g><circle cx="200" cy="200" r="72" fill={pearl} />
        {[105, 135, 168].map((r, i) => <circle key={r} cx="200" cy="200" r={r} fill="none" stroke={fill} strokeWidth={14 - i * 5} opacity={0.75 - i * 0.2} />)}</g>);
    case 'coppere':
      return (<g fill="none" stroke={fill} strokeWidth="38">{[0, 60, 120].map((a) =>
        <ellipse key={a} cx="200" cy="200" rx="135" ry="62" transform={`rotate(${a + 15} 200 200)`} />)}</g>);
    case 'duoe':
      return (<g fill="none" strokeWidth="42" opacity=".92"><circle cx="155" cy="200" r="88" stroke={fill} />
        <circle cx="248" cy="200" r="88" stroke={shine} /><path d="M201.5 125.3a88 88 0 0 1 40.8 66" stroke={fill} /></g>);
    case 'lemone':
      return (<g {...glass}><ellipse cx="200" cy="205" rx="132" ry="105" transform="rotate(-24 200 205)" />
        {[0, 45, 90, 135].map((a) => <line key={a} x1="120" y1="205" x2="280" y2="205" stroke={shine} strokeWidth="6" transform={`rotate(${a} 200 205)`} />)}
        <circle cx="200" cy="205" r="18" fill={shine} /></g>);
    default:
      return (<g>
        <ellipse cx="200" cy="300" rx="125" ry="42" fill={fill} />
        <ellipse cx="214" cy="232" rx="90" ry="38" fill={fill} transform="rotate(-8 214 232)" />
        <ellipse cx="188" cy="172" rx="62" ry="32" fill={fill} transform="rotate(10 188 172)" />
        <circle cx="208" cy="106" r="34" fill={pearl} /></g>);
  }
}

export default function ProductArt({ artKey, className = '', float = false, label }: { artKey: string; className?: string; float?: boolean; label?: string }) {
  const id = useId().replace(/:/g, '');
  const [top, bottom, light, mid, deep] = palettes[artKey] ?? palettes.tirza;
  return (
    <svg viewBox="0 0 400 400" className={className} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true} preserveAspectRatio="xMidYMid meet">
      <defs>
        <linearGradient id={`${id}bg`} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="400"><stop stopColor={top} /><stop offset="1" stopColor={bottom} /></linearGradient>
        <linearGradient id={`${id}f`} gradientUnits="userSpaceOnUse" x1="90" y1="70" x2="320" y2="350">
          <stop stopColor={light} /><stop offset=".45" stopColor={mid} /><stop offset="1" stopColor={deep} /></linearGradient>
        <linearGradient id={`${id}s`} gradientUnits="userSpaceOnUse" x1="320" y1="80" x2="80" y2="340">
          <stop stopColor="#fff" /><stop offset=".5" stopColor={light} /><stop offset="1" stopColor={mid} /></linearGradient>
        <radialGradient id={`${id}sh`}><stop stopColor={deep} stopOpacity=".35" /><stop offset="1" stopColor={deep} stopOpacity="0" /></radialGradient>
        {/* Off-centre highlight that makes circles read as pearls. */}
        <radialGradient id={`${id}p`} cx=".36" cy=".3" r=".75"><stop stopColor="#fff" /><stop offset=".38" stopColor={light} /><stop offset=".72" stopColor={mid} /><stop offset="1" stopColor={deep} /></radialGradient>
      </defs>
      <rect x="-400" y="-400" width="1200" height="1200" fill={`url(#${id}bg)`} />
      <ellipse cx="200" cy="362" rx="135" ry="20" fill={`url(#${id}sh)`} />
      <g className={float ? 'float' : undefined} style={{ transformOrigin: 'center' }}>
        <Shape k={artKey} fill={`url(#${id}f)`} shine={`url(#${id}s)`} pearl={`url(#${id}p)`} />
      </g>
    </svg>
  );
}
