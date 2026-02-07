/**
 * Cria especialidade de TESTE com deck de uso de crase
 */

const fs = require('fs').promises;
const fsSync = require('fs');
const path = require('path');

const SUMMARY_PATH = path.join(__dirname, 'flashcards_output/summary.json');
const MEDICINA_DIR = path.join(__dirname, 'flashcards_output/Medicina');
const TEST_SPECIALTY_DIR = path.join(MEDICINA_DIR, '99_TESTE');
const TEST_DECK_DIR = path.join(TEST_SPECIALTY_DIR, 'Uso de Crase');

// 20 flashcards sobre uso de crase
const flashcards = [
    {
        id: 'test_crase_001',
        ordem: 1,
        pergunta: 'Quando usar crase antes de palavras femininas?',
        resposta: 'Use crase quando houver:\n1. Preposição "a" (exigida pelo verbo/nome)\n2. Artigo "a" (antes de palavra feminina)\n\nExemplo: Vou à escola (Vou A + A escola)',
        perguntaHtml: 'Quando usar crase antes de palavras femininas?',
        respostaHtml: 'Use crase quando houver:\n1. Preposição "a" (exigida pelo verbo/nome)\n2. Artigo "a" (antes de palavra feminina)\n\nExemplo: Vou à escola (Vou A + A escola)',
        imagensLocaisPergunta: [],
        imagensLocaisResposta: []
    },
    {
        id: 'test_crase_002',
        ordem: 2,
        pergunta: 'Complete: Fui ___ praia ontem.',
        resposta: 'Fui À praia ontem.\n\nExplicação: "Ir" exige preposição "a" + artigo "a" antes de "praia" = à',
        perguntaHtml: 'Complete: Fui ___ praia ontem.',
        respostaHtml: 'Fui À praia ontem.\n\nExplicação: "Ir" exige preposição "a" + artigo "a" antes de "praia" = à',
        imagensLocaisPergunta: [],
        imagensLocaisResposta: []
    },
    {
        id: 'test_crase_003',
        ordem: 3,
        pergunta: 'Há crase antes de palavras masculinas?',
        resposta: 'NÃO!\n\nNunca use crase antes de palavras masculinas.\n\nExemplo ERRADO: Vou à banco ❌\nExemplo CERTO: Vou ao banco ✓',
        perguntaHtml: 'Há crase antes de palavras masculinas?',
        respostaHtml: 'NÃO!\n\nNunca use crase antes de palavras masculinas.\n\nExemplo ERRADO: Vou à banco ❌\nExemplo CERTO: Vou ao banco ✓',
        imagensLocaisPergunta: [],
        imagensLocaisResposta: []
    },
    {
        id: 'test_crase_004',
        ordem: 4,
        pergunta: 'Há crase antes de verbos?',
        resposta: 'NÃO!\n\nNunca use crase antes de verbos.\n\nExemplo ERRADO: Comecei à estudar ❌\nExemplo CERTO: Comecei a estudar ✓',
        perguntaHtml: 'Há crase antes de verbos?',
        respostaHtml: 'NÃO!\n\nNunca use crase antes de verbos.\n\nExemplo ERRADO: Comecei à estudar ❌\nExemplo CERTO: Comecei a estudar ✓',
        imagensLocaisPergunta: [],
        imagensLocaisResposta: []
    },
    {
        id: 'test_crase_005',
        ordem: 5,
        pergunta: 'Complete: Refiro-me ___ questão anterior.',
        resposta: 'Refiro-me À questão anterior.\n\nExplicação: "Referir-se" exige preposição "a" + artigo "a" antes de "questão" = à',
        perguntaHtml: 'Complete: Refiro-me ___ questão anterior.',
        respostaHtml: 'Refiro-me À questão anterior.\n\nExplicação: "Referir-se" exige preposição "a" + artigo "a" antes de "questão" = à',
        imagensLocaisPergunta: [],
        imagensLocaisResposta: []
    },
    {
        id: 'test_crase_006',
        ordem: 6,
        pergunta: 'Há crase em "Vou a Brasília"?',
        resposta: 'NÃO!\n\nNomes de lugares que NÃO aceitam artigo não têm crase.\n\nTeste: "Venho DE Brasília" (não usa artigo)\nPortanto: "Vou A Brasília" (sem crase)',
        perguntaHtml: 'Há crase em "Vou a Brasília"?',
        respostaHtml: 'NÃO!\n\nNomes de lugares que NÃO aceitam artigo não têm crase.\n\nTeste: "Venho DE Brasília" (não usa artigo)\nPortanto: "Vou A Brasília" (sem crase)',
        imagensLocaisPergunta: [],
        imagensLocaisResposta: []
    },
    {
        id: 'test_crase_007',
        ordem: 7,
        pergunta: 'Há crase em "Vou a São Paulo"?',
        resposta: 'Depende!\n\n"Vou a São Paulo" (cidade) - SEM crase\n"Vou à São Paulo" (estado) - COM crase\n\nTeste: Venho DE São Paulo (cidade) ou DA São Paulo (estado)',
        perguntaHtml: 'Há crase em "Vou a São Paulo"?',
        respostaHtml: 'Depende!\n\n"Vou a São Paulo" (cidade) - SEM crase\n"Vou à São Paulo" (estado) - COM crase\n\nTeste: Venho DE São Paulo (cidade) ou DA São Paulo (estado)',
        imagensLocaisPergunta: [],
        imagensLocaisResposta: []
    },
    {
        id: 'test_crase_008',
        ordem: 8,
        pergunta: 'Complete: Assisti ___ novela ontem.',
        resposta: 'Assisti À novela ontem.\n\nExplicação: "Assistir" (no sentido de ver) exige preposição "a" + artigo "a" = à',
        perguntaHtml: 'Complete: Assisti ___ novela ontem.',
        respostaHtml: 'Assisti À novela ontem.\n\nExplicação: "Assistir" (no sentido de ver) exige preposição "a" + artigo "a" = à',
        imagensLocaisPergunta: [],
        imagensLocaisResposta: []
    },
    {
        id: 'test_crase_009',
        ordem: 9,
        pergunta: 'Há crase antes de pronomes?',
        resposta: 'Geralmente NÃO!\n\nPronomes pessoais, demonstrativos e indefinidos não aceitam crase.\n\nExemplos:\n- Dei a ela (sem crase) ✓\n- Referi-me a esta (sem crase) ✓',
        perguntaHtml: 'Há crase antes de pronomes?',
        respostaHtml: 'Geralmente NÃO!\n\nPronomes pessoais, demonstrativos e indefinidos não aceitam crase.\n\nExemplos:\n- Dei a ela (sem crase) ✓\n- Referi-me a esta (sem crase) ✓',
        imagensLocaisPergunta: [],
        imagensLocaisResposta: []
    },
    {
        id: 'test_crase_010',
        ordem: 10,
        pergunta: 'Complete: Cheguei ___ casa cedo.',
        resposta: 'Cheguei A casa cedo (SEM crase).\n\nExplicação: "Casa" no sentido de lar próprio NÃO leva artigo, portanto não tem crase.',
        perguntaHtml: 'Complete: Cheguei ___ casa cedo.',
        respostaHtml: 'Cheguei A casa cedo (SEM crase).\n\nExplicação: "Casa" no sentido de lar próprio NÃO leva artigo, portanto não tem crase.',
        imagensLocaisPergunta: [],
        imagensLocaisResposta: []
    },
    {
        id: 'test_crase_011',
        ordem: 11,
        pergunta: 'Complete: Fui ___ casa de Maria.',
        resposta: 'Fui À casa de Maria (COM crase).\n\nExplicação: "Casa" especificada (de alguém) leva artigo, portanto tem crase.',
        perguntaHtml: 'Complete: Fui ___ casa de Maria.',
        respostaHtml: 'Fui À casa de Maria (COM crase).\n\nExplicação: "Casa" especificada (de alguém) leva artigo, portanto tem crase.',
        imagensLocaisPergunta: [],
        imagensLocaisResposta: []
    },
    {
        id: 'test_crase_012',
        ordem: 12,
        pergunta: 'Há crase em expressões de horas?',
        resposta: 'SIM!\n\nSempre use crase antes de horas específicas.\n\nExemplos:\n- Às 8h da manhã ✓\n- À 1h da tarde ✓\n- Das 9h às 18h ✓',
        perguntaHtml: 'Há crase em expressões de horas?',
        respostaHtml: 'SIM!\n\nSempre use crase antes de horas específicas.\n\nExemplos:\n- Às 8h da manhã ✓\n- À 1h da tarde ✓\n- Das 9h às 18h ✓',
        imagensLocaisPergunta: [],
        imagensLocaisResposta: []
    },
    {
        id: 'test_crase_013',
        ordem: 13,
        pergunta: 'Complete: Estudo de segunda ___ sexta.',
        resposta: 'Estudo de segunda A sexta (SEM crase).\n\nExplicação: Dias da semana femininos sem artigo não levam crase.',
        perguntaHtml: 'Complete: Estudo de segunda ___ sexta.',
        respostaHtml: 'Estudo de segunda A sexta (SEM crase).\n\nExplicação: Dias da semana femininos sem artigo não levam crase.',
        imagensLocaisPergunta: [],
        imagensLocaisResposta: []
    },
    {
        id: 'test_crase_014',
        ordem: 14,
        pergunta: 'Há crase em "à qual" e "às quais"?',
        resposta: 'SIM!\n\nPronomes relativos "a qual" e "as quais" formam crase quando precedidos de preposição "a".\n\nExemplo: A escola à qual me refiro é ótima. ✓',
        perguntaHtml: 'Há crase em "à qual" e "às quais"?',
        respostaHtml: 'SIM!\n\nPronomes relativos "a qual" e "as quais" formam crase quando precedidos de preposição "a".\n\nExemplo: A escola à qual me refiro é ótima. ✓',
        imagensLocaisPergunta: [],
        imagensLocaisResposta: []
    },
    {
        id: 'test_crase_015',
        ordem: 15,
        pergunta: 'Complete: Trabalho ___ distância.',
        resposta: 'Trabalho A distância (geralmente SEM crase).\n\nMas: "Trabalho À distância de 2km" (COM crase quando especificado).',
        perguntaHtml: 'Complete: Trabalho ___ distância.',
        respostaHtml: 'Trabalho A distância (geralmente SEM crase).\n\nMas: "Trabalho À distância de 2km" (COM crase quando especificado).',
        imagensLocaisPergunta: [],
        imagensLocaisResposta: []
    },
    {
        id: 'test_crase_016',
        ordem: 16,
        pergunta: 'Há crase em locuções femininas?',
        resposta: 'SIM!\n\nLocuções adverbiais, prepositivas e conjuntivas femininas levam crase.\n\nExemplos:\n- À noite ✓\n- À tarde ✓\n- À medida que ✓\n- À vista ✓',
        perguntaHtml: 'Há crase em locuções femininas?',
        respostaHtml: 'SIM!\n\nLocuções adverbiais, prepositivas e conjuntivas femininas levam crase.\n\nExemplos:\n- À noite ✓\n- À tarde ✓\n- À medida que ✓\n- À vista ✓',
        imagensLocaisPergunta: [],
        imagensLocaisResposta: []
    },
    {
        id: 'test_crase_017',
        ordem: 17,
        pergunta: 'Complete: Chegou ___ pé no trabalho.',
        resposta: 'Chegou A pé no trabalho (SEM crase).\n\nExplicação: Expressão "a pé" é invariável e não leva crase.',
        perguntaHtml: 'Complete: Chegou ___ pé no trabalho.',
        respostaHtml: 'Chegou A pé no trabalho (SEM crase).\n\nExplicação: Expressão "a pé" é invariável e não leva crase.',
        imagensLocaisPergunta: [],
        imagensLocaisResposta: []
    },
    {
        id: 'test_crase_018',
        ordem: 18,
        pergunta: 'Há crase antes de "terra" (chão firme)?',
        resposta: 'Depende do contexto!\n\n"Voltou a terra" (oposto de mar/bordo) - SEM crase\n"Foi à terra natal" (lugar específico) - COM crase',
        perguntaHtml: 'Há crase antes de "terra" (chão firme)?',
        respostaHtml: 'Depende do contexto!\n\n"Voltou a terra" (oposto de mar/bordo) - SEM crase\n"Foi à terra natal" (lugar específico) - COM crase',
        imagensLocaisPergunta: [],
        imagensLocaisResposta: []
    },
    {
        id: 'test_crase_019',
        ordem: 19,
        pergunta: 'Complete: Escrevi ___ lápis.',
        resposta: 'Escrevi A lápis (SEM crase).\n\nExplicação: Palavra masculina (lápis) não leva crase.',
        perguntaHtml: 'Complete: Escrevi ___ lápis.',
        respostaHtml: 'Escrevi A lápis (SEM crase).\n\nExplicação: Palavra masculina (lápis) não leva crase.',
        imagensLocaisPergunta: [],
        imagensLocaisResposta: []
    },
    {
        id: 'test_crase_020',
        ordem: 20,
        pergunta: 'Como testar se deve usar crase?',
        resposta: 'MACETE:\n\n1. Substitua a palavra feminina por masculina\n2. Se virar "AO", use crase (À)\n3. Se virar "A", não use crase\n\nExemplo:\n"Fui à escola" → "Fui AO colégio" = USA crase! ✓',
        perguntaHtml: 'Como testar se deve usar crase?',
        respostaHtml: 'MACETE:\n\n1. Substitua a palavra feminina por masculina\n2. Se virar "AO", use crase (À)\n3. Se virar "A", não use crase\n\nExemplo:\n"Fui à escola" → "Fui AO colégio" = USA crase! ✓',
        imagensLocaisPergunta: [],
        imagensLocaisResposta: []
    }
];

async function createTestSpecialty() {
    console.log('========================================');
    console.log('🧪 CRIANDO ESPECIALIDADE DE TESTE');
    console.log('========================================\n');

    try {
        // 1. Lê summary.json
        console.log('📖 Lendo summary.json...');
        const summaryData = await fs.readFile(SUMMARY_PATH, 'utf-8');
        const summary = JSON.parse(summaryData);

        // 2. Verifica se já existe especialidade TESTE
        const medicina = summary.disciplinas[0];
        const testeExists = medicina.assuntos.find(a => a.nome === 'TESTE');

        if (testeExists) {
            console.log('⚠️  Especialidade TESTE já existe! Removendo...');
            medicina.assuntos = medicina.assuntos.filter(a => a.nome !== 'TESTE');
        }

        // 3. Cria nova especialidade TESTE
        const novaEspecialidade = {
            id: 'test_specialty_001',
            ordem: '99',
            nome: 'TESTE',
            numDecks: 1,
            decks: [
                {
                    id: 'test_deck_crase_001',
                    ordem: 1,
                    nome: 'Uso de Crase',
                    numCards: 20,
                    flashcards: flashcards
                }
            ]
        };

        // 4. Adiciona ao summary
        medicina.assuntos.push(novaEspecialidade);
        console.log('✓ Especialidade TESTE adicionada ao summary.json');

        // 5. Cria estrutura de pastas
        console.log('\n📁 Criando estrutura de pastas...');

        if (!fsSync.existsSync(TEST_SPECIALTY_DIR)) {
            fsSync.mkdirSync(TEST_SPECIALTY_DIR, { recursive: true });
            console.log(`✓ Pasta criada: ${TEST_SPECIALTY_DIR}`);
        }

        if (!fsSync.existsSync(TEST_DECK_DIR)) {
            fsSync.mkdirSync(TEST_DECK_DIR, { recursive: true });
            console.log(`✓ Pasta criada: ${TEST_DECK_DIR}`);
        }

        // 6. Cria flashcards.json
        const flashcardsPath = path.join(TEST_DECK_DIR, 'flashcards.json');
        await fs.writeFile(flashcardsPath, JSON.stringify(flashcards, null, 2), 'utf-8');
        console.log(`✓ Arquivo criado: flashcards.json`);

        // 7. Salva summary.json
        await fs.writeFile(SUMMARY_PATH, JSON.stringify(summary, null, 2), 'utf-8');
        console.log('✓ summary.json atualizado');

        console.log('\n========================================');
        console.log('📊 RESUMO');
        console.log('========================================');
        console.log(`Especialidade: TESTE`);
        console.log(`Deck: Uso de Crase`);
        console.log(`Flashcards: 20`);
        console.log(`Pasta: ${TEST_SPECIALTY_DIR}`);
        console.log('========================================\n');

        console.log('✅ Especialidade de TESTE criada com sucesso!');
        console.log('✅ Acesse o sistema e recarregue a página para ver a nova especialidade.\n');

    } catch (error) {
        console.error('❌ Erro ao criar especialidade de teste:', error);
        process.exit(1);
    }
}

// Executa
createTestSpecialty();
