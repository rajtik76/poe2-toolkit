/**
 * The GGPK tables the paper doll extractor reads. A caller that decodes the tables itself decodes these and nothing else.
 * A test keeps the list in step with the code.
 */
export const GGPK_TABLES = ['ChakraSlots', 'Inventories', 'ItemBoxPaperDollInventoryLayout', 'ItemClasses'] as const;

/**
 * The columns the extractor reads, per table of {@link GGPK_TABLES}. Give it to `@poe2-toolkit/ggpk`'s `exportTables`.
 * dat-schema names `ItemBoxPaperDollInventoryLayout`'s since dat-schema#273; ggpk 2.0 decodes an older extract with the latest.
 */
export const GGPK_COLUMNS: readonly { name: string; columns: readonly string[] }[] = [
  { name: 'ChakraSlots', columns: ['Id', 'ItemClass'] },
  { name: 'Inventories', columns: ['Id'] },
  { name: 'ItemBoxPaperDollInventoryLayout', columns: ['Inventory', 'Width', 'Height', 'X', 'Y', 'CellSize'] },
  { name: 'ItemClasses', columns: ['Id'] },
];
