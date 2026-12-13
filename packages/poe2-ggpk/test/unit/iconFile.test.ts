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

  it('touches .dds only at the very end', () => {
    expect(iconFile('Art/a.dds/b')).toBe('Art/a.dds/b.png');
  });
});
