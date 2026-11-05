/** A strip of Ankara-style pattern (circles, diamonds and dots in the Wahala colours). */
export default function Ankara({ height = 22, className = '' }) {
  return (
    <svg className={className} width="100%" height={height} aria-hidden="true" focusable="false" style={{ display: 'block' }}>
      <defs>
        <pattern id="ankara-p" width="44" height="22" patternUnits="userSpaceOnUse" patternTransform={`scale(${height / 22})`}>
          <rect width="44" height="22" fill="#1F1B40" />
          <circle cx="11" cy="11" r="9" fill="#E04E2C" />
          <circle cx="11" cy="11" r="5.5" fill="#F4B73F" />
          <circle cx="11" cy="11" r="2" fill="#1F1B40" />
          <path d="M33 1 L43 11 L33 21 L23 11 Z" fill="#7B5BD6" />
          <path d="M33 6 L38 11 L33 16 L28 11 Z" fill="#F7F3EC" />
          <circle cx="22" cy="2" r="1.4" fill="#F4B73F" /><circle cx="22" cy="20" r="1.4" fill="#F4B73F" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#ankara-p)" />
    </svg>
  )
}
