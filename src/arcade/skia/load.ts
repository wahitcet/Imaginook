/** On the phone Skia is built in: nothing to load. (The web version is in load.web.ts.) */
export function skiaReady(): Promise<void> {
  return Promise.resolve();
}
