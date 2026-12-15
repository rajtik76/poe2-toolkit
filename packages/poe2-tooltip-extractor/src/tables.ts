/**
 * The GGPK tables the tooltip extractor reads. A caller that decodes the tables itself (the repo's setup script, a build
 * that only needs tooltips) decodes these and nothing else. A test keeps the list in step with the code.
 */
export const GGPK_TABLES = ['BaseItemTypes', 'BlightCraftingItems', 'ClientStrings', 'ItemFrameType', 'ItemVisualIdentity', 'KeywordPopups'] as const;
