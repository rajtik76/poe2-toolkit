import { describe, expect, it } from 'vitest';

import { iconFile } from '../../src/iconFile';

describe('iconFile', () => {
  it('swaps a DDS extension for .png, whatever its case', () => {
    expect(iconFile('Art/2DArt/SkillIcons/IceNova.dds')).toBe('Art/2DArt/SkillIcons/IceNova.png');
    expect(iconFile('Art/Textures/Hover.DDS')).toBe('Art/Textures/Hover.png');
  });

  it('adds .png to a sprite name, which has no extension', () => {
    expect(iconFile('Art/2DArt/UIImages/InGame/SmartHover/GemHoverImage/GemHoverImageIceNova')).toBe(
      'Art/2DArt/UIImages/InGame/SmartHover/GemHoverImage/GemHoverImageIceNova.png',
    );
  });

  it('leaves a name that already ends in .png as it is, so applying it twice is safe', () => {
    expect(iconFile('Art/a.png')).toBe('Art/a.png');
    expect(iconFile('Art/a.PNG')).toBe('Art/a.PNG');
    expect(iconFile(iconFile('Art/a.dds'))).toBe('Art/a.png');
  });

  it('touches .dds only at the very end', () => {
    expect(iconFile('Art/a.dds/b')).toBe('Art/a.dds/b.png');
  });
});
