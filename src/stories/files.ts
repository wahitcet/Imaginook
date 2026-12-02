import { File } from 'expo-file-system';

/** Removes a voice recording that is no longer used (a re-recorded or deleted page). */
export function deleteAudioFile(uri: string | null): void {
  if (!uri) return;
  try {
    const file = new File(uri);
    if (file.exists) file.delete();
  } catch {
    // A missing file is fine: there is nothing left to clean up.
  }
}
