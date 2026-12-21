const WATERMARK_SVG = encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="260" height="150" viewBox="0 0 260 150">
    <g transform="rotate(-24 130 75)" font-family="system-ui, -apple-system, sans-serif" font-weight="600" font-size="14" letter-spacing="2.2">
      <text x="18" y="68" fill="#000000" fill-opacity="0.32">PICS BY NEFF</text>
      <text x="17" y="67" fill="#ffffff" fill-opacity="0.28">PICS BY NEFF</text>
      <text x="108" y="128" fill="#000000" fill-opacity="0.26">@pics.by.neff</text>
      <text x="107" y="127" fill="#ffffff" fill-opacity="0.22">@pics.by.neff</text>
    </g>
  </svg>`
);

interface PhotoWatermarkProps {
  subtle?: boolean;
}

export function PhotoWatermark({ subtle = false }: PhotoWatermarkProps) {
  return (
    <div
      aria-hidden="true"
      onContextMenu={(e) => e.preventDefault()}
      style={{
        backgroundImage: `url("data:image/svg+xml,${WATERMARK_SVG}")`,
        backgroundRepeat: 'repeat',
        backgroundSize: '260px 150px',
      }}
      className={`pointer-events-none absolute inset-0 select-none ${
        subtle ? 'opacity-65' : 'opacity-100'
      }`}
    />
  );
}
