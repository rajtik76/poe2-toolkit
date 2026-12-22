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
    SkillGemBonestorm: skill('Bonestorm', ['Spell', 'Hit']),
    SkillGemSkeletalSniper: skill('Skeletal Sniper', ['Minion', 'Persistent']),
    SkillGemSkeletalWarriorWeaponSkill: skill('Skeletal Warrior', ['Minion', 'Persistent']),
    SupportGemBurgeon: supportGem('Burgeon', 'Channelling', ['Spell']),
    SupportGemAcrimony: supportGem('Acrimony', 'Chaos', ['Spell']),
    SupportGemMinion: supportGem('Minion Mastery', 'Minions', ['Minion'], { lineage: true, socketArt: { backing: 'UI/MinionBacking', item: 'UI/MinionItem' } }),
  };
}

/** What the skills sheet loads, under `/d`: skillpanel-extractor's window, its sprites' sizes made up, and the gems. */
export async function skillpanelSheetFiles(): Promise<Record<string, unknown>> {
  const layout = await buildSkillPanel({ resolveSprite: (name) => Promise.resolve({ path: `${name}.dds`, top: 0, left: 0, width: 40, height: 40 }) });

  return {
    ...gemFiles(),
    '/d/gems/gems.json': gemsJson(),
    '/d/gems/gem_scaling.json': {},
    '/d/gems/gem_requirements.json': {},
    '/d/gems/kalguuran_support_limits.json': [{ level: 1, count: 1 }],
    '/d/skillpanel/meta.json': { patch: '1.0.0.5.3' },
    '/d/skillpanel/skillpanel.json': layout,
  };
}
