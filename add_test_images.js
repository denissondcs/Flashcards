/**
 * Adiciona imagens de exemplo ao deck de teste
 */

const fs = require('fs').promises;
const fsSync = require('fs');
const path = require('path');

const SUMMARY_PATH = path.join(__dirname, 'flashcards_output/summary.json');
const TEST_DECK_DIR = path.join(__dirname, 'flashcards_output/Medicina/99_TESTE/Uso de Crase');
const FLASHCARDS_PATH = path.join(TEST_DECK_DIR, 'flashcards.json');

// Imagens source para copiar
const SOURCE_IMAGES = [
    'flashcards_output/Medicina/10_Medicina Preventiva/Atenção Primária à Saúde no Brasil/images%2Fpaste-adef00f3e02373023262467e0791913f5f5519a1.png',
    'flashcards_output/Medicina/10_Medicina Preventiva/Atenção Primária à Saúde no Brasil/images%2Fpaste-fe157de20148f27ad17af82a7eae3b297023c8ed.png',
    'flashcards_output/Medicina/10_Medicina Preventiva/Atenção Primária à Saúde no Brasil/images%2Fpaste-25bc89865e2b38738d6e7e4aee85e76061598321.png',
    'flashcards_output/Medicina/10_Medicina Preventiva/Atenção Primária à Saúde no Brasil/images%2Fpaste-130e6f2e3744d96cd709bd52f76f3c51bfa1ed51.png'
];

async function addTestImages() {
    console.log('========================================');
    console.log('🖼️  ADICIONANDO IMAGENS DE TESTE');
    console.log('========================================\n');

    try {
        // 1. Lê flashcards.json
        const data = await fs.readFile(FLASHCARDS_PATH, 'utf-8');
        const flashcards = JSON.parse(data);

        // 2. Copia imagens e atualiza cards específicos
        const cardsWithImages = [1, 5, 10, 12]; // Cards que terão imagens

        for (let i = 0; i < cardsWithImages.length && i < SOURCE_IMAGES.length; i++) {
            const cardIndex = cardsWithImages[i] - 1;
            const sourceImage = SOURCE_IMAGES[i];

            if (!fsSync.existsSync(sourceImage)) {
                console.log(`⚠️  Imagem não encontrada: ${sourceImage}`);
                continue;
            }

            // Nome da imagem de destino
            const destImageName = `exemplo_crase_${i + 1}.png`;
            const destImagePath = path.join(TEST_DECK_DIR, destImageName);

            // Copia imagem
            await fs.copyFile(sourceImage, destImagePath);
            console.log(`✓ Imagem copiada: ${destImageName}`);

            // Atualiza flashcard (adiciona imagem na resposta)
            flashcards[cardIndex].imagensLocaisResposta = [destImageName];
        }

        // 3. Salva flashcards.json atualizado
        await fs.writeFile(FLASHCARDS_PATH, JSON.stringify(flashcards, null, 2), 'utf-8');
        console.log('✓ flashcards.json atualizado');

        // 4. Atualiza summary.json
        const summaryData = await fs.readFile(SUMMARY_PATH, 'utf-8');
        const summary = JSON.parse(summaryData);

        const medicina = summary.disciplinas[0];
        const testeSpecialty = medicina.assuntos.find(a => a.nome === 'TESTE');

        if (testeSpecialty) {
            testeSpecialty.decks[0].flashcards = flashcards;
            await fs.writeFile(SUMMARY_PATH, JSON.stringify(summary, null, 2), 'utf-8');
            console.log('✓ summary.json atualizado');
        }

        console.log('\n========================================');
        console.log('📊 RESUMO');
        console.log('========================================');
        console.log(`Imagens adicionadas: ${cardsWithImages.length}`);
        console.log(`Cards com imagens: ${cardsWithImages.join(', ')}`);
        console.log('========================================\n');

        console.log('✅ Imagens de teste adicionadas com sucesso!');
        console.log('✅ Recarregue a página para ver as imagens nos cards.\n');

    } catch (error) {
        console.error('❌ Erro ao adicionar imagens:', error);
        process.exit(1);
    }
}

// Executa
addTestImages();
