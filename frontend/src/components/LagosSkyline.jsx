/**
 * An original illustration of Lagos at sunset: skyline, a cable-stayed bridge over the lagoon and a yellow danfo.
 * (To use a real photo instead, drop it in public/ and swap this component for an <img>.)
 */
const FAR = [[0, 150, 38], [38, 120, 30], [68, 160, 34], [102, 100, 28], [130, 140, 40], [170, 110, 32], [202, 150, 36], [560, 130, 34], [594, 100, 30], [624, 145, 38], [662, 115, 32], [694, 155, 36], [730, 125, 40], [770, 150, 30]]
const NEAR = [[0, 120, 46], [46, 80, 34], [80, 130, 40], [120, 60, 36], [156, 110, 44], [200, 90, 30], [610, 100, 40], [650, 70, 34], [684, 115, 44], [728, 85, 36], [764, 120, 36]]

export default function LagosSkyline({ className = '' }) {
  const base = 232
  return (
    <svg className={className} viewBox="0 0 800 300" preserveAspectRatio="xMidYMax slice" role="img" aria-label="Illustration of the Lagos skyline at sunset with a bridge and a yellow danfo bus">
      <defs>
        <linearGradient id="lk-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1B1640" />
          <stop offset=".45" stopColor="#7A2F4D" />
          <stop offset=".75" stopColor="#E8563A" />
          <stop offset="1" stopColor="#F4B73F" />
        </linearGradient>
        <radialGradient id="lk-sun" cx=".5" cy=".5" r=".5">
          <stop offset="0" stopColor="#FFE9A8" />
          <stop offset=".55" stopColor="#F4B73F" />
          <stop offset="1" stopColor="#F4B73F" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="lk-water" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#E8803A" stopOpacity=".85" />
          <stop offset="1" stopColor="#1B1640" />
        </linearGradient>
      </defs>
      <rect width="800" height="300" fill="url(#lk-sky)" />
      <circle cx="430" cy="170" r="120" fill="url(#lk-sun)" />
      <circle cx="430" cy="170" r="46" fill="#FFE9A8" />
      {/* far skyline */}
      <g fill="#3A2B66" opacity=".75">
        {FAR.map(([x, h, w], i) => <rect key={i} x={x} y={base - h} width={w} height={h} />)}
      </g>
      {/* near skyline with a tall tower and antenna */}
      <g fill="#241B4F">
        {NEAR.map(([x, h, w], i) => <rect key={i} x={x} y={base - h} width={w} height={h} />)}
        <rect x="236" y={base - 175} width="26" height="175" />
        <rect x="246" y={base - 205} width="6" height="30" />
        <rect x="560" y={base - 140} width="32" height="140" />
      </g>
      <g fill="#F4B73F" opacity=".85">
        {[[128, 150], [136, 166], [166, 140], [172, 158], [244, 90], [250, 112], [244, 132], [254, 154], [660, 168], [668, 150], [696, 150], [702, 170], [570, 120], [578, 142], [740, 150]].map(([x, y], i) => (
          <rect key={i} x={x} y={y} width="4" height="5" />
        ))}
      </g>
      {/* cable-stayed bridge */}
      <g stroke="#150F35" strokeWidth="3" fill="none">
        <path d="M290 232 V150 M290 150 L276 232 M290 150 L304 232" />
        <path d="M520 232 V150 M520 150 L506 232 M520 150 L534 232" />
        <path d="M290 150 L360 232 M290 150 L335 232 M290 150 L255 232 M290 150 L228 232" strokeWidth="1.5" />
        <path d="M520 150 L450 232 M520 150 L475 232 M520 150 L555 232 M520 150 L582 232" strokeWidth="1.5" />
      </g>
      <rect x="200" y="228" width="420" height="8" fill="#150F35" />
      {/* water */}
      <rect x="0" y="236" width="800" height="64" fill="url(#lk-water)" />
      <g stroke="#FFE9A8" strokeLinecap="round" opacity=".5">
        <path d="M380 250 H480" strokeWidth="3" /><path d="M395 262 H465" strokeWidth="2.5" /><path d="M410 273 H450" strokeWidth="2" />
      </g>
      {/* danfo on the road */}
      <g transform="translate(486 188)">
        <rect x="0" y="6" width="120" height="30" rx="7" fill="#F4B73F" />
        <rect x="0" y="22" width="120" height="6" fill="#150F35" />
        <rect x="10" y="10" width="20" height="11" rx="2" fill="#1B1640" />
        <rect x="36" y="10" width="20" height="11" rx="2" fill="#1B1640" />
        <rect x="62" y="10" width="20" height="11" rx="2" fill="#1B1640" />
        <rect x="88" y="10" width="24" height="11" rx="2" fill="#1B1640" />
        <circle cx="28" cy="38" r="8" fill="#150F35" /><circle cx="94" cy="38" r="8" fill="#150F35" />
        <circle cx="28" cy="38" r="3" fill="#C5BFDA" /><circle cx="94" cy="38" r="3" fill="#C5BFDA" />
      </g>
      <rect x="0" y="244" width="800" height="3" fill="#150F35" opacity=".0" />
    </svg>
  )
}
