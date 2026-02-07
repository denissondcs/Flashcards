/**
 * Gera PDFs separados por especialidade com todos os flashcards SEM imagens
 * Otimizado para NotebookLM com estrutura hierárquica clara
 */

const fs = require('fs').promises;
const fsSync = require('fs');
const path = require('path');
const puppeteer = require('puppeteer');

class PDFGeneratorBySpecialty {
    constructor(outputDir = "flashcards_output") {
        this.outputDir = outputDir;
        this.summaryPath = path.join(outputDir, 'summary.json');
        this.pdfsDir = path.join(outputDir, 'pdfs');
    }

    async generate() {
        console.log('='.repeat(70));
        console.log('Gerando PDFs por Especialidade (SEM IMAGENS)');
        console.log('Otimizado para NotebookLM');
        console.log('='.repeat(70));

        // Cria diretório para PDFs se não existir
        if (!fsSync.existsSync(this.pdfsDir)) {
            fsSync.mkdirSync(this.pdfsDir, { recursive: true });
        }

        // Lê summary.json
        console.log('\n1. Carregando summary.json...');
        const summaryData = await fs.readFile(this.summaryPath, 'utf-8');
        const summary = JSON.parse(summaryData);

        // Inicia browser uma vez só
        console.log('\n2. Iniciando browser...');
        const browser = await puppeteer.launch({
            headless: true,
            args: ['--no-sandbox', '--disable-setuid-sandbox'],
            protocolTimeout: 300000 // 5 minutos
        });

        const generatedFiles = [];

        // Gera PDF para cada especialidade
        console.log('\n3. Gerando PDFs por especialidade...\n');

        for (const disciplina of summary.disciplinas) {
            for (const assunto of disciplina.assuntos) {
                const specialtyName = assunto.nome;
                console.log(`   📄 Processando: ${specialtyName}...`);

                // Gera HTML para esta especialidade
                const html = this.generateHTMLForSpecialty(disciplina, assunto);

                // Salva HTML temporário
                const tempHtmlPath = path.join(this.pdfsDir, `_temp_${specialtyName}.html`);
                await fs.writeFile(tempHtmlPath, html, 'utf-8');

                // Converte para PDF
                const safeName = specialtyName.replace(/[^a-zA-Z0-9]/g, '_');
                const outputPath = path.join(this.pdfsDir, `${safeName}.pdf`);

                await this.convertToPDF(browser, tempHtmlPath, outputPath);

                // Remove HTML temporário
                fsSync.unlinkSync(tempHtmlPath);

                const stats = fsSync.statSync(outputPath);
                const sizeMB = (stats.size / (1024 * 1024)).toFixed(2);

                console.log(`      ✓ Gerado: ${path.basename(outputPath)} (${sizeMB} MB)`);
                generatedFiles.push({
                    specialty: specialtyName,
                    file: path.basename(outputPath),
                    size: sizeMB,
                    decks: assunto.numDecks,
                    cards: assunto.decks.reduce((sum, d) => sum + d.numCards, 0)
                });
            }
        }

        await browser.close();

        // Resumo
        console.log('\n' + '='.repeat(70));
        console.log(`✓ ${generatedFiles.length} PDFs gerados com sucesso!`);
        console.log(`  Pasta: ${this.pdfsDir}`);
        console.log('='.repeat(70));
        console.log('\nArquivos gerados:\n');

        generatedFiles.forEach(file => {
            console.log(`  • ${file.specialty}`);
            console.log(`    ${file.file} - ${file.size} MB - ${file.decks} decks - ${file.cards} cards\n`);
        });

        console.log('='.repeat(70));
        console.log('Estes PDFs estão otimizados para upload no NotebookLM');
        console.log('Cada arquivo representa uma especialidade médica.');
        console.log('='.repeat(70));

        return generatedFiles;
    }

    generateHTMLForSpecialty(disciplina, assunto) {
        const totalCards = assunto.decks.reduce((sum, d) => sum + d.numCards, 0);

        let html = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${disciplina.nome} - ${assunto.nome}</title>
    <style>
        @page {
            margin: 2cm;
            size: A4;
        }

        body {
            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
            line-height: 1.6;
            color: #2c3e50;
            font-size: 11pt;
        }

        h1 {
            color: #2c3e50;
            font-size: 24pt;
            border-bottom: 3px solid #3498db;
            padding-bottom: 10px;
            margin-top: 0;
            page-break-after: avoid;
        }

        h2 {
            color: #2980b9;
            font-size: 18pt;
            background-color: #ecf0f1;
            padding: 12px 15px;
            margin-top: 30px;
            margin-bottom: 20px;
            border-left: 5px solid #3498db;
            page-break-after: avoid;
        }

        h3 {
            color: #34495e;
            font-size: 14pt;
            background-color: #f8f9fa;
            padding: 10px 12px;
            margin-top: 25px;
            margin-bottom: 15px;
            border-left: 4px solid #95a5a6;
            page-break-after: avoid;
        }

        .header-info {
            background-color: #e8f4f8;
            padding: 15px;
            border-radius: 5px;
            margin-bottom: 30px;
            border-left: 5px solid #3498db;
        }

        .header-info h1 {
            border-bottom: none;
            margin-bottom: 5px;
        }

        .header-info .stats {
            color: #7f8c8d;
            font-size: 10pt;
            margin-top: 5px;
        }

        .flashcard {
            background-color: #fff;
            border: 1px solid #ddd;
            border-radius: 6px;
            padding: 15px;
            margin-bottom: 15px;
            page-break-inside: avoid;
        }

        .flashcard-header {
            color: #7f8c8d;
            font-size: 9pt;
            font-weight: bold;
            margin-bottom: 10px;
            text-transform: uppercase;
        }

        .question {
            background-color: #e3f2fd;
            padding: 12px;
            margin-bottom: 12px;
            border-left: 3px solid #2196f3;
            border-radius: 3px;
        }

        .question-label {
            font-weight: bold;
            color: #1976d2;
            font-size: 9pt;
            display: block;
            margin-bottom: 6px;
            text-transform: uppercase;
        }

        .question-content {
            color: #2c3e50;
        }

        .answer {
            background-color: #e8f5e9;
            padding: 12px;
            border-left: 3px solid #4caf50;
            border-radius: 3px;
        }

        .answer-label {
            font-weight: bold;
            color: #388e3c;
            font-size: 9pt;
            display: block;
            margin-bottom: 6px;
            text-transform: uppercase;
        }

        .answer-content {
            color: #2c3e50;
        }

        .deck-info {
            color: #7f8c8d;
            font-size: 9pt;
            margin-bottom: 15px;
        }

        .toc {
            background-color: #f8f9fa;
            padding: 20px;
            border-radius: 8px;
            margin-bottom: 30px;
            page-break-after: always;
        }

        .toc h2 {
            margin-top: 0;
            background-color: transparent;
            border-left: none;
            padding: 0;
        }

        .toc-deck {
            padding: 5px 0;
            color: #555;
            font-size: 10pt;
        }

        p {
            margin: 8px 0;
        }
    </style>
</head>
<body>
    <div class="header-info">
        <h1>${disciplina.nome} - ${assunto.nome}</h1>
        <div class="stats">
            ${assunto.numDecks} deck(s) • ${totalCards} flashcard(s)
            <br>Gerado em: ${new Date().toLocaleDateString('pt-BR')} às ${new Date().toLocaleTimeString('pt-BR')}
        </div>
    </div>

    <div class="toc">
        <h2>📑 Índice de Decks</h2>
`;

        // Gera índice dos decks
        for (const deck of assunto.decks) {
            const deckId = deck.nome.replace(/[^a-zA-Z0-9]/g, '_');
            html += `        <div class="toc-deck">• <a href="#${deckId}">${deck.nome}</a> (${deck.numCards} cards)</div>\n`;
        }

        html += `    </div>\n`;

        // Gera conteúdo dos decks
        for (const deck of assunto.decks) {
            const deckId = deck.nome.replace(/[^a-zA-Z0-9]/g, '_');
            html += `\n    <h2 id="${deckId}">${deck.nome}</h2>\n`;
            html += `    <div class="deck-info">${deck.numCards} flashcard(s)</div>\n`;

            // Flashcards
            for (const card of deck.flashcards) {
                html += `
    <div class="flashcard">
        <div class="flashcard-header">${disciplina.nome} › ${assunto.nome} › ${deck.nome} › Card #${card.ordem}</div>

        <div class="question">
            <span class="question-label">❓ Pergunta</span>
            <div class="question-content">${this.formatText(card.pergunta)}</div>
        </div>

        <div class="answer">
            <span class="answer-label">✅ Resposta</span>
            <div class="answer-content">${this.formatText(card.resposta)}</div>
        </div>
    </div>
`;
            }
        }

        html += `
</body>
</html>`;

        return html;
    }

    formatText(text) {
        if (!text) return '';

        // Escapa HTML
        let formatted = text
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;');

        // Converte quebras de linha
        formatted = formatted
            .replace(/\n\n/g, '</p><p>')
            .replace(/\n/g, '<br>');

        return `<p>${formatted}</p>`;
    }

    async convertToPDF(browser, htmlPath, outputPath) {
        const page = await browser.newPage();

        // Timeout generoso
        page.setDefaultNavigationTimeout(60000);
        page.setDefaultTimeout(60000);

        // Carrega HTML
        const absolutePath = path.resolve(htmlPath);
        const fileUrl = `file:///${absolutePath.replace(/\\/g, '/')}`;

        await page.goto(fileUrl, {
            waitUntil: 'domcontentloaded'
        });

        // Gera PDF
        await page.pdf({
            path: outputPath,
            format: 'A4',
            margin: {
                top: '2cm',
                right: '2cm',
                bottom: '2cm',
                left: '2cm'
            },
            printBackground: true,
            preferCSSPageSize: true
        });

        await page.close();
    }
}

// Execução
async function main() {
    const generator = new PDFGeneratorBySpecialty();
    try {
        await generator.generate();
    } catch (error) {
        console.error('\n❌ Erro ao gerar PDFs:', error);
        process.exit(1);
    }
}

main();
