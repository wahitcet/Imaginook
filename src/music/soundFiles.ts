import { Directory, File, Paths } from 'expo-file-system';

/** Generated sounds live in the cache: the phone may clear them, and they are made again when needed. */
const dir = new Directory(Paths.cache, 'sounds');

/** Saves WAV bytes and returns a uri the audio player can open. */
export function saveSound(name: string, bytes: Uint8Array): string {
  dir.create({ idempotent: true, intermediates: true });
  const file = new File(dir, name);
  file.create({ overwrite: true });
  file.writeSync(bytes);
  return file.uri;
}

export function removeSound(uri: string | null) {
  if (!uri) return;
  try {
    const file = new File(uri);
    if (file.exists) file.delete();
  } catch {
    // Already gone: nothing to clean up.
  }
}
