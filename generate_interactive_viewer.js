/**
 * Gera visualizador HTML interativo com todos os flashcards
 * - Sidebar com navegação por especialidade e assunto
 * - JSON embutido no HTML
 * - Imagens como arquivos externos (referência por path)
 * - Single-file HTML (mas com imagens externas)
 */

const fs = require('fs').promises;
const fsSync = require('fs');
const path = require('path');

class InteractiveViewerGenerator {
    constructor(outputDir = "flashcards_output") {
        this.outputDir = outputDir;
        this.summaryPath = path.join(outputDir, 'summary.json');
        this.medicinaDirPath = path.join(outputDir, 'Medicina');
    }

    async generate() {
        console.log('='.repeat(70));
        console.log('Gerando Visualizador Interativo de Flashcards');
        console.log('='.repeat(70));

        // Lê summary.json
        console.log('\n1. Carregando summary.json...');
        const summaryData = await fs.readFile(this.summaryPath, 'utf-8');
        const summary = JSON.parse(summaryData);

        // Processa caminhos das imagens (não embute, só mapeia os paths)
        console.log('\n2. Mapeando caminhos das imagens...');
        const dataWithImagePaths = await this.mapImagePaths(summary);

        // Gera HTML diretamente em arquivo (streaming)
        console.log('\n3. Gerando HTML...');
        const outputPath = path.join(this.outputDir, 'interactive_viewer.html');
        await this.generateHTMLToFile(dataWithImagePaths, outputPath);

        const stats = fsSync.statSync(outputPath);
        const sizeMB = (stats.size / (1024 * 1024)).toFixed(2);

        console.log('\n' + '='.repeat(70));
        console.log(`✓ Visualizador gerado com sucesso!`);
        console.log(`  Arquivo: ${outputPath}`);
        console.log(`  Tamanho: ${sizeMB} MB`);
        console.log('='.repeat(70));
        console.log('\nPara abrir, execute:');
        console.log(`  start ${outputPath}`);
        console.log('='.repeat(70));
        console.log('\nNOTA: As imagens são carregadas da pasta flashcards_output/Medicina');
        console.log('      Mantenha a estrutura de pastas intacta para visualizar as imagens.');
        console.log('='.repeat(70));

        return outputPath;
    }

    async mapImagePaths(summary) {
        console.log('   Processando caminhos das imagens...');

        let totalImages = 0;
        let foundImages = 0;
        let missingImages = 0;

        for (const disciplina of summary.disciplinas) {
            for (const assunto of disciplina.assuntos) {
                // Encontra o diretório da especialidade (com prefixo numérico)
                const especialidadeDirs = fsSync.readdirSync(this.medicinaDirPath)
                    .filter(dir => {
                        const fullPath = path.join(this.medicinaDirPath, dir);
                        return fsSync.statSync(fullPath).isDirectory() && dir.includes(assunto.nome);
                    });

                if (especialidadeDirs.length === 0) {
                    console.warn(`   ⚠️  Diretório não encontrado para: ${assunto.nome}`);
                    continue;
                }

                const especialidadeDir = especialidadeDirs[0];

                for (const deck of assunto.decks) {
                    // Determina o caminho do deck
                    const deckPath = path.join(this.medicinaDirPath, especialidadeDir, deck.nome);

                    for (const card of deck.flashcards) {
                        // Mapeia imagens da pergunta
                        if (card.imagensLocaisPergunta && card.imagensLocaisPergunta.length > 0) {
                            card.imagensPathPergunta = [];
                            for (const imgLocal of card.imagensLocaisPergunta) {
                                totalImages++;
                                const imgPath = path.join(deckPath, imgLocal);

                                if (fsSync.existsSync(imgPath)) {
                                    // Caminho relativo do HTML para a imagem
                                    // HTML está em: flashcards_output/interactive_viewer.html
                                    // Imagem está em: flashcards_output/Medicina/{especialidade}/{deck}/{imagem}
                                    // Codifica cada componente do path para evitar problemas com caracteres especiais
                                    const pathComponents = ['Medicina', especialidadeDir, deck.nome, imgLocal];
                                    const relativePath = pathComponents.map(encodeURIComponent).join('/');
                                    card.imagensPathPergunta.push(relativePath);
                                    foundImages++;
                                } else {
                                    missingImages++;
                                }
                            }
                        }

                        // Mapeia imagens da resposta
                        if (card.imagensLocaisResposta && card.imagensLocaisResposta.length > 0) {
                            card.imagensPathResposta = [];
                            for (const imgLocal of card.imagensLocaisResposta) {
                                totalImages++;
                                const imgPath = path.join(deckPath, imgLocal);

                                if (fsSync.existsSync(imgPath)) {
                                    // Codifica cada componente do path para evitar problemas com caracteres especiais
                                    const pathComponents = ['Medicina', especialidadeDir, deck.nome, imgLocal];
                                    const relativePath = pathComponents.map(encodeURIComponent).join('/');
                                    card.imagensPathResposta.push(relativePath);
                                    foundImages++;
                                } else {
                                    missingImages++;
                                }
                            }
                        }
                    }
                }
            }
        }

        console.log(`   ✓ Total de imagens processadas: ${totalImages}`);
        console.log(`   ✓ Imagens encontradas: ${foundImages}`);
        if (missingImages > 0) {
            console.log(`   ⚠️  Imagens não encontradas: ${missingImages}`);
        }

        return summary;
    }

    async generateHTMLToFile(data, outputPath) {
        // Calcula estatísticas
        let totalDecks = 0;
        let totalCards = 0;

        for (const disciplina of data.disciplinas) {
            for (const assunto of disciplina.assuntos) {
                totalDecks += assunto.numDecks;
                for (const deck of assunto.decks) {
                    totalCards += deck.numCards;
                }
            }
        }

        // Cria stream de escrita
        const stream = fsSync.createWriteStream(outputPath, { encoding: 'utf-8' });

        // Escreve cabeçalho HTML
        stream.write(`<!DOCTYPE html>
<html lang="pt-BR">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Flashcards Medicina - Visualizador Interativo</title>
    <style>
        * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
        }

        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, sans-serif;
            line-height: 1.6;
            color: #2c3e50;
            background: #f5f7fa;
            overflow: hidden;
        }

        .container {
            display: flex;
            height: 100vh;
        }

        /* Sidebar */
        .sidebar {
            width: 320px;
            background: white;
            border-right: 1px solid #e1e4e8;
            display: flex;
            flex-direction: column;
            overflow: hidden;
        }

        .sidebar-header {
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            color: white;
            padding: 20px;
            flex-shrink: 0;
        }

        .sidebar-header h1 {
            font-size: 1.3em;
            margin-bottom: 5px;
        }

        .sidebar-header .stats {
            font-size: 0.85em;
            opacity: 0.9;
        }

        .search-box {
            padding: 15px;
            border-bottom: 1px solid #e1e4e8;
            flex-shrink: 0;
        }

        .search-box input {
            width: 100%;
            padding: 10px 15px;
            border: 1px solid #d1d5da;
            border-radius: 6px;
            font-size: 14px;
            outline: none;
            transition: border-color 0.2s;
        }

        .search-box input:focus {
            border-color: #667eea;
            box-shadow: 0 0 0 3px rgba(102, 126, 234, 0.1);
        }

        .navigation {
            flex: 1;
            overflow-y: auto;
            padding: 10px;
        }

        .specialty {
            margin-bottom: 5px;
        }

        .specialty-header {
            background: #f6f8fa;
            padding: 12px 15px;
            border-radius: 6px;
            cursor: pointer;
            font-weight: 600;
            color: #24292e;
            display: flex;
            align-items: center;
            justify-content: space-between;
            transition: all 0.2s;
            user-select: none;
        }

        .specialty-header:hover {
            background: #e1e4e8;
        }

        .specialty-header.expanded {
            background: #667eea;
            color: white;
        }

        .specialty-name {
            flex: 1;
        }

        .specialty-toggle {
            font-size: 0.7em;
            margin-left: 10px;
            transition: transform 0.2s;
        }

        .specialty-header.expanded .specialty-toggle {
            transform: rotate(180deg);
        }

        .specialty-count {
            font-size: 0.8em;
            opacity: 0.7;
            margin-left: 8px;
            font-weight: normal;
        }

        .decks-list {
            display: none;
            padding: 5px 0 5px 10px;
        }

        .decks-list.expanded {
            display: block;
        }

        .deck-item {
            padding: 10px 15px;
            margin: 2px 0;
            border-radius: 4px;
            cursor: pointer;
            transition: all 0.2s;
            border-left: 3px solid transparent;
            font-size: 0.9em;
            background: white;
        }

        .deck-item:hover {
            background: #f6f8fa;
            border-left-color: #667eea;
            transform: translateX(2px);
        }

        .deck-item.active {
            background: #e3f2fd;
            border-left-color: #2196f3;
            font-weight: 500;
        }

        .deck-name {
            display: block;
            margin-bottom: 3px;
        }

        .deck-count {
            font-size: 0.85em;
            color: #6c757d;
        }

        /* Main Content */
        .main-content {
            flex: 1;
            overflow-y: auto;
            padding: 30px;
            background: #f5f7fa;
        }

        .content-header {
            margin-bottom: 30px;
        }

        .content-header h2 {
            color: #24292e;
            font-size: 2em;
            margin-bottom: 5px;
        }

        .content-header .breadcrumb {
            color: #586069;
            font-size: 0.9em;
        }

        .deck-section {
            background: white;
            border-radius: 8px;
            overflow: hidden;
            box-shadow: 0 2px 8px rgba(0,0,0,0.1);
        }

        .deck-header {
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            color: white;
            padding: 20px 25px;
        }

        .deck-header h3 {
            font-size: 1.4em;
            margin-bottom: 5px;
        }

        .deck-info {
            font-size: 0.9em;
            opacity: 0.9;
        }

        .flashcards-container {
            padding: 10px;
        }

        .flashcard {
            background: #fafbfc;
            border: 1px solid #e1e4e8;
            border-radius: 6px;
            padding: 20px;
            margin-bottom: 15px;
        }

        .flashcard:last-child {
            margin-bottom: 0;
        }

        .flashcard-number {
            display: inline-block;
            background: #667eea;
            color: white;
            padding: 4px 12px;
            border-radius: 20px;
            font-size: 0.85em;
            font-weight: bold;
            margin-bottom: 15px;
        }

        .question {
            background: #e3f2fd;
            border-left: 4px solid #2196f3;
            padding: 15px;
            margin-bottom: 15px;
            border-radius: 4px;
        }

        .question-label {
            font-weight: bold;
            color: #1976d2;
            display: block;
            margin-bottom: 8px;
            font-size: 0.9em;
            text-transform: uppercase;
        }

        .answer {
            background: #e8f5e9;
            border-left: 4px solid #4caf50;
            padding: 15px;
            border-radius: 4px;
        }

        .answer-label {
            font-weight: bold;
            color: #388e3c;
            display: block;
            margin-bottom: 8px;
            font-size: 0.9em;
            text-transform: uppercase;
        }

        .images {
            margin-top: 15px;
        }

        .image-container {
            margin: 10px 0;
            text-align: center;
        }

        .image-container img {
            max-width: 100%;
            max-height: 400px;
            border: 1px solid #e1e4e8;
            border-radius: 4px;
            padding: 5px;
            background: white;
        }

        .empty-state {
            text-align: center;
            padding: 100px 20px;
            color: #586069;
        }

        .empty-state-icon {
            font-size: 5em;
            margin-bottom: 20px;
            opacity: 0.3;
        }

        .empty-state h2 {
            color: #24292e;
            margin-bottom: 10px;
        }

        /* Print styles */
        @media print {
            .sidebar {
                display: none;
            }

            .main-content {
                padding: 0;
            }

            .flashcard {
                page-break-inside: avoid;
            }

            .deck-section {
                page-break-before: auto;
            }
        }

        /* Scrollbar styling */
        .navigation::-webkit-scrollbar,
        .main-content::-webkit-scrollbar {
            width: 8px;
        }

        .navigation::-webkit-scrollbar-track,
        .main-content::-webkit-scrollbar-track {
            background: #f1f1f1;
        }

        .navigation::-webkit-scrollbar-thumb,
        .main-content::-webkit-scrollbar-thumb {
            background: #888;
            border-radius: 4px;
        }

        .navigation::-webkit-scrollbar-thumb:hover,
        .main-content::-webkit-scrollbar-thumb:hover {
            background: #555;
        }
    </style>
</head>
<body>
    <div class="container">
        <!-- Sidebar -->
        <aside class="sidebar">
            <div class="sidebar-header">
                <h1>📚 Flashcards Medicina</h1>
                <div class="stats">
                    ${totalDecks} decks • ${totalCards} flashcards
                </div>
            </div>

            <div class="search-box">
                <input
                    type="text"
                    id="search-input"
                    placeholder="Buscar especialidade ou deck..."
                    autocomplete="off"
                >
            </div>

            <nav class="navigation" id="navigation">
                <!-- Será preenchido pelo JavaScript -->
            </nav>
        </aside>

        <!-- Main Content -->
        <main class="main-content" id="main-content">
            <div class="empty-state">
                <div class="empty-state-icon">📖</div>
                <h2>Selecione um deck</h2>
                <p>Escolha uma especialidade na barra lateral e depois selecione um deck para visualizar os flashcards</p>
            </div>
        </main>
    </div>

    <script>
        // Dados embutidos
        const flashcardsData = `);

        // Escreve dados em formato JSON, mas em chunks para evitar limite de string
        this.writeJSONChunked(stream, data);

        stream.write(`;

        // Estado da aplicação
        let currentDeckId = null;

        // Inicialização
        document.addEventListener('DOMContentLoaded', () => {
            renderNavigation();
            setupSearch();
            loadState();
        });

        // Renderiza navegação na sidebar
        function renderNavigation() {
            const nav = document.getElementById('navigation');
            nav.innerHTML = '';

            flashcardsData.disciplinas.forEach(disciplina => {
                disciplina.assuntos.forEach(assunto => {
                    // Cria elemento da especialidade
                    const specialtyDiv = document.createElement('div');
                    specialtyDiv.className = 'specialty';
                    specialtyDiv.dataset.specialtyId = assunto.id;

                    // Header da especialidade
                    const header = document.createElement('div');
                    header.className = 'specialty-header';
                    header.innerHTML = \`
                        <span class="specialty-name">
                            \${assunto.nome}
                            <span class="specialty-count">(\${assunto.numDecks})</span>
                        </span>
                        <span class="specialty-toggle">▼</span>
                    \`;
                    header.onclick = () => toggleSpecialty(assunto.id);

                    // Lista de decks
                    const decksList = document.createElement('div');
                    decksList.className = 'decks-list';
                    decksList.id = \`decks-\${assunto.id}\`;

                    assunto.decks.forEach(deck => {
                        const deckItem = document.createElement('div');
                        deckItem.className = 'deck-item';
                        deckItem.dataset.deckId = deck.id;
                        deckItem.dataset.specialtyId = assunto.id;
                        deckItem.innerHTML = \`
                            <div class="deck-name">\${deck.nome}</div>
                            <div class="deck-count">\${deck.numCards} flashcard\${deck.numCards !== 1 ? 's' : ''}</div>
                        \`;
                        deckItem.onclick = (e) => {
                            e.stopPropagation();
                            loadDeck(assunto, deck);
                        };
                        decksList.appendChild(deckItem);
                    });

                    specialtyDiv.appendChild(header);
                    specialtyDiv.appendChild(decksList);
                    nav.appendChild(specialtyDiv);
                });
            });
        }

        // Toggle expansão da especialidade
        function toggleSpecialty(specialtyId) {
            const header = document.querySelector(\`.specialty[data-specialty-id="\${specialtyId}"] .specialty-header\`);
            const decksList = document.getElementById(\`decks-\${specialtyId}\`);

            header.classList.toggle('expanded');
            decksList.classList.toggle('expanded');
        }

        // Carrega flashcards de um deck
        function loadDeck(specialty, deck) {
            currentDeckId = deck.id;

            // Atualiza UI - remove active de todos
            document.querySelectorAll('.deck-item').forEach(item => {
                item.classList.remove('active');
            });

            // Adiciona active no deck selecionado
            const activeDeck = document.querySelector(\`[data-deck-id="\${deck.id}"]\`);
            if (activeDeck) {
                activeDeck.classList.add('active');
            }

            // Renderiza conteúdo
            const mainContent = document.getElementById('main-content');
            mainContent.innerHTML = '';

            // Header
            const header = document.createElement('div');
            header.className = 'content-header';
            header.innerHTML = \`
                <h2>\${deck.nome}</h2>
                <div class="breadcrumb">
                    Medicina › \${specialty.nome} › \${deck.numCards} flashcard\${deck.numCards !== 1 ? 's' : ''}
                </div>
            \`;
            mainContent.appendChild(header);

            // Deck section
            const deckSection = document.createElement('div');
            deckSection.className = 'deck-section';

            const deckHeader = document.createElement('div');
            deckHeader.className = 'deck-header';
            deckHeader.innerHTML = \`
                <h3>\${deck.nome}</h3>
                <div class="deck-info">\${deck.numCards} flashcard\${deck.numCards !== 1 ? 's' : ''}</div>
            \`;

            const flashcardsContainer = document.createElement('div');
            flashcardsContainer.className = 'flashcards-container';

            deck.flashcards.forEach(card => {
                const cardDiv = document.createElement('div');
                cardDiv.className = 'flashcard';

                let cardHTML = \`
                    <div class="flashcard-number">Card #\${card.ordem}</div>

                    <div class="question">
                        <span class="question-label">❓ Pergunta</span>
                        <div>\${formatText(card.pergunta)}</div>
                \`;

                // Imagens da pergunta (agora usando paths relativos)
                if (card.imagensPathPergunta && card.imagensPathPergunta.length > 0) {
                    cardHTML += '<div class="images">';
                    card.imagensPathPergunta.forEach(imgPath => {
                        cardHTML += \`
                            <div class="image-container">
                                <img src="\${imgPath}" alt="Imagem da pergunta" loading="lazy">
                            </div>
                        \`;
                    });
                    cardHTML += '</div>';
                }

                cardHTML += \`
                    </div>

                    <div class="answer">
                        <span class="answer-label">✅ Resposta</span>
                        <div>\${formatText(card.resposta)}</div>
                \`;

                // Imagens da resposta (agora usando paths relativos)
                if (card.imagensPathResposta && card.imagensPathResposta.length > 0) {
                    cardHTML += '<div class="images">';
                    card.imagensPathResposta.forEach(imgPath => {
                        cardHTML += \`
                            <div class="image-container">
                                <img src="\${imgPath}" alt="Imagem da resposta" loading="lazy">
                            </div>
                        \`;
                    });
                    cardHTML += '</div>';
                }

                cardHTML += '</div>';
                cardDiv.innerHTML = cardHTML;
                flashcardsContainer.appendChild(cardDiv);
            });

            deckSection.appendChild(deckHeader);
            deckSection.appendChild(flashcardsContainer);
            mainContent.appendChild(deckSection);

            // Scroll to top
            mainContent.scrollTop = 0;

            // Salva estado
            saveState();
        }

        // Formata texto (converte quebras de linha)
        function formatText(text) {
            if (!text) return '';
            return text
                .replace(/\\n\\n/g, '</p><p>')
                .replace(/\\n/g, '<br>')
                .replace(/^(.+)$/s, '<p>$1</p>');
        }

        // Sistema de busca/filtro
        function setupSearch() {
            const searchInput = document.getElementById('search-input');
            searchInput.addEventListener('input', (e) => {
                const searchTerm = e.target.value.toLowerCase();
                filterNavigation(searchTerm);
            });
        }

        function filterNavigation(searchTerm) {
            const specialties = document.querySelectorAll('.specialty');

            specialties.forEach(specialty => {
                const header = specialty.querySelector('.specialty-header');
                const decksList = specialty.querySelector('.decks-list');
                const deckItems = specialty.querySelectorAll('.deck-item');

                if (!searchTerm) {
                    // Mostra tudo
                    specialty.style.display = 'block';
                    deckItems.forEach(item => {
                        item.style.display = 'block';
                    });
                    return;
                }

                // Verifica se o nome da especialidade contém o termo
                const specialtyName = header.textContent.toLowerCase();
                const specialtyMatches = specialtyName.includes(searchTerm);

                // Filtra decks
                let hasVisibleDeck = false;
                deckItems.forEach(item => {
                    const deckName = item.querySelector('.deck-name').textContent.toLowerCase();
                    if (deckName.includes(searchTerm) || specialtyMatches) {
                        item.style.display = 'block';
                        hasVisibleDeck = true;
                    } else {
                        item.style.display = 'none';
                    }
                });

                // Mostra/esconde especialidade
                if (hasVisibleDeck || specialtyMatches) {
                    specialty.style.display = 'block';
                    if (searchTerm) {
                        // Auto-expande quando há busca
                        header.classList.add('expanded');
                        decksList.classList.add('expanded');
                    }
                } else {
                    specialty.style.display = 'none';
                }
            });
        }

        // Persistência de estado
        function saveState() {
            try {
                localStorage.setItem('flashcards-viewer-state', JSON.stringify({
                    deckId: currentDeckId
                }));
            } catch (e) {
                console.warn('Não foi possível salvar estado:', e);
            }
        }

        function loadState() {
            try {
                const state = localStorage.getItem('flashcards-viewer-state');
                if (state) {
                    const { deckId } = JSON.parse(state);
                    if (deckId) {
                        // Encontra o deck
                        for (const disciplina of flashcardsData.disciplinas) {
                            for (const assunto of disciplina.assuntos) {
                                const deck = assunto.decks.find(d => d.id === deckId);
                                if (deck) {
                                    // Expande a especialidade
                                    toggleSpecialty(assunto.id);
                                    // Carrega o deck
                                    setTimeout(() => loadDeck(assunto, deck), 100);
                                    return;
                                }
                            }
                        }
                    }
                }
            } catch (e) {
                console.warn('Não foi possível carregar estado:', e);
            }
        }
    </script>
</body>
</html>`);

        // Fecha o stream
        return new Promise((resolve, reject) => {
            stream.on('finish', resolve);
            stream.on('error', reject);
            stream.end();
        });
    }

    writeJSONChunked(stream, data) {
        // Escreve JSON manualmente em chunks
        stream.write('{');
        stream.write('"disciplinas":[');

        data.disciplinas.forEach((disciplina, dIdx) => {
            stream.write('{');
            stream.write(`"id":${JSON.stringify(disciplina.id)},`);
            stream.write(`"nome":${JSON.stringify(disciplina.nome)},`);
            stream.write('"assuntos":[');

            disciplina.assuntos.forEach((assunto, aIdx) => {
                stream.write('{');
                stream.write(`"id":${JSON.stringify(assunto.id)},`);
                stream.write(`"ordem":${JSON.stringify(assunto.ordem)},`);
                stream.write(`"nome":${JSON.stringify(assunto.nome)},`);
                stream.write(`"numDecks":${assunto.numDecks},`);
                stream.write('"decks":[');

                assunto.decks.forEach((deck, deckIdx) => {
                    stream.write('{');
                    stream.write(`"id":${JSON.stringify(deck.id)},`);
                    stream.write(`"ordem":${deck.ordem},`);
                    stream.write(`"nome":${JSON.stringify(deck.nome)},`);
                    stream.write(`"numCards":${deck.numCards},`);
                    stream.write('"flashcards":[');

                    deck.flashcards.forEach((card, cardIdx) => {
                        // Serializa cada card como JSON
                        stream.write(JSON.stringify(card));
                        if (cardIdx < deck.flashcards.length - 1) stream.write(',');
                    });

                    stream.write(']}');
                    if (deckIdx < assunto.decks.length - 1) stream.write(',');
                });

                stream.write(']}');
                if (aIdx < disciplina.assuntos.length - 1) stream.write(',');
            });

            stream.write(']}');
            if (dIdx < data.disciplinas.length - 1) stream.write(',');
        });

        stream.write(']}');
    }
}

// Execução
async function main() {
    const generator = new InteractiveViewerGenerator();
    try {
        await generator.generate();
    } catch (error) {
        console.error('\n❌ Erro ao gerar visualizador:', error);
        process.exit(1);
    }
}

main();
