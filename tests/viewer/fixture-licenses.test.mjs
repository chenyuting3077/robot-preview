// Every fixture file sits under a LICENSE that names its source (CODING_STANDARDS.md).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../fixtures/', import.meta.url));

function unlicensed(dir, licensed) {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    const here = licensed || entries.some(entry => entry.isFile() && /^LICENSE/i.test(entry.name));
    const missing = !here && entries.some(entry => entry.isFile()) ? [path.relative(root, dir)] : [];
    return missing.concat(...entries.filter(entry => entry.isDirectory()).map(entry => unlicensed(path.join(dir, entry.name), here)));
}

test('every fixture folder has a LICENSE in it or above it', () => {
    const top = fs.readdirSync(root, { withFileTypes: true }).filter(entry => entry.isDirectory());
    assert.deepEqual(top.flatMap(entry => unlicensed(path.join(root, entry.name), false)), []);
});
