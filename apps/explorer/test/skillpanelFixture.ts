import type { Gem } from '@poe2-toolkit/gem-extractor';
import { buildSkillPanel } from '@poe2-toolkit/skillpanel-extractor';
import { gem, gemFiles } from './gemFixture';

/** A support of one category that supports the types it names. */
const supportGem = (name: string, family: string, requires: string[], more: Partial<Gem> = {}): Gem =>
  gem({
    name,
    kind: 'support',
    color: 'b',
    icon: `Art/${name}.dds`,
    itemArt: `Art/${name}Item.dds`,
    families: [{ id: family, name: family }],
    supportRequirement: { str: 0, dex: 0, int: 5 },
    supportRule: { requires, excludes: [], adds: [], addsMinion: [], gemsOnly: false, ignoreMinionTypes: false },
    ...more,
  });

/** The gems of the sheet's example the fixture has: three skills and three supports. */
function gemsJson(): Record<string, Gem> {
  const skill = (name: string, types: string[]) => gem({ name, kind: 'active', color: 'b', icon: `Art/${name}.dds`, itemArt: `Art/${name}Item.dds`, skillTypes: { types, minionTypes: [], cannotBeSupported: false } });

  return {
    'Metadata/Items/Gem/SkillGemBonestorm': skill('Bonestorm', ['Spell', 'Hit']),
    'Metadata/Items/Gems/SkillGemSkeletalSniper': skill('Skeletal Sniper', ['Minion', 'Persistent']),
    'Metadata/Items/Gems/SkillGemSkeletalWarriorWeaponSkill': skill('Skeletal Warrior', ['Minion', 'Persistent']),
    'Metadata/Items/Gem/SupportGemBurgeon': supportGem('Burgeon', 'Channelling', ['Spell']),
    'Metadata/Items/Gems/SupportGemBrutality': supportGem('Brutality', 'Brutality', [], { supportRequirement: { str: 5, dex: 0, int: 0 } }),
    'Metadata/Items/Gem/SupportGemAcrimony': supportGem('Acrimony', 'Chaos', ['Spell']),
    SupportGemMinion: supportGem('Minion Mastery', 'Minions', ['Minion'], { lineage: true, socketArt: { backing: 'UI/MinionBacking', item: 'UI/MinionItem' } }),
  };
}

/** The sprites whose sizes the rows and the window take, as the game has them. */
const SIZES: Record<string, [number, number]> = {
  PanelTitleBar: [970, 124],
  SkillPanelExpandGem: [840, 190],
  SkillPanelExpandDefault: [840, 80],
  SkillPanelExpandSockets: [840, 110],
  SkillPanelCommand1: [840, 68],
};

/** What the skills sheet loads, under `/d`: skillpanel-extractor's window, its small sprites' sizes made up, and the gems. */
export async function skillpanelSheetFiles(): Promise<Record<string, unknown>> {
  const layout = await buildSkillPanel({
    resolveSprite: (name) => {
      const [width, height] = SIZES[name.slice(name.lastIndexOf('/') + 1)] ?? [40, 40];

      return Promise.resolve({ path: `${name}.dds`, top: 0, left: 0, width, height });
    },
  });

  return {
    ...gemFiles(),
    '/d/gems/gems.json': gemsJson(),
    '/d/gems/gem_scaling.json': {},
    '/d/gems/gem_requirements.json': {},
    '/d/gems/kalguuran_support_limits.json': [{ level: 1, count: 1 }],
    '/d/gems/granted_skill_sockets.json': [{ level: 1, count: 2 }, { level: 10, count: 3 }],
    '/d/skillpanel/meta.json': { patch: '1.0.0.5.3' },
    '/d/skillpanel/skillpanel.json': layout,
  };
}
