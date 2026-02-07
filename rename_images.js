const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

// Função para obter o tipo de arquivo usando o comando 'file'
function getFileType(filePath) {
    try {
        const result = execSync(`file "${filePath}"`, { encoding: 'utf-8' });
        return result.toLowerCase();
    } catch (error) {
        console.error(`Erro ao verificar arquivo ${filePath}:`, error.message);
        return '';
    }
}

// Função para determinar a extensão apropriada
function getExtension(fileTypeOutput) {
    if (fileTypeOutput.includes('png image')) {
        return '.png';
    } else if (fileTypeOutput.includes('jpeg image') || fileTypeOutput.includes('jpg image')) {
        return '.jpeg';
    } else if (fileTypeOutput.includes('gif image')) {
        return '.gif';
    } else if (fileTypeOutput.includes('webp image')) {
        return '.webp';
    }
    return null;
}

// Função recursiva para encontrar arquivos sem extensão
function findFilesWithoutExtension(dir, filesList = []) {
    const files = fs.readdirSync(dir);

    for (const file of files) {
        const filePath = path.join(dir, file);
        const stat = fs.statSync(filePath);

        if (stat.isDirectory()) {
            findFilesWithoutExtension(filePath, filesList);
        } else if (!path.extname(file)) {
            // Arquivo sem extensão
            filesList.push(filePath);
        }
    }

    return filesList;
}

// Função principal
function renameImages() {
    const baseDir = './flashcards_output';

    console.log('Procurando arquivos sem extensão...');
    const filesWithoutExtension = findFilesWithoutExtension(baseDir);

    console.log(`Encontrados ${filesWithoutExtension.length} arquivos sem extensão.`);

    let renamedCount = 0;
    let pngCount = 0;
    let jpegCount = 0;
    let otherCount = 0;
    let errorCount = 0;

    for (const filePath of filesWithoutExtension) {
        const fileType = getFileType(filePath);
        const extension = getExtension(fileType);

        if (extension) {
            const newPath = filePath + extension;

            try {
                fs.renameSync(filePath, newPath);
                renamedCount++;

                if (extension === '.png') {
                    pngCount++;
                } else if (extension === '.jpeg') {
                    jpegCount++;
                } else {
                    otherCount++;
                }

                console.log(`✓ ${path.basename(filePath)} → ${path.basename(newPath)}`);
            } catch (error) {
                console.error(`✗ Erro ao renomear ${filePath}:`, error.message);
                errorCount++;
            }
        } else {
            console.warn(`? Tipo de arquivo desconhecido: ${filePath}`);
            console.warn(`  Tipo detectado: ${fileType}`);
            errorCount++;
        }
    }

    console.log('\n=== Resumo ===');
    console.log(`Total de arquivos processados: ${filesWithoutExtension.length}`);
    console.log(`Renomeados com sucesso: ${renamedCount}`);
    console.log(`  - PNG: ${pngCount}`);
    console.log(`  - JPEG: ${jpegCount}`);
    console.log(`  - Outros: ${otherCount}`);
    console.log(`Erros: ${errorCount}`);
}

// Executar
renameImages();
