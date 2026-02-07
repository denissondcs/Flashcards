/**
 * Remove URLs do Firebase dos flashcards
 * Mantém apenas referências locais de imagens
 *
 * Este script:
 * 1. Remove campos imagensPergunta e imagensResposta (URLs do Firebase)
 * 2. Mantém imagensLocaisPergunta e imagensLocaisResposta (caminhos locais)
 * 3. Atualiza summary.json e todos os flashcards.json individuais
 */

const fs = require('fs').promises;
const fsSync = require('fs');
const path = require('path');

const SUMMARY_PATH = path.join(__dirname, 'flashcards_output/summary.json');
const MEDICINA_DIR = path.join(__dirname, 'flashcards_output/Medicina');
const BACKUP_DIR = path.join(__dirname, 'flashcards_output/backups');

// Estatísticas
const stats = {
    totalDecks: 0,
    totalCards: 0,
    cardsWithImagensPergunta: 0,
    cardsWithImagensResposta: 0,
    filesUpdated: 0
};

/**
 * Remove URLs do Firebase de um flashcard
 */
function cleanFlashcard(card) {
    let modified = false;

    // Remove imagensPergunta se existir
    if (card.imagensPergunta && card.imagensPergunta.length > 0) {
        stats.cardsWithImagensPergunta++;
        modified = true;
    }
    delete card.imagensPergunta;

    // Remove imagensResposta se existir
    if (card.imagensResposta && card.imagensResposta.length > 0) {
        stats.cardsWithImagensResposta++;
        modified = true;
    }
    delete card.imagensResposta;

    // Garante que os campos locais existem (mesmo que vazios)
    if (!card.imagensLocaisPergunta) {
        card.imagensLocaisPergunta = [];
    }
    if (!card.imagensLocaisResposta) {
        card.imagensLocaisResposta = [];
    }

    stats.totalCards++;
    return modified;
}

/**
 * Atualiza o summary.json
 */
async function updateSummary() {
    console.log('\n📄 Atualizando summary.json...');

    const data = await fs.readFile(SUMMARY_PATH, 'utf-8');
    const summary = JSON.parse(data);

    let modified = false;

    for (const disciplina of summary.disciplinas) {
        for (const assunto of disciplina.assuntos) {
            for (const deck of assunto.decks) {
                stats.totalDecks++;
                for (const card of deck.flashcards) {
                    if (cleanFlashcard(card)) {
                        modified = true;
                    }
                }
            }
        }
    }

    if (modified) {
        await fs.writeFile(SUMMARY_PATH, JSON.stringify(summary, null, 2), 'utf-8');
        stats.filesUpdated++;
        console.log('   ✓ summary.json atualizado');
    } else {
        console.log('   ℹ summary.json já estava limpo');
    }

    return summary;
}

/**
 * Atualiza arquivos flashcards.json individuais
 */
async function updateIndividualFlashcards() {
    console.log('\n📁 Atualizando arquivos individuais...');

    const specialties = fsSync.readdirSync(MEDICINA_DIR);

    for (const specialty of specialties) {
        const specialtyPath = path.join(MEDICINA_DIR, specialty);

        if (!fsSync.statSync(specialtyPath).isDirectory()) {
            continue;
        }

        const decks = fsSync.readdirSync(specialtyPath);

        for (const deck of decks) {
            const deckPath = path.join(specialtyPath, deck);

            if (!fsSync.statSync(deckPath).isDirectory()) {
                continue;
            }

            const flashcardsFile = path.join(deckPath, 'flashcards.json');

            if (!fsSync.existsSync(flashcardsFile)) {
                continue;
            }

            try {
                const data = await fs.readFile(flashcardsFile, 'utf-8');
                const flashcards = JSON.parse(data);

                let modified = false;

                for (const card of flashcards) {
                    if (cleanFlashcard(card)) {
                        modified = true;
                    }
                }

                if (modified) {
                    await fs.writeFile(flashcardsFile, JSON.stringify(flashcards, null, 2), 'utf-8');
                    stats.filesUpdated++;
                    console.log(`   ✓ ${specialty}/${deck}/flashcards.json`);
                }

            } catch (error) {
                console.error(`   ✗ Erro ao processar ${specialty}/${deck}:`, error.message);
            }
        }
    }
}

/**
 * Cria backup antes de modificar
 */
async function createBackup() {
    console.log('\n💾 Criando backup...');

    if (!fsSync.existsSync(BACKUP_DIR)) {
        fsSync.mkdirSync(BACKUP_DIR, { recursive: true });
    }

    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const backupPath = path.join(BACKUP_DIR, `summary_before_cleanup_${timestamp}.json`);

    await fs.copyFile(SUMMARY_PATH, backupPath);

    console.log(`   ✓ Backup criado: ${path.basename(backupPath)}`);
    return backupPath;
}

/**
 * Executa a limpeza completa
 */
async function run() {
    console.log('========================================');
    console.log('🧹 LIMPEZA DE URLs DO FIREBASE');
    console.log('========================================');

    try {
        // Cria backup
        await createBackup();

        // Atualiza summary.json
        await updateSummary();

        // Atualiza arquivos individuais
        await updateIndividualFlashcards();

        // Mostra estatísticas
        console.log('\n========================================');
        console.log('📊 RESUMO DA LIMPEZA');
        console.log('========================================');
        console.log(`Decks processados: ${stats.totalDecks}`);
        console.log(`Flashcards processados: ${stats.totalCards}`);
        console.log(`Cards com imagens na pergunta removidas: ${stats.cardsWithImagensPergunta}`);
        console.log(`Cards com imagens na resposta removidas: ${stats.cardsWithImagensResposta}`);
        console.log(`Arquivos atualizados: ${stats.filesUpdated}`);
        console.log('========================================\n');

        console.log('✅ Limpeza concluída com sucesso!');
        console.log('✅ Todas as URLs do Firebase foram removidas.');
        console.log('✅ Apenas referências locais de imagens foram mantidas.\n');

    } catch (error) {
        console.error('❌ Erro durante a limpeza:', error);
        process.exit(1);
    }
}

// Executa
run();
