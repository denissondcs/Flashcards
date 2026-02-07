const fs = require('fs');
const path = require('path');

// Função para verificar se um arquivo com determinada extensão existe
function findImageWithExtension(baseDir, imageName) {
    // Se já tem extensão, retorna como está
    if (path.extname(imageName)) {
        return imageName;
    }

    // Tentar encontrar o arquivo com .png ou .jpeg
    const possibleExtensions = ['.png', '.jpeg', '.jpg', '.gif', '.webp'];

    for (const ext of possibleExtensions) {
        const imagePath = path.join(baseDir, imageName + ext);
        if (fs.existsSync(imagePath)) {
            return imageName + ext;
        }
    }

    return imageName; // Retorna o original se não encontrar
}

// Função para atualizar referências de imagem em um objeto, passando o caminho base
function updateImageReferences(obj, basePath = '') {
    if (typeof obj !== 'object' || obj === null) {
        return obj;
    }

    if (Array.isArray(obj)) {
        return obj.map(item => updateImageReferences(item, basePath));
    }

    const newObj = {};
    for (const [key, value] of Object.entries(obj)) {
        if (key === 'imagensLocaisPergunta' || key === 'imagensLocaisResposta') {
            // É um array de nomes de imagens
            if (Array.isArray(value)) {
                newObj[key] = value.map(imgName => {
                    if (typeof imgName === 'string' && !path.extname(imgName)) {
                        const newName = findImageWithExtension(basePath, imgName);
                        return newName;
                    }
                    return imgName;
                });
            } else {
                newObj[key] = value;
            }
        } else if (key === 'decks' && Array.isArray(value)) {
            // Processa decks, atualizando o basePath
            newObj[key] = value.map(deck => {
                const deckPath = path.join(basePath, deck.nome);
                return updateImageReferences(deck, deckPath);
            });
        } else if (key === 'especialidades' && Array.isArray(value)) {
            // Processa especialidades
            newObj[key] = value.map(esp => {
                const espPath = path.join('./flashcards_output/Medicina', esp.path);
                return updateImageReferences(esp, espPath);
            });
        } else {
            newObj[key] = updateImageReferences(value, basePath);
        }
    }
    return newObj;
}

// Função principal
function fixSummaryImages() {
    const summaryPath = './flashcards_output/summary.json';

    console.log('Atualizando summary.json...');

    try {
        const content = fs.readFileSync(summaryPath, 'utf-8');
        const data = JSON.parse(content);

        // Atualizar as referências
        const updatedData = updateImageReferences(data);

        // Salvar o arquivo atualizado
        const updatedContent = JSON.stringify(updatedData, null, 2);

        // Fazer backup antes de atualizar
        const backupPath = `./flashcards_output/summary_backup_before_fix_${Date.now()}.json`;
        fs.writeFileSync(backupPath, content, 'utf-8');
        console.log(`✓ Backup criado: ${backupPath}`);

        fs.writeFileSync(summaryPath, updatedContent, 'utf-8');
        console.log(`✓ summary.json atualizado com sucesso!`);

        // Contar quantas referências foram atualizadas
        const originalRefs = (content.match(/imagensLocais(Pergunta|Resposta)"/g) || []).length;
        const updatedRefs = (updatedContent.match(/\.(png|jpeg|jpg|gif|webp)"/g) || []).length;

        console.log(`\n=== Estatísticas ===`);
        console.log(`Referências de imagem com extensão: ${updatedRefs}`);

    } catch (error) {
        console.error('✗ Erro ao processar summary.json:', error.message);
        console.error(error.stack);
    }
}

// Executar
fixSummaryImages();
