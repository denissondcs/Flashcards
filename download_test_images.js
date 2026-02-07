/**
 * Baixa imagens gratuitas da web para o deck de teste
 */

const fs = require('fs').promises;
const fsSync = require('fs');
const path = require('path');
const axios = require('axios');

const SUMMARY_PATH = path.join(__dirname, 'flashcards_output/summary.json');
const TEST_DECK_DIR = path.join(__dirname, 'flashcards_output/Medicina/99_TESTE/Uso de Crase');
const FLASHCARDS_PATH = path.join(TEST_DECK_DIR, 'flashcards.json');

// Imagens gratuitas do Unsplash (via Lorem Picsum) - diferentes categorias
const IMAGE_URLS = [
    'https://picsum.photos/seed/crase1/800/600', // Natureza
    'https://picsum.photos/seed/crase2/800/600', // Arquitetura
    'https://picsum.photos/seed/crase3/800/600', // Tecnologia
    'https://picsum.photos/seed/crase4/800/600', // Pessoas
    'https://picsum.photos/seed/crase5/800/600', // Paisagem
    'https://picsum.photos/seed/crase6/800/600'  // Abstrato
];

async function downloadImage(url, outputPath) {
    try {
        const response = await axios.get(url, {
            responseType: 'arraybuffer',
            timeout: 30000,
            maxRedirects: 5
        });

        await fs.writeFile(outputPath, response.data);
        return true;
    } catch (error) {
        console.error(`   ✗ Erro ao baixar ${url}:`, error.message);
        return false;
    }
}

async function downloadTestImages() {
    console.log('========================================');
    console.log('🌐 BAIXANDO IMAGENS DA WEB');
    console.log('========================================\n');

    try {
        // 1. Remove imagens antigas
        console.log('🗑️  Removendo imagens antigas...');
        const files = fsSync.readdirSync(TEST_DECK_DIR);
        for (const file of files) {
            if (file.endsWith('.png') || file.endsWith('.jpg')) {
                await fs.unlink(path.join(TEST_DECK_DIR, file));
                console.log(`   ✓ Removido: ${file}`);
            }
        }

        // 2. Baixa novas imagens
        console.log('\n📥 Baixando imagens gratuitas do Lorem Picsum...');
        const downloadedImages = [];

        for (let i = 0; i < IMAGE_URLS.length; i++) {
            const imageName = `imagem_teste_${i + 1}.jpg`;
            const imagePath = path.join(TEST_DECK_DIR, imageName);

            console.log(`   ⏳ Baixando: ${imageName}...`);
            const success = await downloadImage(IMAGE_URLS[i], imagePath);

            if (success) {
                downloadedImages.push(imageName);
                console.log(`   ✓ Salvo: ${imageName}`);
            }
        }

        if (downloadedImages.length === 0) {
            console.log('\n❌ Nenhuma imagem foi baixada!');
            process.exit(1);
        }

        // 3. Lê flashcards.json
        console.log('\n📝 Atualizando flashcards...');
        const data = await fs.readFile(FLASHCARDS_PATH, 'utf-8');
        const flashcards = JSON.parse(data);

        // 4. Adiciona imagens aos cards específicos
        const cardsWithImages = [
            { cardIndex: 0, images: [downloadedImages[0]] }, // Card 1
            { cardIndex: 4, images: [downloadedImages[1]] }, // Card 5
            { cardIndex: 9, images: [downloadedImages[2]] }, // Card 10
            { cardIndex: 11, images: [downloadedImages[3]] }, // Card 12
            { cardIndex: 15, images: [downloadedImages[4]] }, // Card 16
            { cardIndex: 19, images: [downloadedImages[5]] }  // Card 20
        ];

        for (const { cardIndex, images } of cardsWithImages) {
            if (images[0]) {
                flashcards[cardIndex].imagensLocaisResposta = images;
                console.log(`   ✓ Imagem adicionada ao Card #${cardIndex + 1}`);
            }
        }

        // 5. Salva flashcards.json
        await fs.writeFile(FLASHCARDS_PATH, JSON.stringify(flashcards, null, 2), 'utf-8');
        console.log('   ✓ flashcards.json atualizado');

        // 6. Atualiza summary.json
        const summaryData = await fs.readFile(SUMMARY_PATH, 'utf-8');
        const summary = JSON.parse(summaryData);

        const medicina = summary.disciplinas[0];
        const testeSpecialty = medicina.assuntos.find(a => a.nome === 'TESTE');

        if (testeSpecialty) {
            testeSpecialty.decks[0].flashcards = flashcards;
            await fs.writeFile(SUMMARY_PATH, JSON.stringify(summary, null, 2), 'utf-8');
            console.log('   ✓ summary.json atualizado');
        }

        console.log('\n========================================');
        console.log('📊 RESUMO');
        console.log('========================================');
        console.log(`Imagens baixadas: ${downloadedImages.length}`);
        console.log(`Cards com imagens: 1, 5, 10, 12, 16, 20`);
        console.log(`Fonte: Lorem Picsum (picsum.photos)`);
        console.log('========================================\n');

        console.log('✅ Imagens da web baixadas com sucesso!');
        console.log('✅ Imagens são de uso livre e gratuito (Lorem Picsum).');
        console.log('✅ Recarregue a página para ver as novas imagens.\n');

    } catch (error) {
        console.error('❌ Erro ao baixar imagens:', error);
        process.exit(1);
    }
}

// Executa
downloadTestImages();
