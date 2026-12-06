const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const ROOT = process.cwd();
const IS_CF_PAGES = process.env.CF_PAGES === '1';
const EXCLUDED_DIRS = new Set(['.git', 'node_modules', 'functions', 'scripts', 'dist', 'favicon_io']);

function walkJsFiles(dir, fileList = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (EXCLUDED_DIRS.has(entry.name)) continue;
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkJsFiles(fullPath, fileList);
    } else if (entry.isFile() && entry.name.endsWith('.js')) {
      fileList.push(fullPath);
    }
  }
  return fileList;
}

function obfuscateFile(inputPath, outputPath) {
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  execSync(
    `npx --yes javascript-obfuscator "${inputPath}" --output "${outputPath}" --compact true --control-flow-flattening false --self-defending false`,
    { stdio: 'inherit' }
  );
}

const jsFiles = walkJsFiles(ROOT);
console.log(`Found ${jsFiles.length} JS files. Mode: ${IS_CF_PAGES ? 'Cloudflare Pages (in-place)' : 'Local (dist/)'}`);

for (const file of jsFiles) {
  const rel = path.relative(ROOT, file);
  const out = IS_CF_PAGES ? file : path.join(ROOT, 'dist', rel);
  obfuscateFile(file, out);
}

console.log('JS obfuscation complete.');
