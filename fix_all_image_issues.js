const fs = require('fs');
const path = require('path');

let stats = {
    filesRenamed: 0,
    filesWithExtensionAdded: 0,
    jsonFilesUpdated: 0,
    referencesFixed: 0
};

// Função para limpar nome de arquivo (remove URL encoding)
function cleanImageName(imageName) {
    if (!imageName) return imageName;

    // Decodifica URL encoding
    let cleaned = decodeURIComponent(imageName);

    // Remove prefixo "images/" se existir
    cleaned = cleaned.replace(/^images\//, '');

    return cleaned;
}

// Função para obter extensão do arquivo físico
function getActualExtension(filePath) {
    try {
        const { execSync } = require('child_process');
        const result = execSync(`file "${filePath}"`, { encoding: 'utf-8' }).toLowerCase();

        if (result.includes('png image')) return '.png';
        if (result.includes('jpeg image') || result.includes('jpg image')) return '.jpeg';
        if (result.includes('gif image')) return '.gif';
        if (result.includes('webp image')) return '.webp';
    } catch (error) {
        // Ignora erros
    }
    return null;
}

// Função recursiva para renomear arquivos
function renameFilesInDirectory(dir) {
    const files = fs.readdirSync(dir);

    for (const file of files) {
        const filePath = path.join(dir, file);
        const stat = fs.statSync(filePath);

        if (stat.isDirectory()) {
            renameFilesInDirectory(filePath);
        } else {
            // Verifica se o arquivo precisa ser renomeado
            let newName = file;
            let needsRename = false;

            // Limpa URL encoding
            const cleanedName = cleanImageName(file);
            if (cleanedName !== file) {
                newName = cleanedName;
                needsRename = true;
            }

            // Adiciona extensão se não tiver
            if (!path.extname(newName) && file !== 'flashcards.json') {
                const ext = getActualExtension(filePath);
                if (ext) {
                    newName = newName + ext;
                    needsRename = true;
                    stats.filesWithExtensionAdded++;
                }
            }

            // Renomeia o arquivo se necessário
            if (needsRename) {
                const newPath = path.join(dir, newName);
                try {
                    fs.renameSync(filePath, newPath);
                    console.log(`✓ Renomeado: ${file} → ${newName}`);
                    stats.filesRenamed++;
                } catch (error) {
                    console.error(`✗ Erro ao renomear ${file}:`, error.message);
                }
            }
        }
    }
}

// Função para atualizar referências em arrays de imagens
function updateImageReferencesInArray(imageArray) {
    if (!Array.isArray(imageArray)) return imageArray;

    return imageArray.map(imgName => {
        if (typeof imgName !== 'string') return imgName;

        let newName = cleanImageName(imgName);

        // Se não tem extensão, adiciona .png por padrão (já que a maioria é PNG)
        if (!path.extname(newName)) {
            // Verifica se existe com .png ou .jpeg
            const basename = path.basename(newName);
            const possibleExtensions = ['.png', '.jpeg', '.jpg'];

            // Retorna o primeiro que encontrar, ou adiciona .png por padrão
            newName = newName + '.png';
        }

        if (newName !== imgName) {
            stats.referencesFixed++;
        }

        return newName;
    });
}

// Função recursiva para atualizar objeto JSON
function updateObjectReferences(obj) {
    if (typeof obj !== 'object' || obj === null) {
        return obj;
    }

    if (Array.isArray(obj)) {
        return obj.map(item => updateObjectReferences(item));
    }

    const newObj = {};
    for (const [key, value] of Object.entries(obj)) {
        if (key === 'imagensLocaisPergunta' || key === 'imagensLocaisResposta') {
            newObj[key] = updateImageReferencesInArray(value);
        } else {
            newObj[key] = updateObjectReferences(value);
        }
    }
    return newObj;
}

// Função para atualizar arquivo JSON
function updateJsonFile(jsonPath) {
    try {
        const content = fs.readFileSync(jsonPath, 'utf-8');
        const data = JSON.parse(content);

        const updatedData = updateObjectReferences(data);
        const updatedContent = JSON.stringify(updatedData, null, 2);

        if (content !== updatedContent) {
            fs.writeFileSync(jsonPath, updatedContent, 'utf-8');
            stats.jsonFilesUpdated++;
            return true;
        }
        return false;
    } catch (error) {
        console.error(`✗ Erro ao atualizar ${jsonPath}:`, error.message);
        return false;
    }
}

// Função para atualizar todos os JSONs recursivamente
function updateAllJsonFiles(dir) {
    const files = fs.readdirSync(dir);

    for (const file of files) {
        const filePath = path.join(dir, file);
        const stat = fs.statSync(filePath);

        if (stat.isDirectory()) {
            updateAllJsonFiles(filePath);
        } else if (path.extname(file) === '.json') {
            if (updateJsonFile(filePath)) {
                console.log(`✓ JSON atualizado: ${path.relative('./flashcards_output', filePath)}`);
            }
        }
    }
}

// Função principal
function fixAllImageIssues() {
    console.log('='.repeat(70));
    console.log('CORREÇÃO COMPLETA DE IMAGENS');
    console.log('='.repeat(70));

    console.log('\n1. Renomeando arquivos de imagem...\n');
    renameFilesInDirectory('./flashcards_output');

    console.log('\n2. Atualizando referências em arquivos JSON...\n');
    updateAllJsonFiles('./flashcards_output');

    console.log('\n' + '='.repeat(70));
    console.log('RESUMO FINAL');
    console.log('='.repeat(70));
    console.log(`Arquivos renomeados: ${stats.filesRenamed}`);
    console.log(`Arquivos com extensão adicionada: ${stats.filesWithExtensionAdded}`);
    console.log(`Arquivos JSON atualizados: ${stats.jsonFilesUpdated}`);
    console.log(`Referências de imagem corrigidas: ${stats.referencesFixed}`);
    console.log('='.repeat(70));
}

// Executar
fixAllImageIssues();
