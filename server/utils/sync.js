/**
 * Utilitário de Sincronização
 * Mantém summary.json e flashcards.json individuais sincronizados
 */

const fs = require('fs').promises;
const fsSync = require('fs');
const path = require('path');

const MEDICINA_DIR = path.join(__dirname, '../../flashcards_output/Medicina');

/**
 * Sincroniza um deck específico para seu arquivo flashcards.json
 * @param {string} specialtyName - Nome da especialidade
 * @param {string} deckName - Nome do deck
 * @param {Array} flashcards - Array de flashcards
 */
async function syncFlashcardToFile(specialtyName, deckName, flashcards) {
    try {
        // Encontra o diretório da especialidade (pode ter prefixo numérico)
        const dirs = fsSync.readdirSync(MEDICINA_DIR);
        const specialtyDir = dirs.find(dir =>
            dir.includes(specialtyName) &&
            fsSync.statSync(path.join(MEDICINA_DIR, dir)).isDirectory()
        );

        if (!specialtyDir) {
            console.warn(`⚠️  Diretório não encontrado para especialidade: ${specialtyName}`);
            return false;
        }

        const deckPath = path.join(MEDICINA_DIR, specialtyDir, deckName);
        const flashcardsFile = path.join(deckPath, 'flashcards.json');

        // Verifica se o diretório do deck existe
        if (!fsSync.existsSync(deckPath)) {
            console.warn(`⚠️  Diretório do deck não encontrado: ${deckPath}`);
            return false;
        }

        // Salva o arquivo
        await fs.writeFile(flashcardsFile, JSON.stringify(flashcards, null, 2), 'utf-8');

        console.log(`   ✓ Sincronizado: ${specialtyName}/${deckName}`);
        return true;
    } catch (error) {
        console.error(`   ✗ Erro ao sincronizar ${specialtyName}/${deckName}:`, error.message);
        return false;
    }
}

/**
 * Sincroniza todos os flashcards do summary.json para os arquivos individuais
 * @param {Object} summary - Objeto summary.json completo
 */
async function syncAllFlashcards(summary) {
    console.log('Sincronizando todos os flashcards...');

    let totalSynced = 0;
    let totalFailed = 0;

    for (const disciplina of summary.disciplinas) {
        for (const assunto of disciplina.assuntos) {
            for (const deck of assunto.decks) {
                const success = await syncFlashcardToFile(
                    assunto.nome,
                    deck.nome,
                    deck.flashcards
                );

                if (success) {
                    totalSynced++;
                } else {
                    totalFailed++;
                }
            }
        }
    }

    console.log(`\n✓ Sincronização concluída:`);
    console.log(`  - ${totalSynced} deck(s) sincronizado(s)`);
    if (totalFailed > 0) {
        console.log(`  - ${totalFailed} deck(s) com falha`);
    }

    return { totalSynced, totalFailed };
}

module.exports = {
    syncFlashcardToFile,
    syncAllFlashcards
};
