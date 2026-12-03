import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

import { keepPhoto } from './files';

/** Big enough to look sharp on a page, small enough that a 12-page book stays light. */
const MAX_SIDE = 1280;

export type PickedPhoto = { uri: string; aspect: number };
export type PhotoSource = 'library' | 'camera';

/**
 * Lets the child pick or take a photo, then shrinks it and keeps a copy inside the app.
 * Returns null when they cancel and 'denied' when the camera is not allowed. Nothing leaves the phone.
 */
export async function pickPhoto(source: PhotoSource, forBackground: boolean): Promise<PickedPhoto | null | 'denied'> {
  const options: ImagePicker.ImagePickerOptions = {
    mediaTypes: 'images',
    allowsEditing: true,
    // Backgrounds are cropped to the page's shape; stickers can be any shape.
    aspect: forBackground ? [4, 3] : undefined,
    quality: 1,
  };

  let result: ImagePicker.ImagePickerResult;
  if (source === 'camera') {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) return 'denied';
    result = await ImagePicker.launchCameraAsync(options);
  } else {
    // The system photo picker needs no permission.
    result = await ImagePicker.launchImageLibraryAsync(options);
  }
  const asset = result.canceled ? null : result.assets[0];
  if (!asset) return null;

  let { uri, width, height } = asset;
  if (Math.max(width, height) > MAX_SIDE) {
    const size = width >= height ? { width: MAX_SIDE } : { height: MAX_SIDE };
    const image = await ImageManipulator.manipulate(uri).resize(size).renderAsync();
    const saved = await image.saveAsync({ compress: 0.8, format: SaveFormat.JPEG });
    ({ uri, width, height } = saved);
  }
  return { uri: await keepPhoto(uri), aspect: width / Math.max(1, height) };
}
