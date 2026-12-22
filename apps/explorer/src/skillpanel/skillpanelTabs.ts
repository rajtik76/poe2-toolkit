/** The skills sheet's tabs: one per package a skill passes through, then Code and Docs. */
export const SKILLPANEL_TABS = [
  { key: 'extractor', number: '01', label: 'Extractor' },
  { key: 'core', number: '02', label: 'Core' },
  { key: 'scene', number: '03', label: 'Scene' },
  { key: 'react', number: '04', label: 'React' },
  { key: 'code', number: '05', label: 'Code' },
  { key: 'docs', number: '06', label: 'Docs' },
] as const;

export type SkillpanelTabKey = (typeof SKILLPANEL_TABS)[number]['key'];

/** What SkillPanelView is handed, and the CSS an app sets to restyle it: what the React tab shows. */
export const SKILLPANEL_REACT_STAGE = {
  component: 'SkillPanelView',
  props: {
    scene: 'the Scene tab: buildScene(data, skills, { character })',
    artUrl: "(reference) => URL of iconFile(reference): the window's and the gems'",
    width: "the window's width on the page; every box scales alike",
    onToggle: '(index) => expand or collapse a row',
    onSelect: '(target) => the skill, the command or the support socket clicked',
    onMoveSupport: '(from, to) => a support dragged to another socket: moveSupport',
    supportMoveProblem: '(from, to) => moveProblem: the sockets marked while it is dragged, and why another does not take it',
    onSwapSocketedSkill: '(socket, slot) => a skill dragged into a meta gem or out of it: swapSocketedSkill',
    onMoveSkill: '(from, to) => a skill dragged to another slot, its supports with it: moveSkill',
    skillMoveProblem: '(from, to) => skillMoveProblem',
    onMinions: '(index, change) => a minion more or less',
    highlighted: '{ row, socket? }: what is outlined',
    tooltips: '{ data: tooltips.json, artUrl, tooltip(target) }: a gem through buildTooltip',
  },
  css: {
    '.poe2-skillpanel': 'the window; -row, -name, -level, -stat, -skill, -support, -command, -capacity, -tooltip its parts',
    '--poe2-skillpanel-text': "#b9ab8d: the texts' colour",
    '--poe2-skillpanel-over': '#d20000: a capacity with too many supports',
    '--poe2-skillpanel-problem': 'the shadow over a support that should not be there',
    '--poe2-skillpanel-font-size': "26px, in the window's reference pixels",
  },
} as const;
