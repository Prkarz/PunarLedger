const HUES = [210, 28, 150, 345, 265, 48, 185, 95, 320, 12, 235, 70];

// The same material name always gets the same colour, on every device.
export function materialColor(name: string): string {
  let h = 0;
  for (const ch of name.toLowerCase()) h = (h * 39 + ch.charCodeAt(0)) >>> 0;
  return `hsl(${HUES[h % HUES.length]} 62% 48%)`;
}