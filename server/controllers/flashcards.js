/**
 * Controller de Flashcards
 * Lógica de negócio para CRUD e sincronização
 */

const fs = require('fs').promises;
const fsSync = require('fs');
const path = require('path');
const { syncFlashcardToFile, syncAllFlashcards } = require('../utils/sync');
const logger = require('../utils/logger');

const SUMMARY_PATH = path.join(__dirname, '../../flashcards_output/summary.json');
const BACKUP_DIR = path.join(__dirname, '../../flashcards_output/backups');

const UPDATE_STATUSES = {
    FLASHCARDS: ['ATUALIZADO', 'DESATUALIZADO', 'EM_ATUALIZACAO'],
    PDF: ['ATUALIZADO', 'DESATUALIZADO', 'EM_ATUALIZACAO'],
    APP: ['ATUALIZADO', 'DESATUALIZADO'],
    PLATFORM: ['ATUALIZADO', 'DESATUALIZADO']
};

const DEFAULT_UPDATES = {
    flashcardsStatus: 'DESATUALIZADO',
    pdfStatus: 'DESATUALIZADO',
    appStatus: 'DESATUALIZADO',
    platformStatus: 'DESATUALIZADO',
    directives: []
};

function normalizeImageList(value) {
    if (value === null || value === undefined) return [];

    if (Array.isArray(value)) {
        return value
            .map(item => (typeof item === 'string' ? item.trim() : ''))
            .filter(item => item.length > 0);
    }

    if (typeof value === 'string') {
        const trimmed = value.trim();
        if (!trimmed) return [];

        // Aceita payload legado salvo como string JSON (ex.: '["a.png","b.jpg"]')
        if ((trimmed.startsWith('[') && trimmed.endsWith(']')) || (trimmed.startsWith('{') && trimmed.endsWith('}'))) {
            try {
                return normalizeImageList(JSON.parse(trimmed));
            } catch (error) {
                return [trimmed];
            }
        }

        return [trimmed];
    }

    if (typeof value === 'object') {
        // Aceita objetos array-like (ex.: { "0": "a.png", "1": "b.jpg" })
        const numericKeys = Object.keys(value).filter(key => /^\d+$/.test(key));
        if (numericKeys.length > 0) {
            return numericKeys
                .sort((a, b) => Number(a) - Number(b))
                .map(key => value[key])
                .flatMap(item => normalizeImageList(item));
        }

        if (typeof value[Symbol.iterator] === 'function') {
            return Array.from(value).flatMap(item => normalizeImageList(item));
        }
    }

    return [];
}

function normalizeCardImageFields(card) {
    if (!card || typeof card !== 'object') return card;
    card.imagensLocaisPergunta = normalizeImageList(card.imagensLocaisPergunta);
    card.imagensLocaisResposta = normalizeImageList(card.imagensLocaisResposta);
    card.imagensPathPergunta = normalizeImageList(card.imagensPathPergunta);
    card.imagensPathResposta = normalizeImageList(card.imagensPathResposta);
    return card;
}

function normalizeDeckImageFields(deck) {
    if (!deck || !Array.isArray(deck.flashcards)) return deck;
    deck.flashcards.forEach(card => normalizeCardImageFields(card));
    return deck;
}

function normalizeSummaryImageFields(summary) {
    if (!summary || !Array.isArray(summary.disciplinas)) return summary;
    summary.disciplinas.forEach(disciplina => {
        if (!Array.isArray(disciplina.assuntos)) return;
        disciplina.assuntos.forEach(assunto => {
            if (!Array.isArray(assunto.decks)) return;
            assunto.decks.forEach(deck => normalizeDeckImageFields(deck));
        });
    });
    return summary;
}

// Helper: Carrega summary.json
async function loadSummary() {
    const data = await fs.readFile(SUMMARY_PATH, 'utf-8');
    const withoutBom = data.replace(/^\uFEFF/, '');
    const parsed = JSON.parse(withoutBom);
    return normalizeSummaryImageFields(parsed);
}

// Helper: Salva summary.json
async function saveSummary(summary) {
    const tempPath = `${SUMMARY_PATH}.tmp`;
    const payload = JSON.stringify(summary, null, 2);

    await fs.writeFile(tempPath, payload, 'utf-8');

    try {
        await fs.rename(tempPath, SUMMARY_PATH);
    } catch (error) {
        // Fallback para ambientes onde rename sobre arquivo existente pode falhar.
        if (error.code === 'EEXIST' || error.code === 'EPERM') {
            await fs.unlink(SUMMARY_PATH).catch(() => {});
            await fs.rename(tempPath, SUMMARY_PATH);
        } else {
            throw error;
        }
    } finally {
        // Limpa arquivo temporario residual em caso de falha intermediaria.
        await fs.unlink(tempPath).catch(() => {});
    }
}

function normalizeDirectives(directives) {
    if (!Array.isArray(directives)) return [];
    const seen = new Set();
    return directives
        .map(item => (typeof item === 'string' ? item.trim() : ''))
        .filter(item => item.length > 0)
        .filter(item => {
            const key = item.toLowerCase();
            if (seen.has(key)) return false;
            seen.add(key);
            return true;
        });
}

function normalizeDeckUpdates(deck) {
    const updates = deck.updates || {};
    return {
        flashcardsStatus: UPDATE_STATUSES.FLASHCARDS.includes(updates.flashcardsStatus)
            ? updates.flashcardsStatus
            : DEFAULT_UPDATES.flashcardsStatus,
        pdfStatus: UPDATE_STATUSES.PDF.includes(updates.pdfStatus)
            ? updates.pdfStatus
            : DEFAULT_UPDATES.pdfStatus,
        appStatus: UPDATE_STATUSES.APP.includes(updates.appStatus)
            ? updates.appStatus
            : DEFAULT_UPDATES.appStatus,
        platformStatus: UPDATE_STATUSES.PLATFORM.includes(updates.platformStatus)
            ? updates.platformStatus
            : DEFAULT_UPDATES.platformStatus,
        directives: normalizeDirectives(updates.directives)
    };
}

// Helper: Encontra card por ID
function findCardById(summary, cardId) {
    for (const disciplina of summary.disciplinas) {
        for (const assunto of disciplina.assuntos) {
            for (const deck of assunto.decks) {
                const card = deck.flashcards.find(c => c.id === cardId);
                if (card) {
                    return {
                        card,
                        deck,
                        assunto,
                        disciplina
                    };
                }
            }
        }
    }
    return null;
}

// Helper: Mapeia caminhos das imagens para URLs
function mapImagePaths(assunto, deck, flashcards) {
    // Encontra o diretório da especialidade
    const MEDICINA_DIR = path.join(__dirname, '../../flashcards_output/Medicina');
    const dirs = fsSync.readdirSync(MEDICINA_DIR);
    const especialidadeDir = dirs.find(dir =>
        dir.includes(assunto.nome) &&
        fsSync.statSync(path.join(MEDICINA_DIR, dir)).isDirectory()
    );

    if (!especialidadeDir) {
        return flashcards; // Retorna sem modificar se não encontrar o diretório
    }

    return flashcards.map(card => {
        const cardCopy = normalizeCardImageFields({ ...card });

        // Mapeia imagens da pergunta
        const imagensPergunta = normalizeImageList(cardCopy.imagensLocaisPergunta);
        if (imagensPergunta.length > 0) {
            cardCopy.imagensPathPergunta = imagensPergunta.map(imgLocal => {
                const pathComponents = ['images', 'Medicina', especialidadeDir, deck.nome, imgLocal];
                return pathComponents.map(encodeURIComponent).join('/');
            });
        }

        // Mapeia imagens da resposta
        const imagensResposta = normalizeImageList(cardCopy.imagensLocaisResposta);
        if (imagensResposta.length > 0) {
            cardCopy.imagensPathResposta = imagensResposta.map(imgLocal => {
                const pathComponents = ['images', 'Medicina', especialidadeDir, deck.nome, imgLocal];
                return pathComponents.map(encodeURIComponent).join('/');
            });
        }

        return cardCopy;
    });
}

// ============ ESPECIALIDADES ============

// GET /api/specialties
exports.getSpecialties = async (req, res) => {
    try {
        const summary = await loadSummary();

        const specialties = summary.disciplinas.flatMap(disciplina =>
            disciplina.assuntos.map(assunto => ({
                id: assunto.id,
                nome: assunto.nome,
                numDecks: assunto.numDecks,
                numCards: assunto.decks.reduce((sum, d) => sum + d.numCards, 0)
            }))
        );

        res.json({
            success: true,
            data: specialties
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
};

// GET /api/specialties/:id
exports.getSpecialty = async (req, res) => {
    try {
        const { id } = req.params;
        const summary = await loadSummary();

        for (const disciplina of summary.disciplinas) {
            const assunto = disciplina.assuntos.find(a => a.id === id);
            if (assunto) {
                return res.json({
                    success: true,
                    data: {
                        ...assunto,
                        disciplina: disciplina.nome
                    }
                });
            }
        }

        res.status(404).json({
            success: false,
            error: 'Especialidade não encontrada'
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
};

// DELETE /api/specialties/:id
exports.deleteSpecialty = async (req, res) => {
    try {
        const { id } = req.params;
        const summary = await loadSummary();

        let specialtyFound = false;
        let deletedSpecialty = null;
        let totalDecksDeleted = 0;
        let totalCardsDeleted = 0;

        // Procura e remove a especialidade
        for (const disciplina of summary.disciplinas) {
            const assuntoIndex = disciplina.assuntos.findIndex(a => a.id === id);
            if (assuntoIndex !== -1) {
                deletedSpecialty = disciplina.assuntos[assuntoIndex];

                // Conta decks e cards que serão deletados
                totalDecksDeleted = deletedSpecialty.numDecks;
                deletedSpecialty.decks.forEach(deck => {
                    totalCardsDeleted += deck.numCards;
                });

                // Remove a especialidade
                disciplina.assuntos.splice(assuntoIndex, 1);

                specialtyFound = true;
                break;
            }
        }

        if (!specialtyFound) {
            return res.status(404).json({
                success: false,
                error: 'Especialidade não encontrada'
            });
        }

        // Deleta pasta física da especialidade
        try {
            const MEDICINA_DIR = path.join(__dirname, '../../flashcards_output/Medicina');
            const dirs = fsSync.readdirSync(MEDICINA_DIR);
            const especialidadeDir = dirs.find(dir =>
                dir.includes(deletedSpecialty.nome) &&
                fsSync.statSync(path.join(MEDICINA_DIR, dir)).isDirectory()
            );

            if (especialidadeDir) {
                const specialtyPath = path.join(MEDICINA_DIR, especialidadeDir);

                if (fsSync.existsSync(specialtyPath)) {
                    // Deleta pasta inteira e todo seu conteúdo (todos os decks, flashcards.json e imagens)
                    await fs.rm(specialtyPath, { recursive: true, force: true });
                    console.log(`✓ Pasta física deletada: ${especialidadeDir}`);
                }
            }
        } catch (fsError) {
            console.error('⚠️  Erro ao deletar pasta física:', fsError.message);
            // Continua mesmo se não conseguir deletar a pasta física
        }

        // Salva summary.json
        await saveSummary(summary);

        // Log da ação
        await logger.log('specialty_deleted', {
            specialtyId: id,
            specialtyName: deletedSpecialty.nome,
            decksDeleted: totalDecksDeleted,
            cardsDeleted: totalCardsDeleted
        });

        console.log(`✓ Especialidade deletada: ${deletedSpecialty.nome} (${totalDecksDeleted} decks, ${totalCardsDeleted} cards)`);

        res.json({
            success: true,
            message: 'Especialidade deletada com sucesso',
            data: {
                deletedSpecialty: deletedSpecialty.nome,
                decksDeleted: totalDecksDeleted,
                cardsDeleted: totalCardsDeleted
            }
        });
    } catch (error) {
        console.error('Erro ao deletar especialidade:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
};

// ============ DECKS ============

// GET /api/decks/:id
exports.getDeck = async (req, res) => {
    try {
        const { id } = req.params;
        const summary = await loadSummary();

        for (const disciplina of summary.disciplinas) {
            for (const assunto of disciplina.assuntos) {
                const deck = assunto.decks.find(d => d.id === id);
                if (deck) {
                    return res.json({
                        success: true,
                        data: {
                            ...deck,
                            specialty: assunto.nome,
                            disciplina: disciplina.nome
                        }
                    });
                }
            }
        }

        res.status(404).json({
            success: false,
            error: 'Deck não encontrado'
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
};

// GET /api/decks/:id/flashcards
exports.getDeckFlashcards = async (req, res) => {
    try {
        const { id } = req.params;
        const summary = await loadSummary();

        for (const disciplina of summary.disciplinas) {
            for (const assunto of disciplina.assuntos) {
                const deck = assunto.decks.find(d => d.id === id);
                if (deck) {
                    // Mapeia os caminhos das imagens
                    const flashcardsWithImages = mapImagePaths(assunto, deck, deck.flashcards);

                    return res.json({
                        success: true,
                        data: {
                            flashcards: flashcardsWithImages,
                            deckName: deck.nome,
                            specialtyName: assunto.nome,
                            disciplinaName: disciplina.nome,
                            lastModifiedCards: deck.lastModifiedCards || [],
                            lastModifiedTimestamp: deck.lastModifiedTimestamp || null,
                            // Novos campos de rastreamento
                            newCards: deck.newCards || [],
                            deletedCards: deck.deletedCards || [],
                            lastChangeTimestamp: deck.lastChangeTimestamp || null
                        }
                    });
                }
            }
        }

        res.status(404).json({
            success: false,
            error: 'Deck não encontrado'
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
};

// GET /api/updates
exports.getUpdatesOverview = async (req, res) => {
    try {
        const summary = await loadSummary();

        const disciplinas = summary.disciplinas.map(disciplina => ({
            id: disciplina.id,
            nome: disciplina.nome,
            assuntos: disciplina.assuntos.map(assunto => ({
                id: assunto.id,
                nome: assunto.nome,
                numDecks: assunto.numDecks,
                decks: assunto.decks.map(deck => ({
                    id: deck.id,
                    nome: deck.nome,
                    numCards: deck.numCards,
                    updates: normalizeDeckUpdates(deck)
                }))
            }))
        }));

        res.json({
            success: true,
            data: { disciplinas }
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
};

// PATCH /api/decks/:id/updates
exports.updateDeckUpdates = async (req, res) => {
    try {
        const { id } = req.params;
        const { flashcardsStatus, pdfStatus, appStatus, platformStatus, directives } = req.body || {};

        if (flashcardsStatus && !UPDATE_STATUSES.FLASHCARDS.includes(flashcardsStatus)) {
            return res.status(400).json({
                success: false,
                error: 'Status de flashcards inválido'
            });
        }

        if (pdfStatus && !UPDATE_STATUSES.PDF.includes(pdfStatus)) {
            return res.status(400).json({
                success: false,
                error: 'Status de PDF inválido'
            });
        }

        if (appStatus && !UPDATE_STATUSES.APP.includes(appStatus)) {
            return res.status(400).json({
                success: false,
                error: 'Status do app inválido'
            });
        }

        if (platformStatus && !UPDATE_STATUSES.PLATFORM.includes(platformStatus)) {
            return res.status(400).json({
                success: false,
                error: 'Status da plataforma inválido'
            });
        }

        const summary = await loadSummary();
        let deckData = null;
        let assuntoNome = null;

        for (const disciplina of summary.disciplinas) {
            for (const assunto of disciplina.assuntos) {
                const deck = assunto.decks.find(d => d.id === id);
                if (deck) {
                    deckData = deck;
                    assuntoNome = assunto.nome;
                    break;
                }
            }
            if (deckData) break;
        }

        if (!deckData) {
            return res.status(404).json({
                success: false,
                error: 'Deck não encontrado'
            });
        }

        const current = normalizeDeckUpdates(deckData);
        const updated = {
            ...current,
            ...(flashcardsStatus ? { flashcardsStatus } : {}),
            ...(pdfStatus ? { pdfStatus } : {}),
            ...(appStatus ? { appStatus } : {}),
            ...(platformStatus ? { platformStatus } : {}),
            ...(directives !== undefined ? { directives: normalizeDirectives(directives) } : {})
        };

        deckData.updates = updated;
        await saveSummary(summary);

        await logger.log('deck_updates_changed', {
            deckId: id,
            deckName: deckData.nome,
            specialty: assuntoNome,
            updates: updated
        });

        res.json({
            success: true,
            message: 'Atualizações do deck salvas com sucesso',
            data: updated
        });
    } catch (error) {
        console.error('Erro ao atualizar status do deck:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
};

// DELETE /api/decks/:id
exports.deleteDeck = async (req, res) => {
    try {
        const { id } = req.params;
        const summary = await loadSummary();

        let deckFound = false;
        let deletedDeck = null;
        let parentAssunto = null;

        // Procura e remove o deck
        for (const disciplina of summary.disciplinas) {
            for (const assunto of disciplina.assuntos) {
                const deckIndex = assunto.decks.findIndex(d => d.id === id);
                if (deckIndex !== -1) {
                    deletedDeck = assunto.decks[deckIndex];
                    parentAssunto = assunto;

                    // Remove o deck
                    assunto.decks.splice(deckIndex, 1);

                    // Atualiza contadores
                    assunto.numDecks = assunto.decks.length;

                    deckFound = true;
                    break;
                }
            }
            if (deckFound) break;
        }

        if (!deckFound) {
            return res.status(404).json({
                success: false,
                error: 'Deck não encontrado'
            });
        }

        // Deleta pasta física do deck
        try {
            const MEDICINA_DIR = path.join(__dirname, '../../flashcards_output/Medicina');
            const dirs = fsSync.readdirSync(MEDICINA_DIR);
            const especialidadeDir = dirs.find(dir =>
                dir.includes(parentAssunto.nome) &&
                fsSync.statSync(path.join(MEDICINA_DIR, dir)).isDirectory()
            );

            if (especialidadeDir) {
                const deckPath = path.join(MEDICINA_DIR, especialidadeDir, deletedDeck.nome);

                if (fsSync.existsSync(deckPath)) {
                    // Deleta pasta e todo seu conteúdo (flashcards.json e imagens)
                    await fs.rm(deckPath, { recursive: true, force: true });
                    console.log(`✓ Pasta física deletada: ${especialidadeDir}/${deletedDeck.nome}`);
                }
            }
        } catch (fsError) {
            console.error('⚠️  Erro ao deletar pasta física:', fsError.message);
            // Continua mesmo se não conseguir deletar a pasta física
        }

        // Salva summary.json
        await saveSummary(summary);

        // Log da ação
        await logger.log('deck_deleted', {
            deckId: id,
            deckName: deletedDeck.nome,
            specialty: parentAssunto.nome,
            cardsDeleted: deletedDeck.numCards
        });

        console.log(`✓ Deck deletado: ${deletedDeck.nome} (${deletedDeck.numCards} cards)`);

        res.json({
            success: true,
            message: 'Deck deletado com sucesso',
            data: {
                deletedDeck: deletedDeck.nome,
                cardsDeleted: deletedDeck.numCards
            }
        });
    } catch (error) {
        console.error('Erro ao deletar deck:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
};

// ============ FLASHCARDS (CRUD) ============

// GET /api/flashcards/:id
exports.getFlashcard = async (req, res) => {
    try {
        const { id } = req.params;
        const summary = await loadSummary();

        const result = findCardById(summary, id);

        if (!result) {
            return res.status(404).json({
                success: false,
                error: 'Flashcard não encontrado'
            });
        }

        normalizeCardImageFields(result.card);

        // Mapeia os caminhos das imagens para URLs
        const cardsWithPaths = mapImagePaths(result.assunto, result.deck, [result.card]);
        const cardWithPaths = cardsWithPaths[0];

        res.json({
            success: true,
            data: {
                ...cardWithPaths,
                deck: result.deck.nome,
                specialty: result.assunto.nome,
                disciplina: result.disciplina.nome
            }
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
};

// PUT /api/flashcards/:id
exports.updateFlashcard = async (req, res) => {
    try {
        const { id } = req.params;
        const { pergunta, resposta } = req.body;

        if (!pergunta || !resposta) {
            return res.status(400).json({
                success: false,
                error: 'Pergunta e resposta são obrigatórias'
            });
        }

        const summary = await loadSummary();
        const result = findCardById(summary, id);

        if (!result) {
            return res.status(404).json({
                success: false,
                error: 'Flashcard não encontrado'
            });
        }

        normalizeCardImageFields(result.card);

        // Validação: não permite editar cards deletados
        if (result.card.deleted) {
            return res.status(400).json({
                success: false,
                error: 'Este card foi deletado e não pode ser editado'
            });
        }

        // Atualiza o card (preservando imagens e outros campos)
        result.card.pergunta = pergunta;
        result.card.resposta = resposta;
        result.card.perguntaHtml = pergunta;
        result.card.respostaHtml = resposta;
        // IMPORTANTE: Não modificar campos de imagem - eles são preservados

        // Salva summary.json
        await saveSummary(summary);

        // Sincroniza arquivo individual do deck
        await syncFlashcardToFile(result.assunto.nome, result.deck.nome, result.deck.flashcards);

        // Log da ação
        await logger.log('card_edited', {
            cardId: id,
            specialty: result.assunto.nome,
            deck: result.deck.nome,
            cardNumber: result.card.ordem
        });

        console.log(`✓ Flashcard ${id} atualizado`);

        res.json({
            success: true,
            message: 'Flashcard atualizado com sucesso',
            data: result.card
        });
    } catch (error) {
        console.error('Erro ao atualizar flashcard:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
};

// POST /api/flashcards
exports.createFlashcard = async (req, res) => {
    try {
        const { deckId, pergunta, resposta, ordem: ordemDesejada } = req.body;

        if (!deckId || !pergunta || !resposta) {
            return res.status(400).json({
                success: false,
                error: 'DeckId, pergunta e resposta são obrigatórios'
            });
        }

        const summary = await loadSummary();

        // Encontra o deck
        let targetDeck = null;
        let targetAssunto = null;

        for (const disciplina of summary.disciplinas) {
            for (const assunto of disciplina.assuntos) {
                const deck = assunto.decks.find(d => d.id === deckId);
                if (deck) {
                    targetDeck = deck;
                    targetAssunto = assunto;
                    break;
                }
            }
            if (targetDeck) break;
        }

        if (!targetDeck) {
            return res.status(404).json({
                success: false,
                error: 'Deck não encontrado'
            });
        }

        // Determina ordem final do card
        const totalCards = targetDeck.flashcards.length;
        let ordemFinal;
        let insertAtPosition = false;

        if (ordemDesejada && ordemDesejada >= 1 && ordemDesejada <= totalCards) {
            // Ordem específica fornecida E está dentro do range (inserção intermediária)
            ordemFinal = ordemDesejada;
            insertAtPosition = true;
            console.log(`📍 Inserindo card na posição ${ordemFinal} (intermediária)`);
        } else {
            // Sem ordem OU ordem inválida: adiciona ao final (comportamento padrão)
            ordemFinal = totalCards + 1;
            console.log(`📍 Adicionando card ao final (posição ${ordemFinal})`);
        }

        // Cria novo card
        const newCard = {
            id: `new_${Date.now()}`,
            ordem: ordemFinal,
            pergunta,
            resposta,
            perguntaHtml: pergunta,
            respostaHtml: resposta,
            // Campos de rastreamento
            deleted: false,
            deletedAt: null,
            isNew: true,
            createdAt: new Date().toISOString(),
            imagensPergunta: [],
            imagensResposta: [],
            imagensLocaisPergunta: [],
            imagensLocaisResposta: []
        };

        // Adiciona ao deck na posição correta
        if (insertAtPosition) {
            // Inserção intermediária: renumera cards posteriores e insere
            targetDeck.flashcards.forEach(card => {
                if (card.ordem >= ordemFinal) {
                    card.ordem += 1;
                }
            });

            // Insere na posição desejada
            const insertIndex = ordemFinal - 1;
            targetDeck.flashcards.splice(insertIndex, 0, newCard);

            console.log(`✓ Card inserido na posição ${ordemFinal}, cards posteriores renumerados`);
        } else {
            // Adiciona ao final (comportamento padrão)
            targetDeck.flashcards.push(newCard);
        }

        // Adiciona ao array de novos
        if (!targetDeck.newCards) targetDeck.newCards = [];
        targetDeck.newCards.push(newCard.id);

        // Atualiza timestamp de mudanças
        targetDeck.lastChangeTimestamp = new Date().toISOString();

        targetDeck.numCards = targetDeck.flashcards.length;

        // Salva summary.json
        await saveSummary(summary);

        // Sincroniza arquivo individual
        await syncFlashcardToFile(targetAssunto.nome, targetDeck.nome, targetDeck.flashcards);

        // Log da ação
        await logger.log('card_created', {
            cardId: newCard.id,
            specialty: targetAssunto.nome,
            deck: targetDeck.nome,
            cardNumber: newCard.ordem
        });

        console.log(`✓ Novo flashcard criado no deck ${targetDeck.nome}`);

        res.json({
            success: true,
            message: 'Flashcard criado com sucesso',
            data: newCard
        });
    } catch (error) {
        console.error('Erro ao criar flashcard:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
};

// DELETE /api/flashcards/:id
exports.deleteFlashcard = async (req, res) => {
    try {
        const { id } = req.params;
        const summary = await loadSummary();

        const result = findCardById(summary, id);

        if (!result) {
            return res.status(404).json({
                success: false,
                error: 'Flashcard não encontrado'
            });
        }

        // Soft delete: marca como deletado (NÃO remove do array)
        const index = result.deck.flashcards.findIndex(c => c.id === id);
        result.card.deleted = true;
        result.card.deletedAt = new Date().toISOString();

        // Adiciona ao array de deletados
        if (!result.deck.deletedCards) result.deck.deletedCards = [];
        if (!result.deck.deletedCards.includes(id)) {
            result.deck.deletedCards.push(id);
        }

        // Atualiza timestamp de mudanças
        result.deck.lastChangeTimestamp = new Date().toISOString();

        // Atualiza contador (apenas não-deletados)
        result.deck.numCards = result.deck.flashcards.filter(c => !c.deleted).length;

        // NÃO renumera - mantém ordem original

        // Salva summary.json
        await saveSummary(summary);

        // Sincroniza arquivo individual
        await syncFlashcardToFile(result.assunto.nome, result.deck.nome, result.deck.flashcards);

        // Log da ação
        await logger.log('card_deleted', {
            cardId: id,
            specialty: result.assunto.nome,
            deck: result.deck.nome,
            cardNumber: index + 1
        });

        console.log(`✓ Flashcard ${id} deletado`);

        res.json({
            success: true,
            message: 'Flashcard deletado com sucesso'
        });
    } catch (error) {
        console.error('Erro ao deletar flashcard:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
};

// POST /api/flashcards/:id/upload-image
exports.uploadImage = async (req, res) => {
    try {
        const { id } = req.params;
        const { type } = req.body; // 'pergunta' ou 'resposta'
        const file = req.file;

        if (!file) {
            return res.status(400).json({
                success: false,
                error: 'Nenhuma imagem enviada'
            });
        }

        if (!type || (type !== 'pergunta' && type !== 'resposta')) {
            return res.status(400).json({
                success: false,
                error: 'Tipo inválido. Use "pergunta" ou "resposta"'
            });
        }

        const summary = await loadSummary();
        const result = findCardById(summary, id);

        if (!result) {
            return res.status(404).json({
                success: false,
                error: 'Flashcard não encontrado'
            });
        }

        normalizeCardImageFields(result.card);

        // Gera nome único para a imagem
        const ext = path.extname(file.originalname);
        const timestamp = Date.now();
        const random = Math.random().toString(36).substring(2, 9);
        const imageName = `${timestamp}_${random}${ext}`;

        // Encontra o diretório da especialidade
        const MEDICINA_DIR = path.join(__dirname, '../../flashcards_output/Medicina');
        const dirs = fsSync.readdirSync(MEDICINA_DIR);
        const especialidadeDir = dirs.find(dir =>
            dir.includes(result.assunto.nome) &&
            fsSync.statSync(path.join(MEDICINA_DIR, dir)).isDirectory()
        );

        if (!especialidadeDir) {
            return res.status(500).json({
                success: false,
                error: 'Diretório da especialidade não encontrado'
            });
        }

        const deckPath = path.join(MEDICINA_DIR, especialidadeDir, result.deck.nome);
        const imagePath = path.join(deckPath, imageName);

        // Salva a imagem
        await fs.writeFile(imagePath, file.buffer);

        // Atualiza o card
        if (type === 'pergunta') {
            result.card.imagensLocaisPergunta.push(imageName);
        } else {
            result.card.imagensLocaisResposta.push(imageName);
        }

        // Salva summary.json
        await saveSummary(summary);

        // Sincroniza arquivo individual
        await syncFlashcardToFile(result.assunto.nome, result.deck.nome, result.deck.flashcards);

        console.log(`✓ Imagem adicionada ao card ${id}: ${imageName}`);

        res.json({
            success: true,
            message: 'Imagem adicionada com sucesso',
            imageName
        });
    } catch (error) {
        console.error('Erro ao fazer upload de imagem:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
};

// DELETE /api/flashcards/:id/delete-image
exports.deleteImage = async (req, res) => {
    try {
        const { id } = req.params;
        const { type, imageIndex } = req.body;

        if (!type || (type !== 'pergunta' && type !== 'resposta')) {
            return res.status(400).json({
                success: false,
                error: 'Tipo inválido. Use "pergunta" ou "resposta"'
            });
        }

        if (imageIndex === undefined || imageIndex < 0) {
            return res.status(400).json({
                success: false,
                error: 'Índice de imagem inválido'
            });
        }

        const summary = await loadSummary();
        const result = findCardById(summary, id);

        if (!result) {
            return res.status(404).json({
                success: false,
                error: 'Flashcard não encontrado'
            });
        }

        normalizeCardImageFields(result.card);

        // Pega lista de imagens
        const imagesField = type === 'pergunta'
            ? 'imagensLocaisPergunta'
            : 'imagensLocaisResposta';

        const images = normalizeImageList(result.card[imagesField]);
        result.card[imagesField] = images;

        if (imageIndex >= images.length) {
            return res.status(400).json({
                success: false,
                error: 'Índice de imagem fora do intervalo'
            });
        }

        const imageName = images[imageIndex];

        // Remove do array
        images.splice(imageIndex, 1);

        // Deleta arquivo físico
        try {
            const MEDICINA_DIR = path.join(__dirname, '../../flashcards_output/Medicina');
            const dirs = fsSync.readdirSync(MEDICINA_DIR);
            const especialidadeDir = dirs.find(dir =>
                dir.includes(result.assunto.nome) &&
                fsSync.statSync(path.join(MEDICINA_DIR, dir)).isDirectory()
            );

            if (especialidadeDir) {
                const deckPath = path.join(MEDICINA_DIR, especialidadeDir, result.deck.nome);
                const imagePath = path.join(deckPath, imageName);

                if (fsSync.existsSync(imagePath)) {
                    await fs.unlink(imagePath);
                    console.log(`✓ Arquivo deletado: ${imageName}`);
                }
            }
        } catch (fsError) {
            console.error('Erro ao deletar arquivo físico:', fsError);
            // Continua mesmo se não conseguir deletar o arquivo físico
        }

        // Salva summary.json
        await saveSummary(summary);

        // Sincroniza arquivo individual
        await syncFlashcardToFile(result.assunto.nome, result.deck.nome, result.deck.flashcards);

        console.log(`✓ Imagem removida do card ${id}: ${imageName}`);

        res.json({
            success: true,
            message: 'Imagem deletada com sucesso'
        });
    } catch (error) {
        console.error('Erro ao deletar imagem:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
};

// POST /api/flashcards/:id/reorder
exports.reorderFlashcard = async (req, res) => {
    try {
        const { id } = req.params;
        const { newPosition } = req.body;

        if (!newPosition || newPosition < 1) {
            return res.status(400).json({
                success: false,
                error: 'Nova posição inválida'
            });
        }

        const summary = await loadSummary();
        const result = findCardById(summary, id);

        if (!result) {
            return res.status(404).json({
                success: false,
                error: 'Flashcard não encontrado'
            });
        }

        const numCards = result.deck.flashcards.length;

        if (newPosition > numCards) {
            return res.status(400).json({
                success: false,
                error: 'Posição fora do intervalo válido'
            });
        }

        const currentPosition = result.card.ordem;

        // Se a posição não mudou, não faz nada
        if (currentPosition === newPosition) {
            return res.json({
                success: true,
                message: 'Flashcard já está nesta posição',
                data: {
                    updatedDeck: result.deck.flashcards
                }
            });
        }

        // Remove o card da posição atual
        const currentIndex = result.deck.flashcards.findIndex(c => c.id === id);
        const [movedCard] = result.deck.flashcards.splice(currentIndex, 1);

        // Insere na nova posição
        const newIndex = newPosition - 1;
        result.deck.flashcards.splice(newIndex, 0, movedCard);

        // Renumera todos os cards
        result.deck.flashcards.forEach((card, idx) => {
            card.ordem = idx + 1;
        });

        // Salva summary.json
        await saveSummary(summary);

        // Sincroniza arquivo individual
        await syncFlashcardToFile(result.assunto.nome, result.deck.nome, result.deck.flashcards);

        // Log da ação
        await logger.log('card_moved', {
            cardId: id,
            specialty: result.assunto.nome,
            deck: result.deck.nome,
            fromPosition: currentPosition,
            toPosition: newPosition
        });

        console.log(`✓ Flashcard ${id} reordenado da posição ${currentPosition} para ${newPosition}`);

        res.json({
            success: true,
            message: 'Flashcard reordenado com sucesso',
            data: {
                movedCard,
                updatedDeck: result.deck.flashcards
            }
        });
    } catch (error) {
        console.error('Erro ao reordenar flashcard:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
};

// ============ BUSCA ============

// GET /api/search?q=termo
exports.search = async (req, res) => {
    try {
        const { q } = req.query;

        if (!q || q.trim().length < 2) {
            return res.status(400).json({
                success: false,
                error: 'Termo de busca deve ter pelo menos 2 caracteres'
            });
        }

        const summary = await loadSummary();
        const searchTerm = q.toLowerCase();
        const results = [];

        for (const disciplina of summary.disciplinas) {
            for (const assunto of disciplina.assuntos) {
                for (const deck of assunto.decks) {
                    for (const card of deck.flashcards) {
                        if (
                            card.pergunta.toLowerCase().includes(searchTerm) ||
                            card.resposta.toLowerCase().includes(searchTerm)
                        ) {
                            results.push({
                                ...card,
                                deck: deck.nome,
                                specialty: assunto.nome,
                                disciplina: disciplina.nome
                            });
                        }
                    }
                }
            }
        }

        res.json({
            success: true,
            data: results,
            count: results.length
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
};

// ============ UTILIDADES ============

// GET /api/export
exports.exportJSON = async (req, res) => {
    try {
        const summary = await loadSummary();

        res.setHeader('Content-Type', 'application/json');
        res.setHeader('Content-Disposition', `attachment; filename="summary_${Date.now()}.json"`);
        res.send(JSON.stringify(summary, null, 2));
    } catch (error) {
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
};

// POST /api/backup
exports.createBackup = async (req, res) => {
    try {
        // Cria diretório de backups se não existir
        if (!fsSync.existsSync(BACKUP_DIR)) {
            fsSync.mkdirSync(BACKUP_DIR, { recursive: true });
        }

        const summary = await loadSummary();
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
        const backupPath = path.join(BACKUP_DIR, `summary_backup_${timestamp}.json`);

        await fs.writeFile(backupPath, JSON.stringify(summary, null, 2), 'utf-8');

        console.log(`✓ Backup criado: ${backupPath}`);

        res.json({
            success: true,
            message: 'Backup criado com sucesso',
            file: path.basename(backupPath)
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
};

// GET /api/logs
exports.getLogs = async (req, res) => {
    try {
        const limit = parseInt(req.query.limit) || 100;
        const logs = await logger.getLogs(limit);

        res.json({
            success: true,
            data: logs,
            count: logs.length
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
};

// GET /api/stats
exports.getStats = async (req, res) => {
    try {
        const summary = await loadSummary();

        let totalSpecialties = 0;
        let totalDecks = 0;
        let totalCards = 0;
        let totalImages = 0;
        const specialtyStats = [];
        let largestDeck = { name: '', cards: 0, specialty: '' };
        let smallestDeck = { name: '', cards: Infinity, specialty: '' };

        for (const disciplina of summary.disciplinas) {
            for (const assunto of disciplina.assuntos) {
                totalSpecialties++;
                totalDecks += assunto.numDecks;

                let specialtyCards = 0;
                let specialtyImages = 0;

                for (const deck of assunto.decks) {
                    totalCards += deck.numCards;
                    specialtyCards += deck.numCards;

                    // Encontra maior e menor deck
                    if (deck.numCards > largestDeck.cards) {
                        largestDeck = {
                            name: deck.nome,
                            cards: deck.numCards,
                            specialty: assunto.nome
                        };
                    }
                    if (deck.numCards < smallestDeck.cards && deck.numCards > 0) {
                        smallestDeck = {
                            name: deck.nome,
                            cards: deck.numCards,
                            specialty: assunto.nome
                        };
                    }

                    for (const card of deck.flashcards) {
                        const cardImages = normalizeImageList(card.imagensLocaisPergunta).length + normalizeImageList(card.imagensLocaisResposta).length;
                        totalImages += cardImages;
                        specialtyImages += cardImages;
                    }
                }

                specialtyStats.push({
                    name: assunto.nome,
                    decks: assunto.numDecks,
                    cards: specialtyCards,
                    images: specialtyImages
                });
            }
        }

        // Ordena especialidades por número de cards (decrescente)
        specialtyStats.sort((a, b) => b.cards - a.cards);

        const avgCardsPerDeck = totalDecks > 0 ? Math.round(totalCards / totalDecks) : 0;

        res.json({
            success: true,
            data: {
                overview: {
                    specialties: totalSpecialties,
                    decks: totalDecks,
                    cards: totalCards,
                    images: totalImages,
                    avgCardsPerDeck
                },
                bySpecialty: specialtyStats,
                analysis: {
                    largestDeck,
                    smallestDeck: smallestDeck.cards === Infinity ? null : smallestDeck
                }
            }
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
};

// POST /api/decks/:id/export-pdf
exports.exportDeckPDF = async (req, res) => {
    try {
        const { id } = req.params;
        const summary = await loadSummary();
        const puppeteer = require('puppeteer');

        let deckData = null;
        let assuntoNome = null;
        let disciplinaNome = null;

        // Encontra o deck
        for (const disciplina of summary.disciplinas) {
            for (const assunto of disciplina.assuntos) {
                const deck = assunto.decks.find(d => d.id === id);
                if (deck) {
                    deckData = deck;
                    assuntoNome = assunto.nome;
                    disciplinaNome = disciplina.nome;
                    break;
                }
            }
            if (deckData) break;
        }

        if (!deckData) {
            return res.status(404).json({
                success: false,
                error: 'Deck não encontrado'
            });
        }

        normalizeDeckImageFields(deckData);

        // Gera HTML para o PDF
        const html = generatePDFHTML(disciplinaNome, assuntoNome, deckData);

        console.log('Iniciando Puppeteer...');

        // Gera PDF com Puppeteer
        const browser = await puppeteer.launch({
            headless: 'new',
            args: [
                '--no-sandbox',
                '--disable-setuid-sandbox',
                '--disable-dev-shm-usage',
                '--disable-accelerated-2d-canvas',
                '--disable-gpu'
            ]
        });

        console.log('Browser iniciado, criando página...');
        const page = await browser.newPage();

        console.log('Definindo conteúdo HTML...');
        await page.setContent(html, {
            waitUntil: 'domcontentloaded',
            timeout: 30000
        });

        console.log('Gerando PDF...');
        const pdfBuffer = await page.pdf({
            format: 'A4',
            margin: {
                top: '20mm',
                right: '15mm',
                bottom: '20mm',
                left: '15mm'
            },
            printBackground: true,
            preferCSSPageSize: false
        });

        console.log(`PDF gerado: ${pdfBuffer.length} bytes`);
        await browser.close();

        // Salva uma cópia no servidor para teste
        const timestamp = Date.now();
        const filename = `${assuntoNome}_${deckData.nome}_${timestamp}.pdf`.replace(/\s+/g, '_');
        const testPath = path.join(__dirname, '../../flashcards_output/backups', `test_${filename}`);

        try {
            await fs.writeFile(testPath, pdfBuffer);
            console.log(`PDF de teste salvo em: ${testPath}`);
        } catch (err) {
            console.error('Erro ao salvar PDF de teste:', err);
        }

        // Envia o PDF
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
        res.setHeader('Content-Length', pdfBuffer.length);
        res.end(pdfBuffer, 'binary');

        console.log(`✓ PDF exportado: ${filename}`);
    } catch (error) {
        console.error('Erro ao exportar PDF:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
};

// POST /api/specialties/:id/export-pdf - Exporta todos os decks de uma especialidade (sem imagens)
exports.exportSpecialtyPDF = async (req, res) => {
    try {
        const { id } = req.params;
        const summary = await loadSummary();
        const puppeteer = require('puppeteer');

        let specialtyData = null;
        let disciplinaNome = null;

        // Encontra a especialidade
        for (const disciplina of summary.disciplinas) {
            const assunto = disciplina.assuntos.find(a => a.id === id);
            if (assunto) {
                specialtyData = assunto;
                disciplinaNome = disciplina.nome;
                break;
            }
        }

        if (!specialtyData) {
            return res.status(404).json({
                success: false,
                error: 'Especialidade não encontrada'
            });
        }

        // Gera HTML para o PDF (sem imagens)
        const html = generateSpecialtyPDFHTML(disciplinaNome, specialtyData);

        console.log('Iniciando Puppeteer para exportar especialidade...');

        // Gera PDF com Puppeteer
        const browser = await puppeteer.launch({
            headless: 'new',
            args: [
                '--no-sandbox',
                '--disable-setuid-sandbox',
                '--disable-dev-shm-usage',
                '--disable-accelerated-2d-canvas',
                '--disable-gpu'
            ]
        });

        console.log('Browser iniciado, criando página...');
        const page = await browser.newPage();

        console.log('Definindo conteúdo HTML...');
        await page.setContent(html, {
            waitUntil: 'domcontentloaded',
            timeout: 30000
        });

        console.log('Gerando PDF da especialidade...');
        const pdfBuffer = await page.pdf({
            format: 'A4',
            margin: {
                top: '20mm',
                right: '15mm',
                bottom: '20mm',
                left: '15mm'
            },
            printBackground: true,
            preferCSSPageSize: false
        });

        console.log(`PDF da especialidade gerado: ${pdfBuffer.length} bytes`);
        await browser.close();

        // Nome do arquivo com timestamp
        const timestamp = Date.now();
        const filename = `${specialtyData.nome}_completo_${timestamp}.pdf`.replace(/\s+/g, '_');

        // Envia o PDF
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
        res.setHeader('Content-Length', pdfBuffer.length);
        res.end(pdfBuffer, 'binary');

        console.log(`✓ PDF da especialidade exportado: ${filename}`);
    } catch (error) {
        console.error('Erro ao exportar PDF da especialidade:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
};

// POST /api/export-all-specialties-zip - Exporta todas especialidades em ZIP
exports.exportAllSpecialtiesZip = async (req, res) => {
    try {
        const summary = await loadSummary();
        const puppeteer = require('puppeteer');
        const archiver = require('archiver');

        console.log('Iniciando exportação completa em ZIP...');

        // Coleta todas as especialidades
        const allSpecialties = [];
        for (const disciplina of summary.disciplinas) {
            for (const assunto of disciplina.assuntos) {
                allSpecialties.push({
                    specialty: assunto,
                    disciplina: disciplina.nome
                });
            }
        }

        if (allSpecialties.length === 0) {
            return res.status(404).json({
                success: false,
                error: 'Nenhuma especialidade encontrada'
            });
        }

        console.log(`Total de especialidades a exportar: ${allSpecialties.length}`);

        // Inicia Puppeteer (reutiliza browser para todas as especialidades)
        console.log('Iniciando Puppeteer...');
        const browser = await puppeteer.launch({
            headless: 'new',
            args: [
                '--no-sandbox',
                '--disable-setuid-sandbox',
                '--disable-dev-shm-usage',
                '--disable-accelerated-2d-canvas',
                '--disable-gpu'
            ]
        });

        const page = await browser.newPage();

        // Cria o ZIP
        const archive = archiver('zip', {
            zlib: { level: 9 } // Máxima compressão
        });

        // Configura headers da resposta ANTES de fazer pipe
        const timestamp = Date.now();
        const zipFilename = `flashcards_completo_${timestamp}.zip`;
        res.setHeader('Content-Type', 'application/zip');
        res.setHeader('Content-Disposition', `attachment; filename="${zipFilename}"`);

        // Promise para controlar quando o ZIP foi completamente escrito
        const streamFinished = new Promise((resolve, reject) => {
            // Escuta eventos do archive
            archive.on('error', (err) => {
                console.error('Erro no archiver:', err);
                reject(err);
            });

            archive.on('warning', (err) => {
                if (err.code === 'ENOENT') {
                    console.warn('Aviso no archiver:', err);
                } else {
                    console.error('Aviso crítico no archiver:', err);
                }
            });

            // Escuta quando a resposta termina de receber dados
            res.on('finish', () => {
                console.log('Response stream finished');
                resolve();
            });

            res.on('error', (err) => {
                console.error('Erro no response stream:', err);
                reject(err);
            });
        });

        // Pipe do archive para a resposta
        archive.pipe(res);

        // Gera PDF para cada especialidade
        let count = 0;
        for (const { specialty, disciplina } of allSpecialties) {
            count++;
            console.log(`[${count}/${allSpecialties.length}] Gerando PDF: ${specialty.nome}...`);

            try {
                // Gera HTML (reutiliza função existente)
                const html = generateSpecialtyPDFHTML(disciplina, specialty);

                // Converte para PDF
                await page.setContent(html, {
                    waitUntil: 'domcontentloaded',
                    timeout: 30000
                });

                const pdfBuffer = await page.pdf({
                    format: 'A4',
                    margin: {
                        top: '20mm',
                        right: '15mm',
                        bottom: '20mm',
                        left: '15mm'
                    },
                    printBackground: true,
                    preferCSSPageSize: false
                });

                // Sanitiza nome do arquivo para o ZIP
                let pdfFilename = specialty.nome
                    .replace(/[/\\?%*:|"<>]/g, '_') // Remove caracteres especiais
                    .replace(/\s+/g, '_')            // Substitui espaços
                    .normalize('NFD')
                    .replace(/[\u0300-\u036f]/g, ''); // Remove acentos
                pdfFilename = `${pdfFilename}.pdf`;

                // Debug: verifica o que page.pdf() retornou
                console.log(`   Debug: tipo de pdfBuffer: ${typeof pdfBuffer}, é Buffer? ${Buffer.isBuffer(pdfBuffer)}`);
                if (pdfBuffer && typeof pdfBuffer === 'object') {
                    console.log(`   Debug: propriedades: ${Object.keys(pdfBuffer).slice(0, 5).join(', ')}`);
                }

                // Verifica se pdfBuffer é válido
                if (!pdfBuffer) {
                    console.error(`   ✗ pdfBuffer é null/undefined para ${specialty.nome}`);
                    continue;
                }

                // Converte para Buffer se for necessário (pode ser Uint8Array)
                let buffer = pdfBuffer;
                if (!Buffer.isBuffer(pdfBuffer)) {
                    console.log(`   Tentando converter para Buffer...`);
                    if (pdfBuffer instanceof Uint8Array || ArrayBuffer.isView(pdfBuffer)) {
                        buffer = Buffer.from(pdfBuffer);
                    } else if (pdfBuffer.buffer && pdfBuffer.buffer instanceof ArrayBuffer) {
                        buffer = Buffer.from(pdfBuffer.buffer);
                    } else {
                        console.error(`   ✗ Não foi possível converter para Buffer: ${specialty.nome}`, typeof pdfBuffer);
                        continue;
                    }
                }

                if (buffer.length === 0) {
                    console.error(`   ✗ Buffer vazio para ${specialty.nome}`);
                    continue;
                }

                // Adiciona ao ZIP
                try {
                    archive.append(buffer, { name: pdfFilename });
                    console.log(`   ✓ ${specialty.nome} (${pdfFilename}): ${buffer.length} bytes`);
                } catch (appendError) {
                    console.error(`   ✗ Erro ao adicionar ${specialty.nome} ao ZIP:`, appendError.message);
                    throw appendError;
                }
            } catch (error) {
                console.error(`   ✗ Erro ao gerar PDF de ${specialty.nome}:`, error.message);
                // Continua para próxima especialidade mesmo com erro
            }
        }

        // Fecha browser
        await browser.close();
        console.log('Browser fechado');

        // Finaliza o ZIP
        console.log('Finalizando archive...');
        await archive.finalize();
        console.log('Archive finalized, aguardando conclusão do stream...');

        // Aguarda o stream da resposta terminar completamente
        await streamFinished;
        console.log(`✓ ZIP exportado completo: ${zipFilename} (${allSpecialties.length} especialidades)`);

    } catch (error) {
        console.error('Erro ao exportar ZIP completo:', error);
        console.error('Stack trace:', error.stack);

        // Se ainda não enviou headers, pode enviar JSON de erro
        if (!res.headersSent) {
            res.status(500).json({
                success: false,
                error: error.message
            });
        } else {
            // Headers já foram enviados, só podemos logar
            console.error('Erro após headers enviados - resposta pode estar corrompida');
        }
    }
};

// POST /api/decks/:id/export-modified-pdf
exports.exportModifiedPDF = async (req, res) => {
    try {
        const { id } = req.params;
        const { modifiedCardIds, newCardIds, deletedCardIds } = req.body;

        console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        console.log('📥 BACKEND: Recebendo requisição de PDF');
        console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        console.log('modifiedCardIds:', modifiedCardIds);
        console.log('newCardIds:', newCardIds);
        console.log('deletedCardIds:', deletedCardIds);
        console.log('Tamanhos:', {
            modified: (modifiedCardIds || []).length,
            new: (newCardIds || []).length,
            deleted: (deletedCardIds || []).length
        });
        console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

        // Garante que o diretório output existe
        const outputDir = path.join(__dirname, '../../output');
        try {
            if (!fsSync.existsSync(outputDir)) {
                console.log('📁 Criando diretório output...');
                fsSync.mkdirSync(outputDir, { recursive: true });
                console.log('✅ Diretório criado:', outputDir);
            } else {
                console.log('✅ Diretório output existe:', outputDir);
            }
        } catch (error) {
            console.error('❌ ERRO ao criar diretório output:', error);
            throw new Error('Falha ao criar diretório de output: ' + error.message);
        }

        const summary = await loadSummary();
        const puppeteer = require('puppeteer');

        let deckData = null;
        let assuntoNome = null;
        let disciplinaNome = null;

        // Encontra o deck
        for (const disciplina of summary.disciplinas) {
            for (const assunto of disciplina.assuntos) {
                const deck = assunto.decks.find(d => d.id === id);
                if (deck) {
                    deckData = deck;
                    assuntoNome = assunto.nome;
                    disciplinaNome = disciplina.nome;
                    break;
                }
            }
            if (deckData) break;
        }

        if (!deckData) {
            return res.status(404).json({
                success: false,
                error: 'Deck não encontrado'
            });
        }

        normalizeDeckImageFields(deckData);

        // Gera HTML para o PDF com modificações destacadas
        const html = generateModifiedPDFHTML(disciplinaNome, assuntoNome, deckData, modifiedCardIds || [], newCardIds || [], deletedCardIds || []);

        console.log('Iniciando Puppeteer para PDF de modificações...');

        // Gera PDF com Puppeteer
        const browser = await puppeteer.launch({
            headless: 'new',
            args: [
                '--no-sandbox',
                '--disable-setuid-sandbox',
                '--disable-dev-shm-usage',
                '--disable-accelerated-2d-canvas',
                '--disable-gpu'
            ]
        });

        console.log('Browser iniciado, criando página...');
        const page = await browser.newPage();

        console.log('Definindo conteúdo HTML...');
        await page.setContent(html, {
            waitUntil: 'domcontentloaded',
            timeout: 30000
        });

        console.log('Gerando PDF de modificações...');
        const pdfBuffer = await page.pdf({
            format: 'A4',
            margin: {
                top: '20mm',
                right: '15mm',
                bottom: '20mm',
                left: '15mm'
            },
            printBackground: true,
            preferCSSPageSize: false
        });

        console.log(`📊 PDF Stats: ${(newCardIds || []).length} novos, ${(modifiedCardIds || []).length} modificados, ${(deletedCardIds || []).length} deletados`);
        console.log(`PDF de modificações gerado: ${pdfBuffer.length} bytes`);
        await browser.close();

        // Nome do arquivo com timestamp
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
        const filename = `${assuntoNome}_${deckData.nome}_modificacoes_${timestamp}.pdf`.replace(/\s+/g, '_');
        const outputPath = path.join(__dirname, '../../output', filename);

        console.log('💾 Salvando PDF em:', outputPath);
        console.log('   Diretório existe?', fsSync.existsSync(path.join(__dirname, '../../output')));
        console.log('   Tamanho do buffer:', pdfBuffer.length);

        // Salva PDF no servidor
        await fs.writeFile(outputPath, pdfBuffer);

        console.log('✅ Arquivo salvo com sucesso!');
        console.log('   Path absoluto:', path.resolve(outputPath));
        console.log('   Arquivo existe?', fsSync.existsSync(outputPath));
        console.log(`✓ PDF de modificações exportado: ${filename}`);

        // Retorna o PDF como download para o navegador
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(filename)}"`);
        res.setHeader('Content-Length', pdfBuffer.length);
        res.send(pdfBuffer);
    } catch (error) {
        console.error('Erro ao exportar PDF de modificações:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
};

// POST /api/decks/:id/track-modifications - Armazena IDs dos cards modificados
exports.trackModifications = async (req, res) => {
    try {
        const { id } = req.params;
        const { cardIds, modifiedCardIds, newCardIds, deletedCardIds } = req.body;

        // Suporta ambos formatos: antigo (cardIds) e novo (3 arrays separados)
        const modified = modifiedCardIds || cardIds || [];
        const newCards = newCardIds || [];
        const deleted = deletedCardIds || [];

        const summary = await loadSummary();
        let deckData = null;

        // Encontra o deck
        for (const disciplina of summary.disciplinas) {
            for (const assunto of disciplina.assuntos) {
                const deck = assunto.decks.find(d => d.id === id);
                if (deck) {
                    deckData = deck;
                    break;
                }
            }
            if (deckData) break;
        }

        if (!deckData) {
            return res.status(404).json({
                success: false,
                error: 'Deck não encontrado'
            });
        }

        // MODIFICADO: Acumula os IDs dos cards modificados (não sobrescreve)
        // Todas as modificações são acumuladas até clicar em "Limpar Modificações"
        deckData.lastModifiedCards = [...new Set([...(deckData.lastModifiedCards || []), ...modified])];
        deckData.newCards = [...new Set([...(deckData.newCards || []), ...newCards])];
        deckData.deletedCards = [...new Set([...(deckData.deletedCards || []), ...deleted])];
        deckData.lastModifiedTimestamp = new Date().toISOString();
        deckData.lastChangeTimestamp = new Date().toISOString();

        // Salva summary.json
        await saveSummary(summary);

        const totalChanges = modified.length + newCards.length + deleted.length;
        const totalAccumulated = deckData.lastModifiedCards.length + deckData.newCards.length + deckData.deletedCards.length;
        console.log(`✓ Rastreamento salvo para deck ${id}:`);
        console.log(`  Neste salvamento: ${modified.length} editados, ${newCards.length} novos, ${deleted.length} deletados`);
        console.log(`  Total acumulado: ${deckData.lastModifiedCards.length} editados, ${deckData.newCards.length} novos, ${deckData.deletedCards.length} deletados`);

        res.json({
            success: true,
            message: 'Modificações rastreadas com sucesso',
            data: {
                modifiedCardIds: modified,
                newCardIds: newCards,
                deletedCardIds: deleted,
                timestamp: deckData.lastModifiedTimestamp
            }
        });
    } catch (error) {
        console.error('Erro ao rastrear modificações:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
};

// Helper: Gera HTML para o PDF
function generatePDFHTML(disciplina, especialidade, deck) {
    const IMAGES_BASE = path.join(__dirname, '../../flashcards_output/Medicina');
    let especialidadeDir = null;

    try {
        const dirs = fsSync.readdirSync(IMAGES_BASE);
        especialidadeDir = dirs.find(dir =>
            dir.includes(especialidade) &&
            fsSync.statSync(path.join(IMAGES_BASE, dir)).isDirectory()
        );
    } catch (error) {
        console.error('Erro ao ler diretório de imagens:', error);
    }

    const deckFlashcards = Array.isArray(deck?.flashcards) ? deck.flashcards : [];
    let cardsHTML = '';
    // Filtra cards deletados - apenas cards ativos aparecem no PDF normal
    const activeCards = deckFlashcards.filter(card => !card.deleted);
    activeCards.forEach((card, index) => {
        const normalizedCard = normalizeCardImageFields(card);
        const perguntaEscapada = (normalizedCard.pergunta || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;');
        const respostaEscapada = (normalizedCard.resposta || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;');

        // Processa imagens da pergunta
        let imagensPerguntaHTML = '';
        if (especialidadeDir && normalizedCard.imagensLocaisPergunta.length > 0) {
            normalizedCard.imagensLocaisPergunta.forEach(imgLocal => {
                try {
                    const imgPath = path.join(IMAGES_BASE, especialidadeDir, deck.nome, imgLocal);
                    if (fsSync.existsSync(imgPath)) {
                        const imgBuffer = fsSync.readFileSync(imgPath);
                        const imgData = imgBuffer.toString('base64');
                        const ext = path.extname(imgLocal).toLowerCase();
                        const mimeType = ext === '.png' ? 'image/png' : 'image/jpeg';
                        imagensPerguntaHTML += `<div style="margin: 5px 0;"><img src="data:${mimeType};base64,${imgData}" style="max-width: 100%; max-height: 300px; display: block;"></div>`;
                    }
                } catch (error) {
                    console.error(`Erro ao processar imagem ${imgLocal}:`, error.message);
                }
            });
        }

        // Processa imagens da resposta
        let imagensRespostaHTML = '';
        if (especialidadeDir && normalizedCard.imagensLocaisResposta.length > 0) {
            normalizedCard.imagensLocaisResposta.forEach(imgLocal => {
                try {
                    const imgPath = path.join(IMAGES_BASE, especialidadeDir, deck.nome, imgLocal);
                    if (fsSync.existsSync(imgPath)) {
                        const imgBuffer = fsSync.readFileSync(imgPath);
                        const imgData = imgBuffer.toString('base64');
                        const ext = path.extname(imgLocal).toLowerCase();
                        const mimeType = ext === '.png' ? 'image/png' : 'image/jpeg';
                        imagensRespostaHTML += `<div style="margin: 5px 0;"><img src="data:${mimeType};base64,${imgData}" style="max-width: 100%; max-height: 300px; display: block;"></div>`;
                    }
                } catch (error) {
                    console.error(`Erro ao processar imagem ${imgLocal}:`, error.message);
                }
            });
        }

        cardsHTML += `
            <div style="margin-bottom: 20px; page-break-inside: avoid;">
                <p style="margin: 10px 0 5px 0; font-weight: bold; font-size: 14px;">Flashcard ${card.ordem}:</p>

                <p style="margin: 5px 0 2px 0; font-weight: bold; font-size: 12px;">Pergunta:</p>
                <p style="margin: 0 0 5px 0; white-space: pre-wrap; font-size: 11px;">${perguntaEscapada}</p>
                ${imagensPerguntaHTML}

                <p style="margin: 10px 0 2px 0; font-weight: bold; font-size: 12px;">Resposta:</p>
                <p style="margin: 0 0 5px 0; white-space: pre-wrap; font-size: 11px;">${respostaEscapada}</p>
                ${imagensRespostaHTML}

                <hr style="margin: 15px 0; border: none; border-top: 1px solid #ddd;">
            </div>
        `;
    });

    const especialidadeEsc = especialidade.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const deckNomeEsc = deck.nome.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const now = new Date();
    const version = `${now.toLocaleDateString('pt-BR')} ${now.toLocaleTimeString('pt-BR')}`;

    return `
        <!DOCTYPE html>
        <html>
        <head>
            <meta charset="UTF-8">
            <style>
                body {
                    font-family: Arial, sans-serif;
                    line-height: 1.4;
                    color: #000;
                    margin: 20px;
                    font-size: 11px;
                }
                .header {
                    margin-bottom: 20px;
                    padding-bottom: 10px;
                    border-bottom: 2px solid #000;
                }
                .header h1 {
                    margin: 0 0 5px 0;
                    font-size: 18px;
                    font-weight: bold;
                }
                .header p {
                    margin: 2px 0;
                    font-size: 10px;
                    color: #666;
                }
                .footer {
                    margin-top: 20px;
                    padding-top: 10px;
                    border-top: 1px solid #ccc;
                    text-align: center;
                    font-size: 9px;
                    color: #666;
                }
            </style>
        </head>
        <body>
            <div class="header">
                <h1>${especialidadeEsc} - ${deckNomeEsc}</h1>
                <p>${deckFlashcards.length} flashcard${deckFlashcards.length !== 1 ? 's' : ''} | Versão: ${version}</p>
            </div>
            ${cardsHTML}
            <div class="footer">
                <p>Flashcards Medicina Editor</p>
            </div>
        </body>
        </html>
    `;
}

// Helper: Gera HTML para PDF de especialidade completa (sem imagens)
function generateSpecialtyPDFHTML(disciplina, specialty) {
    let cardsHTML = '';
    let totalCards = 0;

    // Percorre todos os decks da especialidade
    specialty.decks.forEach((deck) => {
        const deckNomeEsc = deck.nome.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

        // Cabeçalho do deck
        const activeCardsCount = deck.flashcards.filter(c => !c.deleted).length;
        cardsHTML += `
            <div style="margin-top: 25px; margin-bottom: 15px; padding: 10px; background: #f0f0f0; border-left: 4px solid #667eea;">
                <h2 style="margin: 0; font-size: 16px; font-weight: bold;">${deckNomeEsc}</h2>
                <p style="margin: 5px 0 0 0; font-size: 11px; color: #666;">${activeCardsCount} flashcard${activeCardsCount !== 1 ? 's' : ''}</p>
            </div>
        `;

        // Flashcards do deck (filtra cards deletados)
        deck.flashcards.filter(c => !c.deleted).forEach((card) => {
            totalCards++;
            const perguntaEscapada = (card.pergunta || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;');
            const respostaEscapada = (card.resposta || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;');

            cardsHTML += `
                <div style="margin-bottom: 20px; page-break-inside: avoid;">
                    <p style="margin: 10px 0 5px 0; font-weight: bold; font-size: 14px;">Flashcard ${card.ordem}:</p>

                    <p style="margin: 5px 0 2px 0; font-weight: bold; font-size: 12px;">Pergunta:</p>
                    <p style="margin: 0 0 5px 0; white-space: pre-wrap; font-size: 11px;">${perguntaEscapada}</p>

                    <p style="margin: 10px 0 2px 0; font-weight: bold; font-size: 12px;">Resposta:</p>
                    <p style="margin: 0 0 5px 0; white-space: pre-wrap; font-size: 11px;">${respostaEscapada}</p>

                    <hr style="margin: 15px 0; border: none; border-top: 1px solid #ddd;">
                </div>
            `;
        });
    });

    const especialidadeEsc = specialty.nome.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const now = new Date();
    const version = `${now.toLocaleDateString('pt-BR')} ${now.toLocaleTimeString('pt-BR')}`;

    return `
        <!DOCTYPE html>
        <html>
        <head>
            <meta charset="UTF-8">
            <style>
                body {
                    font-family: Arial, sans-serif;
                    line-height: 1.4;
                    color: #000;
                    margin: 20px;
                    font-size: 11px;
                }
                .header {
                    margin-bottom: 20px;
                    padding-bottom: 10px;
                    border-bottom: 2px solid #000;
                }
                .header h1 {
                    margin: 0 0 5px 0;
                    font-size: 18px;
                    font-weight: bold;
                }
                .header p {
                    margin: 2px 0;
                    font-size: 11px;
                    color: #555;
                }
                .footer {
                    margin-top: 30px;
                    padding-top: 10px;
                    border-top: 1px solid #ddd;
                    text-align: center;
                    font-size: 10px;
                    color: #888;
                }
            </style>
        </head>
        <body>
            <div class="header">
                <h1>${especialidadeEsc} - Completo</h1>
                <p>${specialty.numDecks} deck${specialty.numDecks !== 1 ? 's' : ''} | ${totalCards} flashcard${totalCards !== 1 ? 's' : ''} | Versão: ${version}</p>
                <p style="font-style: italic; color: #999;">Este PDF não inclui imagens.</p>
            </div>
            ${cardsHTML}
            <div class="footer">
                <p>Flashcards Medicina Editor</p>
            </div>
        </body>
        </html>
    `;
}

// Helper: Gera HTML para PDF com cards modificados destacados
function generateModifiedPDFHTML(disciplina, especialidade, deck, modifiedCardIds, newCardIds, deletedCardIds) {
    const IMAGES_BASE = path.join(__dirname, '../../flashcards_output/Medicina');
    let especialidadeDir = null;

    try {
        const dirs = fsSync.readdirSync(IMAGES_BASE);
        especialidadeDir = dirs.find(dir =>
            dir.includes(especialidade) &&
            fsSync.statSync(path.join(IMAGES_BASE, dir)).isDirectory()
        );
    } catch (error) {
        console.error('Erro ao ler diretório de imagens:', error);
    }

    const deckFlashcards = Array.isArray(deck?.flashcards) ? deck.flashcards : [];
    const modifiedSet = new Set(Array.isArray(modifiedCardIds) ? modifiedCardIds : []);
    const newSet = new Set(Array.isArray(newCardIds) ? newCardIds : []);
    const deletedSet = new Set(Array.isArray(deletedCardIds) ? deletedCardIds : []);

    // Separa cards por categoria baseado APENAS nos IDs recebidos
    // Isso garante que os cards aparecem nas categorias corretas mesmo se as flags não estiverem perfeitas
    const newCards = deckFlashcards.filter(c => newSet.has(c.id));
    const modifiedCards = deckFlashcards.filter(c => modifiedSet.has(c.id) && !newSet.has(c.id) && !deletedSet.has(c.id));
    const deletedCards = deckFlashcards.filter(c => deletedSet.has(c.id));
    const activeCards = deckFlashcards.filter(c => !c.deleted);

    console.log(`📊 PDF Stats: ${newCards.length} novos, ${modifiedCards.length} modificados, ${deletedCards.length} deletados`);

    // Cria mapeamento de ID para nova ordem (pulando deletados)
    const cardOrderMap = new Map();
    let orderCounter = 1;
    deckFlashcards.forEach(card => {
        if (!deletedSet.has(card.id)) {
            cardOrderMap.set(card.id, orderCounter);
            orderCounter++;
        } else {
            cardOrderMap.set(card.id, card.ordem); // Deletados mantêm ordem original
        }
    });

    // Página de sumário
    const newCardsList = newCards
        .map(card => `                    <li style="margin: 4px 0; font-size: 12px;">Card #${cardOrderMap.get(card.id)}: ${(card.pergunta || '').substring(0, 60)}...</li>`)
        .join('\n');

    const modifiedCardsList = modifiedCards
        .map(card => `                    <li style="margin: 4px 0; font-size: 12px;">Card #${cardOrderMap.get(card.id)}: ${(card.pergunta || '').substring(0, 60)}...</li>`)
        .join('\n');

    const deletedCardsList = deletedCards
        .map(card => `                    <li style="margin: 4px 0; font-size: 12px;">Card #${card.ordem} (deletado): ${(card.pergunta || '').substring(0, 60)}...</li>`)
        .join('\n');

    const now = new Date();
    const dateStr = now.toLocaleDateString('pt-BR');
    const timeStr = now.toLocaleTimeString('pt-BR');

    const summaryPageHTML = `
        <div style="page-break-after: always; padding: 20px; text-align: center;">
            <div style="border: 4px solid #dc3545; border-radius: 10px; padding: 20px; background: #fff3cd;">
                <h1 style="color: #dc3545; font-size: 24px; margin-bottom: 15px;">
                    ⚠️ CARDS ATUALIZADOS
                </h1>

                <div style="text-align: left; max-width: 700px; margin: 0 auto;">
                    <p style="font-size: 14px; margin: 8px 0;"><strong>Deck:</strong> ${especialidade} › ${deck.nome}</p>
                    <p style="font-size: 14px; margin: 8px 0;"><strong>Data:</strong> ${dateStr} ${timeStr}</p>

                    <hr style="margin: 15px 0; border: 1px solid #dc3545;">

                    <h2 style="font-size: 16px; margin-bottom: 10px;">📊 Resumo:</h2>
                    <p style="font-size: 13px; margin: 5px 0;">• Total de cards ativos: <strong>${activeCards.length}</strong></p>
                    <p style="font-size: 13px; margin: 5px 0;">• Cards novos: <strong style="color: #4caf50;">${newCards.length}</strong></p>
                    <p style="font-size: 13px; margin: 5px 0;">• Cards modificados: <strong style="color: #ff9800;">${modifiedCards.length}</strong></p>
                    <p style="font-size: 13px; margin: 5px 0;">• Cards deletados: <strong style="color: #f44336;">${deletedCards.length}</strong></p>

                    ${newCards.length > 0 ? `
                    <hr style="margin: 15px 0; border: 1px solid #4caf50;">
                    <h2 style="color: #4caf50; font-size: 15px; margin-bottom: 8px;">🟢 Cards Novos (${newCards.length}):</h2>
                    <ul style="list-style: none; padding: 0;">
${newCardsList}
                    </ul>
                    ` : ''}

                    ${modifiedCards.length > 0 ? `
                    <hr style="margin: 15px 0; border: 1px solid #ff9800;">
                    <h2 style="color: #ff9800; font-size: 15px; margin-bottom: 8px;">🟡 Cards Modificados (${modifiedCards.length}):</h2>
                    <ul style="list-style: none; padding: 0;">
${modifiedCardsList}
                    </ul>
                    ` : ''}

                    ${deletedCards.length > 0 ? `
                    <hr style="margin: 15px 0; border: 1px solid #f44336;">
                    <h2 style="color: #f44336; font-size: 15px; margin-bottom: 8px;">🔴 Cards Deletados (${deletedCards.length}):</h2>
                    <ul style="list-style: none; padding: 0;">
${deletedCardsList}
                    </ul>
                    ` : ''}
                </div>
            </div>
        </div>
    `;

    // Gera HTML dos cards - ordem: Novos, Modificados, Deletados
    let cardsHTML = '';

    // Função helper para renderizar um card
    const renderCard = (card, category, displayOrder) => {
        const normalizedCard = normalizeCardImageFields(card);
        const perguntaEscapada = (normalizedCard.pergunta || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;');
        const respostaEscapada = (normalizedCard.resposta || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;');

        // Processa imagens da pergunta
        let imagensPerguntaHTML = '';
        if (especialidadeDir && normalizedCard.imagensLocaisPergunta.length > 0) {
            normalizedCard.imagensLocaisPergunta.forEach(imgLocal => {
                try {
                    const imgPath = path.join(IMAGES_BASE, especialidadeDir, deck.nome, imgLocal);
                    if (fsSync.existsSync(imgPath)) {
                        const imgBuffer = fsSync.readFileSync(imgPath);
                        const imgData = imgBuffer.toString('base64');
                        const ext = path.extname(imgLocal).toLowerCase();
                        const mimeType = ext === '.png' ? 'image/png' : 'image/jpeg';
                        imagensPerguntaHTML += `<div style="margin: 5px 0;"><img src="data:${mimeType};base64,${imgData}" style="max-width: 100%; max-height: 300px; display: block;"></div>`;
                    }
                } catch (error) {
                    console.error(`Erro ao processar imagem ${imgLocal}:`, error.message);
                }
            });
        }

        // Processa imagens da resposta
        let imagensRespostaHTML = '';
        if (especialidadeDir && normalizedCard.imagensLocaisResposta.length > 0) {
            normalizedCard.imagensLocaisResposta.forEach(imgLocal => {
                try {
                    const imgPath = path.join(IMAGES_BASE, especialidadeDir, deck.nome, imgLocal);
                    if (fsSync.existsSync(imgPath)) {
                        const imgBuffer = fsSync.readFileSync(imgPath);
                        const imgData = imgBuffer.toString('base64');
                        const ext = path.extname(imgLocal).toLowerCase();
                        const mimeType = ext === '.png' ? 'image/png' : 'image/jpeg';
                        imagensRespostaHTML += `<div style="margin: 5px 0;"><img src="data:${mimeType};base64,${imgData}" style="max-width: 100%; max-height: 300px; display: block;"></div>`;
                    }
                } catch (error) {
                    console.error(`Erro ao processar imagem ${imgLocal}:`, error.message);
                }
            });
        }

        // Determina estilo e badge baseado na categoria
        let cardStyle = 'margin-bottom: 30px; page-break-inside: avoid; position: relative; padding: 20px;';
        let badge = '';
        let contentStyle = '';
        let overlay = '';

        if (category === 'new') {
            cardStyle = 'background: #e8f5e9; border: 5px solid #4caf50; padding: 20px; margin-bottom: 30px; page-break-inside: avoid; position: relative;';
            badge = `<div style="background: #4caf50; color: white; padding: 10px 20px; font-weight: bold; margin-bottom: 15px;">
                        🆕 CARD NOVO
                     </div>`;
        } else if (category === 'modified') {
            cardStyle = 'background: #fff3cd; border: 5px solid #ff9800; padding: 20px; margin-bottom: 30px; page-break-inside: avoid; position: relative;';
            badge = `<div style="background: #ff9800; color: white; padding: 10px 20px; font-weight: bold; margin-bottom: 15px;">
                        🟡 CARD MODIFICADO
                     </div>`;
        } else if (category === 'deleted') {
            cardStyle = 'background: #fafafa; border: 5px solid #9e9e9e; padding: 20px; margin-bottom: 30px; page-break-inside: avoid; position: relative;';
            contentStyle = 'opacity: 0.4; text-decoration: line-through;';
            overlay = `<div style="position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%); text-align: center; z-index: 10;">
                          <div style="font-size: 120px; color: #f44336; font-weight: bold; opacity: 0.8;">✕</div>
                          <div style="font-size: 24px; color: #f44336; font-weight: bold; margin-top: 10px;">DELETADO</div>
                       </div>`;
            badge = `<div style="background: #f44336; color: white; padding: 10px 20px; font-weight: bold; margin-bottom: 15px;">
                        🔴 CARD DELETADO
                     </div>`;
        }

        return `
            <div style="${cardStyle}">
                ${badge}
                <div style="${contentStyle}">
                    <p style="margin: 10px 0 5px 0; font-weight: bold; font-size: 14px;">Flashcard ${displayOrder}${category === 'deleted' ? ` (era #${card.ordem})` : ''}:</p>

                    <p style="margin: 5px 0 2px 0; font-weight: bold; font-size: 12px;">Pergunta:</p>
                    <p style="margin: 0 0 5px 0; white-space: pre-wrap; font-size: 11px;">${perguntaEscapada}</p>
                    ${imagensPerguntaHTML}

                    <p style="margin: 10px 0 2px 0; font-weight: bold; font-size: 12px;">Resposta:</p>
                    <p style="margin: 0 0 5px 0; white-space: pre-wrap; font-size: 11px;">${respostaEscapada}</p>
                    ${imagensRespostaHTML}
                </div>
                ${overlay}
            </div>
        `;
    };

    // Renderiza TODOS os cards do deck, destacando os modificados/novos/deletados
    // Os cards são ordenados pela ordem original do deck
    // Cards deletados mantêm ordem original, cards ativos são renumerados sequencialmente
    let currentOrder = 1; // Contador para a ordem efetiva (pulando deletados)

    deckFlashcards.forEach(card => {
        let category = 'normal'; // padrão para cards não modificados
        let displayOrder;

        // Determina a categoria do card baseado nos Sets
        if (deletedSet.has(card.id)) {
            category = 'deleted';
            displayOrder = card.ordem; // Cards deletados mantêm ordem original
        } else {
            // Cards não-deletados recebem ordem sequencial
            if (newSet.has(card.id)) {
                category = 'new';
            } else if (modifiedSet.has(card.id)) {
                category = 'modified';
            }
            displayOrder = currentOrder;
            currentOrder++; // Incrementa apenas para cards não-deletados
        }

        cardsHTML += renderCard(card, category, displayOrder);
    });

    const especialidadeEsc = especialidade.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const deckNomeEsc = deck.nome.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

    return `
        <!DOCTYPE html>
        <html>
        <head>
            <meta charset="UTF-8">
            <style>
                body {
                    font-family: Arial, sans-serif;
                    line-height: 1.4;
                    color: #000;
                    margin: 20px;
                    font-size: 11px;
                }
                .header {
                    margin-bottom: 20px;
                    padding-bottom: 10px;
                    border-bottom: 2px solid #000;
                }
                .header h1 {
                    margin: 0 0 5px 0;
                    font-size: 18px;
                    font-weight: bold;
                }
                .header p {
                    margin: 2px 0;
                    font-size: 10px;
                    color: #666;
                }
                .footer {
                    margin-top: 20px;
                    padding-top: 10px;
                    border-top: 1px solid #ccc;
                    text-align: center;
                    font-size: 9px;
                    color: #666;
                }
            </style>
        </head>
        <body>
            ${summaryPageHTML}

            <div class="header">
                <h1>${especialidadeEsc} - ${deckNomeEsc}</h1>
                <p>${deck.flashcards.length} flashcard${deck.flashcards.length !== 1 ? 's' : ''} | ${newCards.length} novo${newCards.length !== 1 ? 's' : ''} | ${modifiedCards.length} modificado${modifiedCards.length !== 1 ? 's' : ''} | ${deletedCards.length} deletado${deletedCards.length !== 1 ? 's' : ''}</p>
            </div>
            ${cardsHTML}
            <div class="footer">
                <p>Flashcards Medicina Editor - PDF de Modificações</p>
            </div>
        </body>
        </html>
    `;
}

// POST /api/decks/:id/clear-modifications
exports.clearModifications = async (req, res) => {
    try {
        const { id } = req.params;
        const summary = await loadSummary();

        let deckData = null;
        let assuntoNome = null;

        // Encontra o deck
        for (const disciplina of summary.disciplinas) {
            for (const assunto of disciplina.assuntos) {
                const deck = assunto.decks.find(d => d.id === id);
                if (deck) {
                    deckData = deck;
                    assuntoNome = assunto.nome;
                    break;
                }
            }
            if (deckData) break;
        }

        if (!deckData) {
            return res.status(404).json({
                success: false,
                error: 'Deck não encontrado'
            });
        }

        // Limpa flags de novos
        deckData.flashcards.forEach(card => {
            if (deckData.newCards && deckData.newCards.includes(card.id)) {
                card.isNew = false;
            }
        });

        // Remove permanentemente cards deletados (hard delete)
        deckData.flashcards = deckData.flashcards.filter(c => !c.deleted);

        // Renumera cards
        deckData.flashcards.forEach((card, idx) => {
            card.ordem = idx + 1;
        });

        // Limpa arrays de rastreamento
        deckData.lastModifiedCards = [];
        deckData.newCards = [];
        deckData.deletedCards = [];
        deckData.lastChangeTimestamp = null;
        deckData.lastModifiedTimestamp = null;
        deckData.numCards = deckData.flashcards.length;

        await saveSummary(summary);
        await syncFlashcardToFile(assuntoNome, deckData.nome, deckData.flashcards);

        await logger.log('modifications_cleared', {
            deckId: id,
            deckName: deckData.nome
        });

        console.log(`✓ Modificações limpas do deck ${deckData.nome}`);

        res.json({
            success: true,
            message: 'Modificações limpas com sucesso'
        });
    } catch (error) {
        console.error('Erro ao limpar modificações:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
};
