// Web is only a design preview; recordings and photos there live in memory and need no cleanup.
export function deleteAudioFile(_uri: string | null): void {}

export async function keepPhoto(uri: string): Promise<string> {
  return uri;
}

export function cleanUpPhotos(_usedUris: string[]): void {}
