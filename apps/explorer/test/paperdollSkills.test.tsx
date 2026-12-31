import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/App';
import type { Fetchers } from '../src/data/fetchers';
import type * as SampleUniques from '../src/data/sampleUniques';
import { flush, render } from './dom';
import { gemFiles } from './gemFixture';
import { paperdollSheetFiles } from './paperdollFixture';
import { tooltipsJson } from './tooltipFixture';

// The sample's Tabula Rasa, given a skill no mod of the data gives (a definition's skill line): what the gems name.
vi.mock('../src/data/sampleUniques', async (original) => {
  const { SAMPLE_UNIQUES } = await original<typeof SampleUniques>();

  return {
    SAMPLE_UNIQUES: SAMPLE_UNIQUES.map((definition) =>
      definition.unique === 'Tabula Rasa' ? { ...definition, implicits: [{ skill: 'Metadata/Items/Gems/SkillGemIceNova' }] } : definition,
    ),
  };
});

function fetchers(served: Record<string, unknown>, asked: string[]): Fetchers {
  return {
    json: async (url) => {
      asked.push(url);

      if (!(url in served)) {
        throw new Error(`missing ${url}`);
      }

      return served[url];
    },
    image: async () => ({}) as CanvasImageSource,
  };
}

afterEach(() => window.history.replaceState(null, '', '/'));

describe('the paper doll of an item whose definition names a skill', () => {
  it('loads the gems, names the skill and serves its icon from the gems', async () => {
    const asked: string[] = [];
    const doll = paperdollSheetFiles();
    const mods = doll['/d/mods/mods.json'] as Record<string, object>;
    // A mod that grants a skill: its icon is served from the mods' icons.
    const herald = { gem: 'Metadata/Items/Gems/UniqueSkillGemHeraldOfAsh', name: 'Herald of Ash', icon: 'Art/Herald.dds', maxLevel: 20 };

    mods.GrantsHerald = { ...mods.BeltImplicitCharmSlots3, grantedSkills: [herald] };
    const files = {
      ...doll,
      ...gemFiles(),
      '/d/tooltips/meta.json': { patch: '1.0.0.5.2' },
      '/d/tooltips/tooltips.json': tooltipsJson(),
    };

    window.history.replaceState(null, '', '/?sheet=paperdoll');
    const host = render(<App base="/d" fetchers={fetchers(files, asked)} />);

    await flush();
    await flush();
    expect(asked).toContain('/d/gems/gems.json');

    const tabula = host.querySelector<HTMLElement>('.poe2-paperdoll button[aria-label="Tabula Rasa"]')!;

    act(() => tabula.dispatchEvent(new PointerEvent('pointerover', { bubbles: true })));
    const tooltip = host.querySelector('.poe2-paperdoll-tooltip')!;

    expect(tooltip.textContent).toContain('Grants Skill: Level (1-20) Ice Nova');
    expect([...tooltip.querySelectorAll('img')].map((img) => img.getAttribute('src'))).toContain('/d/gems/icons/Art/2DArt/SkillIcons/IceNova.png');
  });
});
