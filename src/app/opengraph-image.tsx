import { ImageResponse } from 'next/og';

export const alt = 'E2 Peptalk — A little wellness. A lot to discover.';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function Image() {
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: 90, background: '#43C6D9', color: '#171717' }}>
        <div style={{ fontSize: 34, letterSpacing: 8 }}>E2 PEPTALK</div>
        <div style={{ fontSize: 88, fontWeight: 700, marginTop: 30, lineHeight: 1.05 }}>A little wellness. A lot to discover.</div>
      </div>
    ),
    size,
  );
}
