#!/usr/bin/env node
// Runs one SQL query against the data database, read only, and prints the rows as JSON: for where the sqlite3 CLI is
// missing. The poe2-data skill describes the tables.
//
//   node scripts/data-db/query.mjs "SELECT Id, Domain FROM Mods WHERE Id LIKE 'SoulInfluence%' LIMIT 5"
//   node scripts/data-db/query.mjs --patch 1.0.0.5.2 "SELECT * FROM _meta"   # another patch's database
//   node scripts/data-db/query.mjs --db other.db "SELECT * FROM _meta"

import { existsSync } from 'node:fs';
import { dbOf } from './cli.mjs';
import { query } from './database.mjs';

const args = process.argv.slice(2);
const { dbPath, rest } = dbOf(args);
const sql = rest.join(' ');

if (!existsSync(dbPath)) {
  console.error(`no database at ${dbPath}: run "node scripts/data-db/build.mjs" first`);
  process.exit(1);
}

if (sql === '') {
  console.error('usage: node scripts/data-db/query.mjs [--patch <version> | --db <file>] "<SQL>"');
  process.exit(1);
}

console.log(JSON.stringify(query(dbPath, sql), null, 2));
