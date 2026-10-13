import { icon } from '../ui/icons';
import type { ModuleId } from '../content/types';
const cache = new Map<ModuleId, Promise<string>>();
export function artwork(id: ModuleId): Promise<string> {
  const existing = cache.get(id);
  if (existing) return existing;
  const created = new Promise<string>((resolve, reject) => {
    const css = getComputedStyle(document.documentElement),
      fg = css.getPropertyValue('--fg').trim(),
      bg = css.getPropertyValue('--bg').trim();
    const svg = icon(id)
      .replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ')
      .replaceAll('currentColor', fg);
    const image = new Image();
    image.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 512;
      const g = canvas.getContext('2d')!;
      g.fillStyle = bg;
      g.fillRect(0, 0, 512, 512);
      g.drawImage(image, 64, 64, 384, 384);
      resolve(canvas.toDataURL('image/png'));
    };
    image.onerror = () => {
      cache.delete(id);
      reject(new Error('Artwork could not be drawn'));
    };
    image.src = `data:image/svg+xml,${encodeURIComponent(svg)}`;
  });
  cache.set(id, created);
  return created;
}
