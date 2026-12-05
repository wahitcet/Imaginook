import { makeImageFromView, type SkImage } from '@shopify/react-native-skia';
import type { ComponentRef, RefObject } from 'react';
import type { View } from 'react-native';

/** Turns a drawn view into a Skia image (on the phone Skia can photograph any view). */
export function snapshotView(ref: RefObject<ComponentRef<typeof View> | null>): Promise<SkImage | null> {
  return makeImageFromView(ref as never);
}
