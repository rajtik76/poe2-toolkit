/**
 * The GGPK tables the tooltip extractor reads. A caller that decodes the tables itself (the repo's setup script, a build
 * that only needs tooltips) decodes these and nothing else. A test keeps the list in step with the code.
 */
export const GGPK_TABLES = ['BaseItemTypes', 'BlightCraftingItems', 'ClientStrings', 'ClientStrings2', 'ItemFrameType', 'ItemVisualIdentity', 'KeywordPopupItemReference', 'KeywordPopups', 'PassiveJewelRadii', 'Words'] as const;

/**
 * The columns the extractor reads, per table of {@link GGPK_TABLES}. Give it to `@poe2-toolkit/ggpk`'s `exportTables` to
 * decode these and nothing else: a column the extractor does not read cannot then fail the export. A test keeps it in
 * step with the list above and the code.
 */
export const GGPK_COLUMNS: readonly { name: string; columns: readonly string[] }[] = [
  { name: 'BaseItemTypes', columns: ['Id', 'Name', 'ItemVisualIdentity'] },
  { name: 'BlightCraftingItems', columns: ['BaseItemType', 'NameShort'] },
  { name: 'ClientStrings', columns: ['Id', 'Text'] },
  { name: 'ClientStrings2', columns: ['Id', 'Text'] },
  { name: 'ItemFrameType', columns: ['Id', 'DoubleLine', 'HeaderSingle', 'HeaderDouble', 'Color', 'Separator'] },
  { name: 'ItemVisualIdentity', columns: ['Id', 'DDSFile'] },
  { name: 'KeywordPopupItemReference', columns: ['BaseItemType', 'UniqueName', 'ItemVisualIdentity'] },
  { name: 'KeywordPopups', columns: ['Id', 'Term', 'Definition', 'ItemReference'] },
  { name: 'PassiveJewelRadii', columns: ['ID', 'Radius'] },
  { name: 'Words', columns: ['Text'] },
];
