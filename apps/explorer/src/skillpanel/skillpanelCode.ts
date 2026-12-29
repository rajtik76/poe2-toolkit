import type { PanelSlot } from '@poe2-toolkit/skillpanel-scene';
import { sourceSetup } from '../inspector/sourceSetup';
import { SAMPLE_CHARACTER } from './sampleSkills';
import type { SkillPick } from './urlState';

/** The gem-core functions the sample calls on a skill an item or an ascendancy grants, as the Core tab shows them; none for another. */
function grantedCalls(slot: PanelSlot | undefined): string[] {
  const source = slot?.skill?.source;

  return source === 'passive' ? ['grantedSkillLevel', 'grantedSocketCount'] : source === 'item' ? ['grantedSocketCount'] : [];
}

/** The calls on the pick: the skill's row and its tooltip, or the socket and what gem-core says of a support in it. */
function pickCode({ skill, socket }: SkillPick, skills: readonly PanelSlot[]): string {
  const picked = skill === null ? undefined : skills[skill];

  // Nothing to say of a place the example has not, nor of a slot with no skill in it.
  if ((picked?.skill ?? null) === null) {
    return '';
  }

  const calls = grantedCalls(picked);
  const row = `

// The skill picked: its row, every piece of it placed, and its gem's tooltip
const row = scene.rows[${skill}]!; // SceneRow
const gem = data.gems[row.skill!.gem]!;
const tooltip = buildTooltip({ kind: 'gem', gem, scaling: data.scaling[row.skill!.gem]!, level: row.skill!.level!${
    picked!.skill!.levelFromGlobalModifiers === undefined ? '' : ', levelFromGlobalModifiers: row.skill!.levelFromGlobalModifiers!'
  } }, tooltipData); // Tooltip${
    calls.length === 0 ? '' : `

// Something grants it, so no currency adds a socket: its level says how many it has`
  }${calls.includes('grantedSkillLevel') ? '\nconst level = grantedSkillLevel(data, row.skill!.gem, character.level); // number | null' : ''}${
    calls.includes('grantedSocketCount') ? '\nconst sockets = grantedSocketCount(data, row.skill!.level!); // number' : ''
  }`;

  if (socket === null) {
    return row;
  }

  return `${row}

// Its socket: the pieces to draw in it, and every support that goes there
const socket = row.supports[${socket}]; // SceneSupportSocket
const fitting = Object.keys(data.gems).filter(
  (key) => characterSupportProblem(data, character, skills.map((each) => each.skill), ${skill}, ${socket}, key) === null,
);
// And one put in; it throws for one that does not go there, saying why
const changed = fitting[0] === undefined ? row.skill : socketSupport(data, row.skill!, ${socket}, fitting[0]); // SkillInstance`;
}

/** The calls that produce each tab: the extractors' data, the example's skills, the scene, the drawn window. */
export function skillpanelCode(pick: SkillPick, skills: readonly PanelSlot[], patch: string): string {
  const picked = pick.skill !== null && (skills[pick.skill]?.skill ?? null) !== null;
  const socket = picked && pick.socket !== null;
  const coreCalls = [...(socket ? ['characterSupportProblem'] : []), ...(picked ? grantedCalls(skills[pick.skill!]) : []), ...(socket ? ['socketSupport'] : [])];

  return `import { createCdnSource, exportTables } from '@poe2-toolkit/ggpk';
import { iconFile } from '@poe2-toolkit/ggpk/icon-file';${
    coreCalls.length > 0 ? `\nimport { ${coreCalls.join(', ')} } from '@poe2-toolkit/gem-core';` : ''
  }
import { extractGems, GGPK_COLUMNS as GEM_COLUMNS } from '@poe2-toolkit/gem-extractor';
import { extractSkillPanel } from '@poe2-toolkit/skillpanel-extractor';
import { SkillPanelView } from '@poe2-toolkit/skillpanel-react';
import { buildScene } from '@poe2-toolkit/skillpanel-scene';
import type { PanelSlot } from '@poe2-toolkit/skillpanel-scene';${
    picked
      ? `
import { buildTooltip } from '@poe2-toolkit/tooltip-core';
import { extractTooltips, GGPK_COLUMNS as TOOLTIP_COLUMNS } from '@poe2-toolkit/tooltip-extractor';`
      : ''
  }

${sourceSetup(patch, picked ? '[...GEM_COLUMNS, ...TOOLTIP_COLUMNS]' : 'GEM_COLUMNS')}

// Extractors: the window with its art, the gems with theirs
const { data: layout } = await extractSkillPanel(source);
const { data: gemData } = await extractGems(source);${picked ? '\nconst { data: tooltipData } = await extractTooltips(source);' : ''}
const data = { ...gemData, layout };

// The character and its skills, as gem-core has them: newSkill makes one, socketSupport puts a support in
const character = ${JSON.stringify(SAMPLE_CHARACTER)};
const skills: PanelSlot[] = [
${skills.map((skill) => `  ${JSON.stringify(skill)},`).join('\n')}
];

// Scene: a row a skill, what is drawn in each socket, the support gem capacity
const scene = buildScene(data, skills, { character });${pickCode(pick, skills)}

// React: the window drawn (its tooltips prop shows a skill's and a support's tooltip on hover)
export function Skills() {
  return <SkillPanelView scene={scene} artUrl={(reference) => \`/art/\${iconFile(reference)}\`} width={485} />;
}`;
}
