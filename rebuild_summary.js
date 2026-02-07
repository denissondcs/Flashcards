/**
 * Script to rebuild summary.json from individual flashcards.json files
 *
 * Usage: node rebuild_summary.js
 *
 * This script:
 * 1. Reads all individual flashcards.json files from deck folders
 * 2. Preserves existing IDs from the old summary.json
 * 3. Rebuilds a complete summary.json with updated flashcards
 */

const fs = require('fs').promises;
const fsSync = require('fs');
const path = require('path');

class SummaryRebuilder {
    constructor() {
        this.outputDir = path.join(__dirname, 'flashcards_output');
        this.summaryPath = path.join(this.outputDir, 'summary.json');
        this.oldSummary = null;
    }

    async loadOldSummary() {
        console.log('\n📖 Reading existing summary.json to preserve IDs...');
        try {
            const content = await fs.readFile(this.summaryPath, 'utf-8');
            this.oldSummary = JSON.parse(content);
            console.log('✓ Old summary loaded successfully');
        } catch (error) {
            console.log('⚠ No existing summary.json found. Will create new one.');
            this.oldSummary = { disciplinas: [] };
        }
    }

    findOldDisciplina(nomeDisciplina) {
        if (!this.oldSummary) return null;
        return this.oldSummary.disciplinas.find(d => d.nome === nomeDisciplina);
    }

    findOldAssunto(disciplina, nomeAssunto) {
        if (!disciplina || !disciplina.assuntos) return null;
        return disciplina.assuntos.find(a => a.nome === nomeAssunto);
    }

    findOldDeck(assunto, nomeDeck) {
        if (!assunto || !assunto.decks) return null;
        return assunto.decks.find(d => d.nome === nomeDeck);
    }

    async rebuildSummary() {
        console.log('\n🔨 Starting summary.json rebuild...\n');

        const newSummary = {
            disciplinas: [],
            totalAssuntos: 0,
            totalDecks: 0,
            totalFlashcards: 0
        };

        // Read all discipline directories
        const disciplinaDirs = await fs.readdir(this.outputDir);

        for (const disciplinaDir of disciplinaDirs) {
            // Skip files, only process directories
            const disciplinaPath = path.join(this.outputDir, disciplinaDir);
            const stat = await fs.stat(disciplinaPath);

            if (!stat.isDirectory() || disciplinaDir === 'node_modules') {
                continue;
            }

            console.log(`📁 Processing discipline: ${disciplinaDir}`);

            const oldDisciplina = this.findOldDisciplina(disciplinaDir);
            const disciplina = {
                id: oldDisciplina?.id || this.generateId(),
                nome: disciplinaDir,
                assuntos: []
            };

            // Read all subject directories
            const assuntoDirs = await fs.readdir(disciplinaPath);

            for (const assuntoDir of assuntoDirs) {
                const assuntoPath = path.join(disciplinaPath, assuntoDir);
                const assuntoStat = await fs.stat(assuntoPath);

                if (!assuntoStat.isDirectory()) {
                    continue;
                }

                // Extract order and name from directory (e.g., "1_Cardiologia")
                const match = assuntoDir.match(/^(\d+)_(.+)$/);
                if (!match) {
                    console.log(`  ⚠ Skipping invalid subject directory: ${assuntoDir}`);
                    continue;
                }

                const ordem = match[1];
                const nomeAssunto = match[2];

                console.log(`  📂 Processing subject: ${nomeAssunto} (order: ${ordem})`);

                const oldAssunto = this.findOldAssunto(oldDisciplina, nomeAssunto);
                const assunto = {
                    id: oldAssunto?.id || this.generateId(),
                    ordem: ordem,
                    nome: nomeAssunto,
                    numDecks: 0,
                    decks: []
                };

                // Read all deck directories
                const deckDirs = await fs.readdir(assuntoPath);

                for (const deckDir of deckDirs) {
                    const deckPath = path.join(assuntoPath, deckDir);
                    const deckStat = await fs.stat(deckPath);

                    if (!deckStat.isDirectory()) {
                        continue;
                    }

                    const flashcardsFile = path.join(deckPath, 'flashcards.json');

                    // Check if flashcards.json exists
                    if (!fsSync.existsSync(flashcardsFile)) {
                        console.log(`    ⚠ No flashcards.json in ${deckDir}, skipping...`);
                        continue;
                    }

                    // Read flashcards
                    const flashcardsContent = await fs.readFile(flashcardsFile, 'utf-8');
                    const flashcards = JSON.parse(flashcardsContent);

                    console.log(`    📝 Deck: ${deckDir} (${flashcards.length} cards)`);

                    const oldDeck = this.findOldDeck(oldAssunto, deckDir);

                    // Try to extract order from old deck or use length + 1
                    const deckOrdem = oldDeck?.ordem || assunto.decks.length + 1;

                    const deck = {
                        id: oldDeck?.id || this.generateId(),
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

        // Save the new summary
        console.log('\n💾 Saving new summary.json...');
        await fs.writeFile(this.summaryPath, JSON.stringify(newSummary, null, 2), 'utf-8');

        console.log('\n✅ Summary rebuilt successfully!\n');
        console.log('📊 Statistics:');
        console.log(`   Disciplines: ${newSummary.disciplinas.length}`);
        console.log(`   Subjects: ${newSummary.totalAssuntos}`);
        console.log(`   Decks: ${newSummary.totalDecks}`);
        console.log(`   Flashcards: ${newSummary.totalFlashcards}`);
        console.log('');
    }

    generateId() {
        // Simple ID generator (only used if no old ID exists)
        return Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
    }

    async run() {
        try {
            await this.loadOldSummary();
            await this.rebuildSummary();
        } catch (error) {
            console.error('\n❌ Error rebuilding summary:', error.message);
            console.error(error.stack);
            process.exit(1);
        }
    }
}

// Run the rebuilder
const rebuilder = new SummaryRebuilder();
rebuilder.run();
