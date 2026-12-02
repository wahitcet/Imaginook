// Browser preview only: sounds are kept as in-memory blob urls.
export function saveSound(_name: string, bytes: Uint8Array): string {
  return URL.createObjectURL(new Blob([bytes as Uint8Array<ArrayBuffer>], { type: 'audio/wav' }));
}

export function removeSound(uri: string | null) {
  if (uri?.startsWith('blob:')) URL.revokeObjectURL(uri);
}
