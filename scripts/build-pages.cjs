'use strict';
// Build an isolated, static Cloudflare Pages artifact. Never publish the repository root.
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const destination = path.join(root, 'dist');
const publishedFiles = [
  'index.html',
  'sw.js',
  'manifest.webmanifest',
];
const publishedDirectories = [
  'assets',
  'install',
  'privacy',
  'terms',
];

fs.rmSync(destination, { recursive: true, force: true });
fs.mkdirSync(destination, { recursive: true });

function copyPublic(relativePath) {
  const source = path.join(root, relativePath);
  if (!fs.existsSync(source)) {
    throw new Error('Missing public asset: ' + relativePath);
  }
  const target = path.join(destination, relativePath);
  fs.cpSync(source, target, {
    recursive: true,
    filter: (entry) => {
      const relative = path.relative(root, entry);
      // Do not publish symlinks or hidden files, even when added later.
      if (fs.lstatSync(entry).isSymbolicLink()) return false;
      return !relative.split(path.sep).some(segment => segment.startsWith('.'));
    },
  });
}

for (const filename of publishedFiles) copyPublic(filename);
for (const directory of publishedDirectories) copyPublic(directory);

console.log('Cloudflare Pages artifact is ready in dist/ (public website assets only).');
