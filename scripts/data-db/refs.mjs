#!/usr/bin/env node
// The rows that point at one row of a table, through every column the schema says refers to it: what links to it.
//
//   node scripts/data-db/refs.mjs Tags 1297      # every row whose key or key list names Tags row 1297 (soul)

import { existsSync } from 'node:fs';
import { dbOf } from './cli.mjs';
import { referencesTo } from './database.mjs';

const { dbPath, rest } = dbOf(process.argv.slice(2));
const [table, row] = rest;

if (table === undefined || row === undefined || !/^\d+$/.test(row)) {
  console.error('usage: node scripts/data-db/refs.mjs [--patch <version> | --db <file>] <Table> <row>');
  process.exit(1);
}

if (!existsSync(dbPath)) {
  console.error(`no database at ${dbPath}: run "node scripts/data-db/build.mjs" first`);
  process.exit(1);
}

console.log(JSON.stringify(referencesTo(dbPath, table, Number(row)), null, 2));
