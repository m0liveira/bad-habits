import type { ComponentRef, RefObject } from 'react';
import { PixelRatio, Platform, type View } from 'react-native';
import * as Sharing from 'expo-sharing';
import { t } from 'i18next';
import { captureRef } from 'react-native-view-shot';

/** The shared image, in pixels: a 9:16 story frame. */
export const SHARE_IMAGE = { width: 1080, height: 1920 } as const;

/**
 * Captures the view behind `ref` as a 1080×1920 PNG and opens the share sheet with it.
 * A failure (capture or share) rejects, for the caller to show a kind message.
 */
export async function shareCardImage(
  ref: RefObject<ComponentRef<typeof View> | null>,
  deps: { capture: typeof captureRef; share: typeof Sharing.shareAsync } = {
    capture: captureRef,
    share: Sharing.shareAsync,
  },
): Promise<void> {
  // view-shot takes the size in pixels on Android and in points on iOS.
  const unit = Platform.OS === 'ios' ? PixelRatio.get() : 1;
  const uri = await deps.capture(ref, {
    format: 'png',
    width: SHARE_IMAGE.width / unit,
    height: SHARE_IMAGE.height / unit,
    result: 'tmpfile',
  });
  await deps.share(uri, { mimeType: 'image/png', dialogTitle: t('recap.share') });
}
