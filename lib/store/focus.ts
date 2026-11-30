// Image focal point: the owner clicks the part of a picture that must stay visible when it is cropped.
// It is kept inside the image address as  ...jpg#fp=30,60  (a "#" part is never sent to the server, so the picture loads as usual).
const RE = /#fp=(\d{1,3}),(\d{1,3})$/;
const clamp = (n: number) => Math.min(100, Math.max(0, Math.round(n)));

export function focusPoint(url: unknown): { x: number; y: number } | null {
  if (typeof url !== 'string') return null;
  const m = RE.exec(url);
  return m ? { x: clamp(+m[1]), y: clamp(+m[2]) } : null;
}
// for style={{ objectPosition }}; undefined when no point was chosen, so the usual crop is kept
export function focusOf(url: unknown): string | undefined {
  const p = focusPoint(url);
  return p ? `${p.x}% ${p.y}%` : undefined;
}
export const plainImage = (url: string) => url.replace(RE, '');
// the centre is the default, so it is stored as "no point"
export function withFocus(url: string, x: number, y: number): string {
  const base = plainImage(url), cx = clamp(x), cy = clamp(y);
  return cx === 50 && cy === 50 ? base : `${base}#fp=${cx},${cy}`;
}
