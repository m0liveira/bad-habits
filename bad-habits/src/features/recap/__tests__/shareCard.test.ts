import { type ComponentRef, createRef } from 'react';
import type { View } from 'react-native';
import { shareCardImage } from '../shareCard';

describe('shareCardImage', () => {
  it('captures a 1080x1920 png and opens the share sheet', async () => {
    const ref = createRef<ComponentRef<typeof View>>();
    const capture = jest.fn(async () => 'file:///cache/recap.png');
    const share = jest.fn(async () => undefined);
    await shareCardImage(ref, { capture, share });
    expect(capture).toHaveBeenCalledWith(ref, {
      format: 'png',
      width: 1080,
      height: 1920,
      result: 'tmpfile',
    });
    expect(share).toHaveBeenCalledWith(
      'file:///cache/recap.png',
      expect.objectContaining({ mimeType: 'image/png', dialogTitle: expect.any(String) }),
    );
  });

  it('passes a capture failure on without opening the share sheet', async () => {
    const capture = jest.fn(async () => {
      throw new Error('no view');
    });
    const share = jest.fn(async () => undefined);
    await expect(
      shareCardImage(createRef<ComponentRef<typeof View>>(), { capture, share }),
    ).rejects.toThrow('no view');
    expect(share).not.toHaveBeenCalled();
  });
});
