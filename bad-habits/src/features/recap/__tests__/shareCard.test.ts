import { type ComponentRef, createRef } from 'react';
import { PixelRatio, Platform, type View } from 'react-native';
import { shareCardImage } from '../shareCard';

describe('shareCardImage', () => {
  afterEach(() => jest.restoreAllMocks());

  it('asks iOS for the image in points, so it is not scaled up past 1080x1920', async () => {
    jest.replaceProperty(Platform, 'OS', 'ios');
    jest.spyOn(PixelRatio, 'get').mockReturnValue(3);
    const capture = jest.fn(async () => 'file:///cache/recap.png');
    await shareCardImage(createRef<ComponentRef<typeof View>>(), {
      capture,
      share: jest.fn(async () => undefined),
    });
    expect(capture).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ width: 360, height: 640 }),
    );
  });

  it('captures a 1080x1920 png and opens the share sheet', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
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
