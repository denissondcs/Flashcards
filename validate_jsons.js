/**
 * Validate JSON files used by the app.
 * - summary.json
 * - all flashcards.json
 *
 * Usage: node validate_jsons.js
 * Exit code 1 on any failure.
 */

const fs = require('fs');
const fsp = require('fs').promises;
const path = require('path');

const ROOT = path.join(__dirname, 'flashcards_output');

async function readJson(filePath) {
  const content = await fsp.readFile(filePath, 'utf8');
  return JSON.parse(content);
}

async function main() {
  const errors = [];
  const summaryPath = path.join(ROOT, 'summary.json');

  try {
    await readJson(summaryPath);
  } catch (err) {
    errors.push({ file: summaryPath, error: err.message });
  }

  const flashcardFiles = [];
  async function walk(dir) {
    const entries = await fsp.readdir(dir, { withFileTypes: true });
    for (const ent of entries) {
      if (ent.name === 'node_modules') continue;
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) {
        await walk(full);
      } else if (ent.isFile() && ent.name === 'flashcards.json') {
        flashcardFiles.push(full);
      }
    }
  }

  if (fs.existsSync(ROOT)) {
    await walk(ROOT);
  }

  for (const file of flashcardFiles) {
    try {
      const data = await readJson(file);
      if (!Array.isArray(data)) {
        errors.push({ file, error: 'flashcards.json is not an array' });
      }
    } catch (err) {
      errors.push({ file, error: err.message });
    }
  }

  if (errors.length > 0) {
    console.error('❌ JSON validation failed:');
    for (const e of errors) {
      console.error(`- ${e.file}: ${e.error}`);
    }
    process.exit(1);
  }

  console.log('✅ JSON validation passed');
}

main().catch(err => {
  console.error('❌ Validator crashed:', err.message);
  process.exit(1);
});
