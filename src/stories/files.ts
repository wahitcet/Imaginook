import { Directory, File, Paths } from 'expo-file-system';

import { newId } from '@/creatures/types';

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

const photoDir = () => new Directory(Paths.document, 'photos');

/** Copies a picked photo into the app's own folder, so it stays even if it is deleted from the gallery. */
export async function keepPhoto(uri: string): Promise<string> {
  const dir = photoDir();
  dir.create({ idempotent: true, intermediates: true });
  const dest = new File(dir, `${newId()}.jpg`);
  await new File(uri).copy(dest);
  return dest.uri;
}

/**
 * Deletes saved photos that no book uses any more. Photos are not deleted the moment they leave a page,
 * because undo can bring them back; this runs once the books have loaded instead.
 */
export function cleanUpPhotos(usedUris: string[]): void {
  try {
    const dir = photoDir();
    if (!dir.exists) return;
    // Compare by file name: the same file can be written as a uri in slightly different ways.
    const used = new Set(usedUris.map((uri) => uri.split('/').pop()));
    for (const item of dir.list()) {
      if (item instanceof File && !used.has(item.name)) item.delete();
    }
  } catch {
    // Cleaning up is only tidying; a failure must never get in the child's way.
  }
}
