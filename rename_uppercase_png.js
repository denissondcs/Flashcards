const fs = require('fs');
const path = require('path');

function findAndRenamePNG(dir) {
    const files = fs.readdirSync(dir);

    for (const file of files) {
        const filePath = path.join(dir, file);
        const stat = fs.statSync(filePath);

        if (stat.isDirectory()) {
            findAndRenamePNG(filePath);
        } else if (file.endsWith('.PNG')) {
            const newName = file.slice(0, -4) + '.png';
            const newPath = path.join(dir, newName);

            try {
                fs.renameSync(filePath, newPath);
                console.log(`✓ Renomeado: ${file} → ${newName}`);
            } catch (error) {
                console.error(`✗ Erro ao renomear ${file}:`, error.message);
            }
        }
    }
}

// Função para atualizar referências nos JSONs
function updatePNGReferencesInJson(dir) {
    const files = fs.readdirSync(dir);

    for (const file of files) {
        const filePath = path.join(dir, file);
        const stat = fs.statSync(filePath);

        if (stat.isDirectory()) {
            updatePNGReferencesInJson(filePath);
        } else if (file.endsWith('.json')) {
            try {
                const content = fs.readFileSync(filePath, 'utf-8');
                const updatedContent = content.replace(/\.PNG"/g, '.png"');

                if (content !== updatedContent) {
                    fs.writeFileSync(filePath, updatedContent, 'utf-8');
                    console.log(`✓ JSON atualizado: ${path.relative('./flashcards_output', filePath)}`);
                }
            } catch (error) {
                console.error(`✗ Erro ao atualizar ${filePath}:`, error.message);
            }
        }
    }
}

console.log('1. Renomeando arquivos .PNG para .png...\n');
findAndRenamePNG('./flashcards_output');

console.log('\n2. Atualizando referências nos JSONs...\n');
updatePNGReferencesInJson('./flashcards_output');

console.log('\n✓ Concluído!');
