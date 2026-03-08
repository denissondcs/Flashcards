/**
 * Safe rebuild for flashcards_output/summary.json
 * - Preserves IDs from existing summary.json when possible
 * - Reads flashcards.json as UTF-8
 * - Writes summary.json as UTF-8 without BOM
 * - Skips non-content folders (backups, logs, pdfs)
 *
 * Usage: node safe_rebuild_summary.js
 */

const fs = require('fs');
const fsp = require('fs').promises;
const path = require('path');

const OUTPUT_DIR = path.join(__dirname, 'flashcards_output');
const SUMMARY_PATH = path.join(OUTPUT_DIR, 'summary.json');
const SKIP_DIRS = new Set(['backups', 'logs', 'pdfs', 'node_modules']);

const utf8NoBom = new TextEncoder();

function writeUtf8NoBom(filePath, text) {
  const buf = Buffer.from(text, 'utf8');
  fs.writeFileSync(filePath, buf);
}

function generateId() {
  return (
    Math.random().toString(36).substring(2, 15) +
    Math.random().toString(36).substring(2, 15)
  );
}

async function loadJson(filePath) {
  const content = await fsp.readFile(filePath, 'utf8');
  return JSON.parse(content);
}

function findOldDisciplina(oldSummary, nomeDisciplina) {
  return oldSummary?.disciplinas?.find(d => d.nome === nomeDisciplina) || null;
}

function findOldAssunto(oldDisciplina, nomeAssunto) {
  return oldDisciplina?.assuntos?.find(a => a.nome === nomeAssunto) || null;
}

function findOldDeck(oldAssunto, nomeDeck) {
  return oldAssunto?.decks?.find(d => d.nome === nomeDeck) || null;
}

async function rebuild() {
  let oldSummary = null;
  try {
    oldSummary = await loadJson(SUMMARY_PATH);
    console.log('✓ Loaded existing summary.json for ID preservation');
  } catch (err) {
    console.log('⚠ No existing summary.json found or invalid JSON. IDs will be regenerated.');
    oldSummary = { disciplinas: [] };
  }

  const newSummary = {
    disciplinas: [],
    totalAssuntos: 0,
    totalDecks: 0,
    totalFlashcards: 0
  };

  const disciplinaDirs = await fsp.readdir(OUTPUT_DIR);

  for (const disciplinaDir of disciplinaDirs) {
    if (SKIP_DIRS.has(disciplinaDir)) continue;

    const disciplinaPath = path.join(OUTPUT_DIR, disciplinaDir);
    const stat = await fsp.stat(disciplinaPath);
    if (!stat.isDirectory()) continue;

    const oldDisciplina = findOldDisciplina(oldSummary, disciplinaDir);
    const disciplina = {
      id: oldDisciplina?.id || generateId(),
      nome: disciplinaDir,
      assuntos: []
    };

    const assuntoDirs = await fsp.readdir(disciplinaPath);
    for (const assuntoDir of assuntoDirs) {
      const assuntoPath = path.join(disciplinaPath, assuntoDir);
      const assuntoStat = await fsp.stat(assuntoPath);
      if (!assuntoStat.isDirectory()) continue;

      const match = assuntoDir.match(/^(\d+)_(.+)$/);
      if (!match) {
        continue;
      }

      const ordem = match[1];
      const nomeAssunto = match[2];
      const oldAssunto = findOldAssunto(oldDisciplina, nomeAssunto);

      const assunto = {
        id: oldAssunto?.id || generateId(),
        ordem: ordem,
        nome: nomeAssunto,
        numDecks: 0,
        decks: []
      };

      const deckDirs = await fsp.readdir(assuntoPath);
      for (const deckDir of deckDirs) {
        const deckPath = path.join(assuntoPath, deckDir);
        const deckStat = await fsp.stat(deckPath);
        if (!deckStat.isDirectory()) continue;

        const flashcardsFile = path.join(deckPath, 'flashcards.json');
        if (!fs.existsSync(flashcardsFile)) {
          continue;
        }

        let flashcards;
        try {
          flashcards = await loadJson(flashcardsFile);
          if (!Array.isArray(flashcards)) {
            console.warn(`⚠ Invalid flashcards array: ${flashcardsFile}`);
            continue;
          }
        } catch (err) {
          console.warn(`⚠ JSON inválido em: ${flashcardsFile}`);
          continue;
        }

        const oldDeck = findOldDeck(oldAssunto, deckDir);
        const deckOrdem = oldDeck?.ordem || assunto.decks.length + 1;

        const deck = {
          id: oldDeck?.id || generateId(),
          ordem: deckOrdem,
          nome: deckDir,
          numCards: flashcards.length,
          flashcards: flashcards
        };

        assunto.decks.push(deck);
        newSummary.totalFlashcards += flashcards.length;
      }

      assunto.numDecks = assunto.decks.length;
      if (assunto.decks.length > 0) {
        disciplina.assuntos.push(assunto);
        newSummary.totalDecks += assunto.decks.length;
        newSummary.totalAssuntos++;
      }
    }

    if (disciplina.assuntos.length > 0) {
      newSummary.disciplinas.push(disciplina);
    }
  }

  const json = JSON.stringify(newSummary, null, 2);
  writeUtf8NoBom(SUMMARY_PATH, json);

  console.log('✅ Summary rebuilt safely');
  console.log(`   Disciplines: ${newSummary.disciplinas.length}`);
  console.log(`   Subjects: ${newSummary.totalAssuntos}`);
  console.log(`   Decks: ${newSummary.totalDecks}`);
  console.log(`   Flashcards: ${newSummary.totalFlashcards}`);
}

rebuild().catch(err => {
  console.error('❌ Safe rebuild failed:', err.message);
  process.exit(1);
});
