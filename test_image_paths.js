const fs = require('fs');
const path = require('path');

// Simula a função do servidor que constrói caminhos
function buildImagePath(especialidadeDir, deckNome, imgLocal) {
    const pathComponents = ['images', 'Medicina', especialidadeDir, deckNome, imgLocal];
    return pathComponents.map(encodeURIComponent).join('/');
}

// Testa com um exemplo real
const especialidadeDir = '2_Cirurgia';
const deckNome = 'Cirurgia Vascular';
const imgLocal = 'TRBEXfGhtVmEtEwJIrMO.png';

const serverPath = buildImagePath(especialidadeDir, deckNome, imgLocal);
console.log('Caminho gerado pelo servidor:', serverPath);

// Traduz para caminho físico (servidor mapeia /images para ./flashcards_output)
const physicalPath = serverPath.replace('images/', 'flashcards_output/');
const decodedPhysicalPath = decodeURIComponent(physicalPath);

console.log('Caminho físico (encoded):', physicalPath);
console.log('Caminho físico (decoded):', decodedPhysicalPath);

// Verifica se o arquivo existe
if (fs.existsSync(decodedPhysicalPath)) {
    console.log('✓ Arquivo encontrado!');
} else {
    console.log('✗ Arquivo NÃO encontrado');

    // Lista o diretório para ver o que existe
    const dir = path.dirname(decodedPhysicalPath);
    console.log('\nConteúdo do diretório:');
    try {
        const files = fs.readdirSync(dir);
        files.forEach(file => console.log('  -', file));
    } catch (error) {
        console.log('Erro ao ler diretório:', error.message);
    }
}
