const fs = require('fs');
const path = require('path');

// Função para obter todos os arquivos JSON recursivamente
function findJsonFiles(dir, jsonFilesList = []) {
    const files = fs.readdirSync(dir);

    for (const file of files) {
        const filePath = path.join(dir, file);
        const stat = fs.statSync(filePath);

        if (stat.isDirectory()) {
            findJsonFiles(filePath, jsonFilesList);
        } else if (path.extname(file) === '.json') {
            jsonFilesList.push(filePath);
        }
    }

    return jsonFilesList;
}

// Função para verificar se um arquivo com determinada extensão existe
function findImageWithExtension(baseDir, imageName) {
    // Tentar encontrar o arquivo com .png ou .jpeg
    const possibleExtensions = ['.png', '.jpeg', '.jpg', '.gif', '.webp'];

    for (const ext of possibleExtensions) {
        const imagePath = path.join(baseDir, imageName + ext);
        if (fs.existsSync(imagePath)) {
            return imageName + ext;
        }
    }

    return null;
}

// Função para atualizar referências de imagem em um objeto
function updateImageReferences(obj, baseDir) {
    if (typeof obj !== 'object' || obj === null) {
        return obj;
    }

    if (Array.isArray(obj)) {
        return obj.map(item => {
            if (typeof item === 'string' && !path.extname(item)) {
                // É um nome de arquivo sem extensão
                const newName = findImageWithExtension(baseDir, item);
                if (newName) {
                    return newName;
                }
            }
            return updateImageReferences(item, baseDir);
        });
    }

    const newObj = {};
    for (const [key, value] of Object.entries(obj)) {
        newObj[key] = updateImageReferences(value, baseDir);
    }
    return newObj;
}

// Função principal
function updateJsonFiles() {
    const baseDir = './flashcards_output';

    console.log('Procurando arquivos JSON...');
    const jsonFiles = findJsonFiles(baseDir);

    console.log(`Encontrados ${jsonFiles.length} arquivos JSON.`);

    let updatedFilesCount = 0;
    let totalReferencesUpdated = 0;

    for (const jsonFilePath of jsonFiles) {
        try {
            const content = fs.readFileSync(jsonFilePath, 'utf-8');
            const originalData = JSON.parse(content);

            // Obter o diretório do arquivo JSON para procurar imagens locais
            const jsonDir = path.dirname(jsonFilePath);

            // Atualizar as referências
            const updatedData = updateImageReferences(originalData, jsonDir);

            // Verificar se houve mudanças
            const updatedContent = JSON.stringify(updatedData, null, 2);
            if (content !== updatedContent) {
                fs.writeFileSync(jsonFilePath, updatedContent, 'utf-8');
                updatedFilesCount++;

                // Contar quantas referências foram atualizadas
                const originalStr = JSON.stringify(originalData);
                const updatedStr = JSON.stringify(updatedData);
                const referencesChanged = (originalStr.match(/\.(png|jpeg|jpg|gif|webp)"/g) || []).length -
                                         (content.match(/\.(png|jpeg|jpg|gif|webp)"/g) || []).length;
                totalReferencesUpdated += Math.abs(referencesChanged);

                console.log(`✓ Atualizado: ${path.relative(baseDir, jsonFilePath)}`);
            }
        } catch (error) {
            console.error(`✗ Erro ao processar ${jsonFilePath}:`, error.message);
        }
    }

    console.log('\n=== Resumo ===');
    console.log(`Total de arquivos JSON: ${jsonFiles.length}`);
    console.log(`Arquivos atualizados: ${updatedFilesCount}`);
    console.log(`Referências de imagem atualizadas: ${totalReferencesUpdated}`);
}

// Executar
updateJsonFiles();
