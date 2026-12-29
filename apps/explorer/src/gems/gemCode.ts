import type { Gem } from '@poe2-toolkit/gem-extractor';

import { SAMPLE_SKILLS, sampleSocketed } from '../data/sampleBuild';
import { sourceSetup } from '../inspector/sourceSetup';

const HEAD = (patch: string) => `import { createCdnSource, exportTables } from '@poe2-toolkit/ggpk';
import { iconFile } from '@poe2-toolkit/ggpk/icon-file';
import { extractGems, gemStatRequirement, GGPK_COLUMNS } from '@poe2-toolkit/gem-extractor';

${sourceSetup(patch, 'GGPK_COLUMNS')}

// The gem data and its icons, straight from the game files
const { data, icons } = await extractGems(source);`;

/** The lines of a lineage support's socket art, none for another gem (nor for data from before gem-extractor 2.14). */
function socketArtLines(gem: Gem): string {
  return gem.socketArt ? `\nicons.icons[iconFile(gem.socketArt!.backing)]; // in a socket of the skills window: drawn first, its item over it\nicons.icons[iconFile(gem.socketArt!.item)];` : '';
}

/** One of a gem's art references, and the PNG it decodes to, or a note that the data has none. */
function artLine(field: 'icon' | 'hoverImage' | 'itemArt', reference: string | null): string {
  return reference === null ? `gem.${field}; // null: none in the game data` : `icons.icons[iconFile(gem.${field}!)]; // PNG bytes`;
}

/** How the gem's skill types or support rule are read: which skills a support supports, or which supports take a skill. */
function skillTypesCode(gem: Gem): string {
  const call = gem.supportRule
    ? `// The skill gems it supports, as its tooltip's "Supportable Skills" lists them (a page imports the subpath)
import { canSupport } from '@poe2-toolkit/gem-extractor/skill-types';
Object.values(data.gems).filter((other) => other.skillTypes && canSupport(gem.supportRule!, other.skillTypes));`
    : `// The supports it takes; withSupportTypes adds the types the skill's other supports give it
import { canSupport, withSupportTypes } from '@poe2-toolkit/gem-extractor/skill-types';
Object.values(data.gems).filter((other) => other.supportRule && gem.skillTypes && canSupport(other.supportRule, gem.skillTypes));`;

  return `gem.skillTypes; // SkillTypes | null: a skill's types, null for a support
gem.supportRule; // SupportRule | null: a support's rule over them, null for a skill

${call}`;
}

/** The supports socketed in the sheet's sample character, whose sum the requirement's brackets show. */
const SAMPLE_SUPPORTS = SAMPLE_SKILLS.flatMap(({ supports = [] }) => supports);

/** The attribute the formula below is shown for: the first the gem needs, or str when it needs none. */
function shownAttribute(gem: Gem): 'str' | 'dex' | 'int' {
  return (['str', 'dex', 'int'] as const).find((attribute) => gem.req[attribute] > 0) ?? 'str';
}

/** The calls that produce what the sheet shows for one gem at one level; the formula only where the curve has the level. */
export function gemCode(key: string, gem: Gem, level: number, hasRequirement: boolean, patch: string): string {
  const id = JSON.stringify(key);
  const attribute = shownAttribute(gem);
  const formula = hasRequirement
    ? `

// Path of Building's requirement formula, which the curve comes from
gemStatRequirement(at!.requiredLevel, gem.req.${attribute}, gem.kind === 'support'); // at.${attribute}, the curve has this level`
    : '';

  return `${HEAD(patch)}

const gem = data.gems[${id}]!; // Gem; undefined for a key the data lacks
gem.itemId; // string: the whole id of its item, the key its last segment; Path of Building looks a gem up by it
const requirement = data.requirements[${id}]; // GemRequirement
const scaling = data.scaling[${id}]; // GemScaling

// Level ${level}, as the sheet shows it
const at = requirement?.levels[${level}]; // GemLevel, if the curve has this level
scaling?.levels.find((l) => l.level === ${level}); // GemLevelScaling, if the scaling has it
scaling?.levels.find((l) => l.level === ${level})?.qualityStats; // GemStatLine[]: the quality bonus at 20 quality, at this level
scaling?.levels.find((l) => l.level === ${level})?.qualityRange; // string[]: the same from 0 to 20 quality, "(0-x)"
// The bonus at any other quality, its range beside it, and the skill's own lines it adds to (a page imports the subpath)
import { qualityLines } from '@poe2-toolkit/gem-extractor/quality';
qualityLines(scaling?.qualityBonuses ?? [], ${level}, 23); // { set, bonus: "+2(0-2)", own, total }[]
gem.maxQuality; // number: the most quality it takes uncorrupted, 0 for a support
scaling?.levels.find((l) => l.level === ${level})?.costs; // GemCost[]: what the level costs, resource by resource
scaling?.range; // GemStatRange: the stat lines from level 1 to gem.maxLevel (${gem.maxLevel}), as one range; none for a gem of one level
scaling?.levels.find((l) => l.level === ${level})?.attackDamage; // an attack's "Attack Damage: X% of base", or null
scaling?.grantedSkills; // GrantedSkill[]: the further skills the gem grants, each scaled as the main one
scaling?.displayOrder; // number[]: the order the game lists the skills in, 0 the main skill
gem.families; // GemFamily[]: a support's families; supports sharing one do not stack
gem.weaponRequirement; // WeaponRequirement | null: the weapons the skill needs, "Requires: ..."
gem.tier; // number | null: the lowest level of an uncut gem that makes it, from the column dat-schema names CraftingLevel
gem.flavourText; // string | null: a support's flavour text, its lines joined by \\n
gem.weaponPairs; // WeaponPair[]: a default attack's main and off hand item classes, empty for other gems
gem.origins; // GemOrigin[]: the ways a player gets it, ${gem.origins ? JSON.stringify(gem.origins) : 'absent from data before gem-extractor 2.10'}; empty for a gem the game no longer gives
gem.ascendancies; // GemAscendancy[]: the ascendancies whose passives grant the skill, { id, name }
gem.maxSupportSockets; // number: the most supports the skill takes, 0 for a support
gem.supportRequirement; // SupportRequirement | null: what a support takes of the character's support gem capacity, "+5 Int"

// The "(10)" after it: what the character's socketed supports take together, one entry per socket. The sheet's
// character has these socketed; a support it has not counts as one in its inventory.
import { supportBrackets } from '@poe2-toolkit/gem-extractor/support-requirement';
const socketedSupports = ${JSON.stringify(SAMPLE_SUPPORTS)}.map((key) => data.gems[key]!);
supportBrackets(gem, socketedSupports, { isSocketed: ${sampleSocketed(key)} }); // { str?, dex?, int? }, for tooltip-core
scaling?.levels.find((l) => l.level === ${level})?.storedUses; // number | null: the cooldown's stored uses
${skillTypesCode(gem)}

// Its PNGs, under the file name the decoders key them by
${artLine('icon', gem.icon)}
${artLine('hoverImage', gem.hoverImage)}
${artLine('itemArt', gem.itemArt)}${socketArtLines(gem)}

// The tooltip's title bar: the lineage one for a lineage gem
icons.icons[iconFile(data.tooltipArt.${gem.lineage ? 'titleLineage' : 'title'})]; // gem.lineage is ${gem.lineage}${formula}`;
}

/** The calls behind the whole bundle: the extract, its two steps, the CLI and the tables it reads. */
export function bundleCode(patch: string): string {
  return `${HEAD(patch)}

data.gems; // Record<string, Gem>
data.requirements; // Record<string, GemRequirement>
data.scaling; // Record<string, GemScaling>
data.tooltipArt; // GemTooltipArt: sprite names of the art every gem tooltip is drawn with
icons.report; // { packed, missing }: what buildGemIcons decoded and what it skipped

// The same in two steps
import { buildGemIcons, buildGems, GEM_TOOLTIP_ART, stripBbcode } from '@poe2-toolkit/gem-extractor';
const gems = await buildGems(source); // GemData
const pngs = await buildGemIcons(source, gems); // GemIconsResult

GGPK_COLUMNS; // the tables and columns it reads: what exportTables above decodes
GEM_TOOLTIP_ART; // the same names as data.tooltipArt, without an extract
stripBbcode('[Cold|Cold Damage]'); // 'Cold Damage', the markup the descriptions lose

// Or the CLI: the tables first, then gems.json, gem_requirements.json, gem_scaling.json, gem_tooltip_art.json and icons/
// poe2-export-tables --patch latest --tables-from @poe2-toolkit/gem-extractor --tables ./tables/English --cache ./.cache
// poe2-gem-extract --patch latest --tables ./tables/English --cache ./.cache --out ./out/gems`;
}
