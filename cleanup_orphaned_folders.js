/**
 * Script para limpar pastas órfãs
 * Remove pastas de decks e especialidades que não existem mais no summary.json
 *
 * Execute este script para limpar pastas antigas após deletar decks/especialidades
 */

const fs = require('fs').promises;
const fsSync = require('fs');
const path = require('path');

const SUMMARY_PATH = path.join(__dirname, 'flashcards_output/summary.json');
const MEDICINA_DIR = path.join(__dirname, 'flashcards_output/Medicina');

// Estatísticas
const stats = {
    specialtiesInSummary: 0,
    specialtiesOnDisk: 0,
    orphanedSpecialties: [],
    decksInSummary: 0,
    decksOnDisk: 0,
    orphanedDecks: [],
    deletedFolders: 0
};

/**
 * Carrega summary.json
 */
async function loadSummary() {
    const data = await fs.readFile(SUMMARY_PATH, 'utf-8');
    return JSON.parse(data);
}

/**
 * Verifica e remove pastas órfãs
 */
async function cleanupOrphanedFolders() {
    console.log('========================================');
    console.log('🧹 LIMPEZA DE PASTAS ÓRFÃS');
    console.log('========================================\n');

    const summary = await loadSummary();

    // Mapa de especialidades e decks que existem no summary
    const validSpecialties = new Map();
    const validDecks = new Map();

    // Coleta especialidades e decks válidos do summary
    for (const disciplina of summary.disciplinas) {
        for (const assunto of disciplina.assuntos) {
            stats.specialtiesInSummary++;
            validSpecialties.set(assunto.nome, assunto);

            const decksForSpecialty = [];
            for (const deck of assunto.decks) {
                stats.decksInSummary++;
                decksForSpecialty.push(deck.nome);
            }
            validDecks.set(assunto.nome, decksForSpecialty);
        }
    }

    console.log(`📊 Especialidades no summary.json: ${stats.specialtiesInSummary}`);
    console.log(`📊 Decks no summary.json: ${stats.decksInSummary}\n`);

    // Verifica pastas físicas
    const specialtyDirs = fsSync.readdirSync(MEDICINA_DIR);

    for (const specialtyDir of specialtyDirs) {
        const specialtyPath = path.join(MEDICINA_DIR, specialtyDir);

        if (!fsSync.statSync(specialtyPath).isDirectory()) {
            continue;
        }

        stats.specialtiesOnDisk++;

        // Extrai o nome da especialidade (remove prefixo numérico)
        const specialtyName = specialtyDir.replace(/^\d+_/, '');

        // Verifica se a especialidade existe no summary
        const specialtyExists = Array.from(validSpecialties.keys()).some(name =>
            specialtyDir.includes(name)
        );

        if (!specialtyExists) {
            // Especialidade órfã - marcar para deleção
            stats.orphanedSpecialties.push(specialtyDir);
            console.log(`❌ Especialidade órfã encontrada: ${specialtyDir}`);
        } else {
            // Especialidade válida - verificar decks dentro dela
            const deckDirs = fsSync.readdirSync(specialtyPath);

            for (const deckDir of deckDirs) {
                const deckPath = path.join(specialtyPath, deckDir);

                if (!fsSync.statSync(deckPath).isDirectory()) {
                    continue;
                }

                stats.decksOnDisk++;

                // Verifica se o deck existe no summary para esta especialidade
                const validDecksForSpecialty = validDecks.get(
                    Array.from(validSpecialties.keys()).find(name => specialtyDir.includes(name))
                ) || [];

                if (!validDecksForSpecialty.includes(deckDir)) {
                    // Deck órfão - marcar para deleção
                    stats.orphanedDecks.push({ specialty: specialtyDir, deck: deckDir });
                    console.log(`❌ Deck órfão encontrado: ${specialtyDir}/${deckDir}`);
                }
            }
        }
    }

    console.log(`\n📊 Especialidades no disco: ${stats.specialtiesOnDisk}`);
    console.log(`📊 Decks no disco: ${stats.decksOnDisk}\n`);

    // Resumo de órfãos encontrados
    console.log('========================================');
    console.log('📋 RESUMO DE ÓRFÃOS');
    console.log('========================================');
    console.log(`Especialidades órfãs: ${stats.orphanedSpecialties.length}`);
    console.log(`Decks órfãos: ${stats.orphanedDecks.length}\n`);

    if (stats.orphanedSpecialties.length === 0 && stats.orphanedDecks.length === 0) {
        console.log('✅ Nenhuma pasta órfã encontrada! Tudo está limpo.\n');
        return;
    }

    // Pergunta ao usuário se deseja deletar
    console.log('⚠️  Pastas órfãs serão DELETADAS PERMANENTEMENTE!');
    console.log('⚠️  Esta ação não pode ser desfeita.\n');

    // Deleta especialidades órfãs
    for (const specialtyDir of stats.orphanedSpecialties) {
        const specialtyPath = path.join(MEDICINA_DIR, specialtyDir);
        try {
            await fs.rm(specialtyPath, { recursive: true, force: true });
            stats.deletedFolders++;
            console.log(`✓ Deletada: ${specialtyDir}`);
        } catch (error) {
            console.error(`✗ Erro ao deletar ${specialtyDir}:`, error.message);
        }
    }

    // Deleta decks órfãos
    for (const orphan of stats.orphanedDecks) {
        const deckPath = path.join(MEDICINA_DIR, orphan.specialty, orphan.deck);
        try {
            await fs.rm(deckPath, { recursive: true, force: true });
            stats.deletedFolders++;
            console.log(`✓ Deletado: ${orphan.specialty}/${orphan.deck}`);
        } catch (error) {
            console.error(`✗ Erro ao deletar ${orphan.specialty}/${orphan.deck}:`, error.message);
        }
    }

    console.log('\n========================================');
    console.log('📊 RESULTADO FINAL');
    console.log('========================================');
    console.log(`Pastas deletadas: ${stats.deletedFolders}`);
    console.log('========================================\n');
    console.log('✅ Limpeza concluída!\n');
}

// Executa
cleanupOrphanedFolders().catch(error => {
    console.error('❌ Erro durante a limpeza:', error);
    process.exit(1);
});
