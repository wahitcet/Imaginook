import { LoadSkiaWeb } from '@shopify/react-native-skia/lib/module/web';

let loading: Promise<void> | null = null;

/**
 * In the browser preview Skia runs on CanvasKit, a WebAssembly file copied to public/ by the postinstall
 * script. Modules that import Skia must only be loaded after this resolves (see GAME_LOADERS).
 */
export function skiaReady(): Promise<void> {
  loading ??= LoadSkiaWeb({ locateFile: (file: string) => `/${file}` });
  return loading;
}
