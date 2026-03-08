/**
 * Repara flashcards_output/summary.json a partir dos flashcards.json dos decks.
 * - Faz backup do summary atual (mesmo se estiver truncado/corrompido)
 * - Usa o backup valido mais recente para preservar IDs e metadados por deck
 * - Reconstroi os cards com base nos arquivos individuais dos decks (fonte de verdade)
 * - Grava summary.json em UTF-8 sem BOM via escrita atomica
 *
 * Uso:
 *   node repair_summary_from_decks.js
 */

const fs = require('fs');
const fsp = fs.promises;
const path = require('path');

const OUTPUT_DIR = path.join(__dirname, 'flashcards_output');
const SUMMARY_PATH = path.join(OUTPUT_DIR, 'summary.json');
const BACKUPS_DIR = path.join(OUTPUT_DIR, 'backups');
const SKIP_DIRS = new Set(['backups', 'logs', 'pdfs', 'node_modules']);

function generateId() {
    return (
        Math.random().toString(36).substring(2, 15) +
        Math.random().toString(36).substring(2, 15)
    );
}

function readJsonFile(filePath) {
    const content = fs.readFileSync(filePath, 'utf8').replace(/^\uFEFF/, '');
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

function writeAtomicJson(filePath, data) {
    const tmpPath = `${filePath}.tmp`;
    const json = JSON.stringify(data, null, 2);
    fs.writeFileSync(tmpPath, Buffer.from(json, 'utf8'));
    fs.renameSync(tmpPath, filePath);
}

function getNewestValidBackupSummary() {
    if (!fs.existsSync(BACKUPS_DIR)) {
        return { summary: { disciplinas: [] }, source: null };
    }

    const candidates = fs.readdirSync(BACKUPS_DIR)
        .filter(name => name.endsWith('.json'))
        .map(name => {
            const fullPath = path.join(BACKUPS_DIR, name);
            const stats = fs.statSync(fullPath);
            return { name, fullPath, mtimeMs: stats.mtimeMs };
        })
        .sort((a, b) => b.mtimeMs - a.mtimeMs);

    for (const file of candidates) {
        try {
            const parsed = readJsonFile(file.fullPath);
            return { summary: parsed, source: file.name };
        } catch (error) {
            // continua para o proximo backup
        }
    }

    return { summary: { disciplinas: [] }, source: null };
}

async function rebuildSummary() {
    if (!fs.existsSync(OUTPUT_DIR)) {
        throw new Error(`Diretorio nao encontrado: ${OUTPUT_DIR}`);
    }

    if (!fs.existsSync(BACKUPS_DIR)) {
        fs.mkdirSync(BACKUPS_DIR, { recursive: true });
    }

    if (fs.existsSync(SUMMARY_PATH)) {
        const ts = new Date().toISOString().replace(/[:.]/g, '-');
        const corruptedBackupPath = path.join(BACKUPS_DIR, `summary_corrupted_${ts}.json`);
        fs.copyFileSync(SUMMARY_PATH, corruptedBackupPath);
        console.log(`✓ Backup do summary atual salvo: ${path.basename(corruptedBackupPath)}`);
    }

    const { summary: oldSummary, source } = getNewestValidBackupSummary();
    if (source) {
        console.log(`✓ Base de IDs/metadados: ${source}`);
    } else {
        console.log('⚠ Nenhum backup valido encontrado; IDs/metadados serao recriados quando necessario.');
    }

    const newSummary = {
        ...oldSummary,
        disciplinas: [],
        totalAssuntos: 0,
        totalDecks: 0,
        totalFlashcards: 0
    };

    const disciplinaDirs = await fsp.readdir(OUTPUT_DIR);

    for (const disciplinaDir of disciplinaDirs) {
        if (SKIP_DIRS.has(disciplinaDir)) continue;

        const disciplinaPath = path.join(OUTPUT_DIR, disciplinaDir);
        const disciplinaStat = await fsp.stat(disciplinaPath).catch(() => null);
        if (!disciplinaStat || !disciplinaStat.isDirectory()) continue;

        const oldDisciplina = findOldDisciplina(oldSummary, disciplinaDir);
        const disciplina = {
            ...(oldDisciplina || {}),
            id: oldDisciplina?.id || generateId(),
            nome: disciplinaDir,
            assuntos: []
        };

        const assuntoDirs = await fsp.readdir(disciplinaPath);
        for (const assuntoDir of assuntoDirs) {
            const assuntoPath = path.join(disciplinaPath, assuntoDir);
            const assuntoStat = await fsp.stat(assuntoPath).catch(() => null);
            if (!assuntoStat || !assuntoStat.isDirectory()) continue;

            const match = assuntoDir.match(/^(\d+)_(.+)$/);
            if (!match) continue;

            const ordem = match[1];
            const nomeAssunto = match[2];
            const oldAssunto = findOldAssunto(oldDisciplina, nomeAssunto);

            const assunto = {
                ...(oldAssunto || {}),
                id: oldAssunto?.id || generateId(),
                ordem,
                nome: nomeAssunto,
                numDecks: 0,
                decks: []
            };

            const deckDirs = await fsp.readdir(assuntoPath);
            for (const deckDir of deckDirs) {
                const deckPath = path.join(assuntoPath, deckDir);
                const deckStat = await fsp.stat(deckPath).catch(() => null);
                if (!deckStat || !deckStat.isDirectory()) continue;

                const flashcardsPath = path.join(deckPath, 'flashcards.json');
                if (!fs.existsSync(flashcardsPath)) continue;

                let flashcards = null;
                try {
                    flashcards = readJsonFile(flashcardsPath);
                } catch (error) {
                    console.warn(`⚠ JSON invalido, deck ignorado: ${flashcardsPath}`);
                    continue;
                }

                if (!Array.isArray(flashcards)) {
                    console.warn(`⚠ Conteudo invalido (nao array), deck ignorado: ${flashcardsPath}`);
                    continue;
                }

                const oldDeck = findOldDeck(oldAssunto, deckDir);
                const deck = {
                    ...(oldDeck || {}),
                    id: oldDeck?.id || generateId(),
                    ordem: oldDeck?.ordem || assunto.decks.length + 1,
                    nome: deckDir,
                    numCards: flashcards.length,
                    flashcards
                };

                assunto.decks.push(deck);
                newSummary.totalFlashcards += flashcards.length;
            }

            assunto.numDecks = assunto.decks.length;
            if (assunto.decks.length > 0) {
                disciplina.assuntos.push(assunto);
                newSummary.totalDecks += assunto.decks.length;
                newSummary.totalAssuntos += 1;
            }
        }

        if (disciplina.assuntos.length > 0) {
            newSummary.disciplinas.push(disciplina);
        }
    }

    writeAtomicJson(SUMMARY_PATH, newSummary);
    console.log('✅ summary.json reparado com sucesso');
    console.log(`   Disciplinas: ${newSummary.disciplinas.length}`);
    console.log(`   Assuntos: ${newSummary.totalAssuntos}`);
    console.log(`   Decks: ${newSummary.totalDecks}`);
    console.log(`   Cards: ${newSummary.totalFlashcards}`);
}

rebuildSummary().catch(error => {
    console.error('❌ Falha ao reparar summary.json:', error.message);
    process.exit(1);
});

