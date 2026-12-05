import { Skia, type SkImage } from '@shopify/react-native-skia';
import type { ComponentRef, RefObject } from 'react';
import type { View } from 'react-native';

/**
 * Browser preview: Skia cannot photograph a view here, but the creature is an <svg> element. It is
 * serialized, drawn onto a plain canvas at double size and handed to Skia as a PNG.
 */
export async function snapshotView(ref: RefObject<ComponentRef<typeof View> | null>): Promise<SkImage | null> {
  const node = ref.current as unknown as HTMLElement | null;
  const svg = node?.querySelector('svg');
  if (!svg) return null;
  const rect = svg.getBoundingClientRect();
  const w = Math.max(1, Math.round(rect.width));
  const h = Math.max(1, Math.round(rect.height));
  const copy = svg.cloneNode(true) as SVGSVGElement;
  copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  copy.setAttribute('width', String(w));
  copy.setAttribute('height', String(h));
  const xml = new XMLSerializer().serializeToString(copy);
  const img = new Image();
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(xml);
  await img.decode();
  const scale = 2;
  const canvas = document.createElement('canvas');
  canvas.width = w * scale;
  canvas.height = h * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.drawImage(img, 0, 0, w * scale, h * scale);
  const base64 = canvas.toDataURL('image/png').split(',')[1];
  return Skia.Image.MakeImageFromEncoded(Skia.Data.fromBase64(base64));
}
