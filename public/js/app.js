/**
 * Frontend JavaScript - Flashcards Medicina Editor
 * Comunicação com API e gerenciamento de UI
 *
 * ╔══════════════════════════════════════════════════════════════╗
 * ║  VERSÃO: 2.5.5                                               ║
 * ║  ÚLTIMA ATUALIZAÇÃO: 2026-02-06 às 13:15 (UTC-3)             ║
 * ║  MUDANÇAS: Correção - Botão Regenerar PDF agora aparece     ║
 * ║            corretamente com histórico acumulado              ║
 * ╚══════════════════════════════════════════════════════════════╝
 */

const APP_VERSION = '2.5.5';
const APP_UPDATE_DATE = '2026-02-06 13:15';
const APP_UPDATE_NOTES = 'Correção: Botão Regenerar PDF aparece com histórico acumulado';

const UPDATE_STATUS_LABELS = {
    ATUALIZADO: '✅ Atualizado',
    DESATUALIZADO: '⚠️ Desatualizado',
    EM_ATUALIZACAO: '🟡 Em atualização'
};

const UPDATE_STATUS_OPTIONS = {
    flashcards: ['ATUALIZADO', 'DESATUALIZADO', 'EM_ATUALIZACAO'],
    pdf: ['ATUALIZADO', 'DESATUALIZADO', 'EM_ATUALIZACAO'],
    app: ['ATUALIZADO', 'DESATUALIZADO'],
    platform: ['ATUALIZADO', 'DESATUALIZADO']
};

// Estado da aplicação
const appState = {
    specialties: [],
    currentDeck: null,
    editedCards: new Set(), // Cards salvos no servidor
    pendingEdits: new Map(), // Cards editados mas não salvos no servidor
    stagedEdits: new Map(), // Cards editados salvos localmente (ainda não persistidos)
    isLoading: false,
    // Novos campos de rastreamento
    newCards: new Set(),      // IDs de cards novos (já salvos)
    deletedCards: new Set(),  // IDs de cards deletados (já salvos)
    // Pendências de adição e deleção
    pendingAdditions: [],     // Array de novos cards ainda não salvos
    pendingDeletions: new Set(), // IDs de cards marcados para deletar (não salvos)
    stagedAdditions: [],      // Array de novos cards salvos localmente (ainda não persistidos)
    stagedAdditionsIds: new Set(), // IDs dos cards novos salvos localmente
    stagedDeletions: new Set(), // IDs de cards deletados salvos localmente
    // Rastreamento de reordenação local
    hasLocalReorder: false,           // Flag: há reordenação local desde o último Finalizar Altera��es
    hasPendingReorder: false,         // Flag: há reordenação pendente (não salva localmente)?
    hasStagedReorder: false,          // Flag: há reordenação salva localmente?
    originalFlashcardsOrder: null,    // Backup da ordem original (antes da primeira reordenação)
    reorderedCardIds: new Set(),      // IDs de cards salvos que foram reordenados localmente
    reorderedCardsPositions: new Map(), // cardId -> {original: X, current: Y} para exibir badge
    // Armazenamento temporário de imagens (para novos cards antes de salvar)
    tempImages: new Map()  // cardId -> { pergunta: [File], resposta: [File] }
};

// ============ INICIALIZAÇÃO ============

document.addEventListener('DOMContentLoaded', async () => {
    // Log de versão no console
    console.log('%c╔══════════════════════════════════════════════════════════════╗', 'color: #667eea; font-weight: bold');
    console.log('%c║  Flashcards Medicina Editor                                  ║', 'color: #667eea; font-weight: bold');
    console.log(`%c║  Versão: ${APP_VERSION.padEnd(51)} ║`, 'color: #667eea; font-weight: bold');
    console.log(`%c║  Atualizado: ${APP_UPDATE_DATE.padEnd(46)} ║`, 'color: #667eea; font-weight: bold');
    console.log(`%c║  ${APP_UPDATE_NOTES.padEnd(58)} ║`, 'color: #667eea; font-weight: bold');
    console.log('%c╚══════════════════════════════════════════════════════════════╝', 'color: #667eea; font-weight: bold');

    await loadSpecialties();
    setupSearch();
    updateEditedCount();

    // Adiciona indicador de versão na UI
    addVersionIndicator();
});

// Aviso ao sair se houver mudanças pendentes
window.addEventListener('beforeunload', (e) => {
    const hasPending = appState.pendingEdits.size > 0 ||
                       appState.pendingAdditions.length > 0 ||
                       appState.pendingDeletions.size > 0 ||
                       appState.hasPendingReorder ||
                       appState.stagedEdits.size > 0 ||
                       appState.stagedAdditions.length > 0 ||
                       appState.stagedDeletions.size > 0 ||
                       appState.hasStagedReorder;
    if (hasPending) {
        e.preventDefault();
        e.returnValue = '';
        return '';
    }
});

// ============ API CLIENT ============

const API_BASE = '/api';

async function apiCall(endpoint, options = {}) {
    try {
        const response = await fetch(`${API_BASE}${endpoint}`, {
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            },
            ...options
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || 'Erro na requisição');
        }

        return data;
    } catch (error) {
        console.error('API Error:', error);
        showToast(error.message, 'error');
        throw error;
    }
}

// ============ ESPECIALIDADES & NAVEGAÇÃO ============

async function loadSpecialties() {
    const nav = document.getElementById('navigation');
    nav.innerHTML = '<div class="loading">Carregando especialidades...</div>';

    try {
        const result = await apiCall('/specialties');
        appState.specialties = result.data;

        renderNavigation(result.data);
    } catch (error) {
        nav.innerHTML = '<div class="loading">Erro ao carregar especialidades</div>';
    }
}

function renderNavigation(specialties) {
    const nav = document.getElementById('navigation');
    nav.innerHTML = '';

    specialties.forEach(specialty => {
        const specialtyDiv = document.createElement('div');
        specialtyDiv.className = 'specialty';
        specialtyDiv.dataset.specialtyId = specialty.id;

        const header = document.createElement('div');
        header.className = 'specialty-header';
        header.innerHTML = `
            <span class="specialty-name" onclick="toggleSpecialty('${specialty.id}')">
                ${specialty.nome}
                <span class="specialty-count">(${specialty.numDecks})</span>
            </span>
            <div style="display: flex; gap: 5px; align-items: center;">
                <button
                    class="btn-icon-small"
                    onclick="event.stopPropagation(); exportSpecialtyPDF('${specialty.id}')"
                    title="Exportar especialidade (PDF sem imagens)"
                    style="padding: 2px 6px; font-size: 12px; background: none; border: none; cursor: pointer; color: #667eea;"
                >
                    📄
                </button>
                <button
                    class="btn-icon-small"
                    onclick="event.stopPropagation(); confirmDeleteSpecialty('${specialty.id}', '${specialty.nome.replace(/'/g, "\'")}', ${specialty.numDecks})"
                    title="Deletar especialidade"
                    style="padding: 2px 6px; font-size: 12px; background: none; border: none; cursor: pointer; color: #dc3545;"
                >
                    🗑️
                </button>
                <span class="specialty-toggle" onclick="toggleSpecialty('${specialty.id}')">▼</span>
            </div>
        `;

        const decksList = document.createElement('div');
        decksList.className = 'decks-list';
        decksList.id = `decks-${specialty.id}`;

        specialtyDiv.appendChild(header);
        specialtyDiv.appendChild(decksList);
        nav.appendChild(specialtyDiv);

        // Carrega decks ao expandir
        loadDecksForSpecialty(specialty.id);
    });
}

async function loadDecksForSpecialty(specialtyId) {
    try {
        const result = await apiCall(`/specialties/${specialtyId}`);
        const specialty = result.data;

        const decksList = document.getElementById(`decks-${specialtyId}`);
        decksList.innerHTML = '';

        specialty.decks.forEach(deck => {
            const deckItem = document.createElement('div');
            deckItem.className = 'deck-item';
            deckItem.dataset.deckId = deck.id;
            deckItem.innerHTML = `
                <div class="deck-name">${deck.nome}</div>
                <div class="deck-count">${deck.numCards} flashcard${deck.numCards !== 1 ? 's' : ''}</div>
            `;
            deckItem.onclick = (e) => {
                e.stopPropagation();
                loadDeck(deck.id, specialty);
            };
            decksList.appendChild(deckItem);
        });
    } catch (error) {
        console.error('Erro ao carregar decks:', error);
    }
}

function toggleSpecialty(specialtyId) {
    const header = document.querySelector(`.specialty[data-specialty-id="${specialtyId}"] .specialty-header`);
    const decksList = document.getElementById(`decks-${specialtyId}`);

    header.classList.toggle('expanded');
    decksList.classList.toggle('expanded');
}

// ============ CARREGAR DECK ============

async function loadDeck(deckId, specialty) {
    const mainContent = document.getElementById('main-content');

    // Verifica se há alterações locais antes de trocar de deck
    const totalPending = appState.pendingEdits.size +
                         appState.pendingAdditions.length +
                         appState.pendingDeletions.size +
                         (appState.hasPendingReorder ? 1 : 0);
    const totalStaged = appState.stagedEdits.size +
                        appState.stagedAdditions.length +
                        appState.stagedDeletions.size +
                        (appState.hasStagedReorder ? 1 : 0);
    const totalLocal = totalPending + totalStaged;
    if (totalLocal > 0) {
        const confirm = window.confirm(
            `Você tem ${totalLocal} alteração(ões) local(is). Ao trocar de deck, você perderá essas mudanças. Deseja continuar?`
        );
        if (!confirm) {
            return;
        }
        // Limpa todas as alterações locais se usuário confirmar
        appState.pendingEdits.clear();
        appState.pendingAdditions = [];
        appState.pendingDeletions.clear();
        appState.stagedEdits.clear();
        appState.stagedAdditions = [];
        appState.stagedAdditionsIds.clear();
        appState.stagedDeletions.clear();
        appState.hasPendingReorder = false;
        appState.hasStagedReorder = false;
        appState.hasLocalReorder = false;
        appState.originalFlashcardsOrder = null;
        appState.reorderedCardIds.clear();
        appState.reorderedCardsPositions.clear();
    }

    // Atualiza UI da sidebar
    document.querySelectorAll('.deck-item').forEach(item => {
        item.classList.remove('active');
    });
    const activeDeck = document.querySelector(`[data-deck-id="${deckId}"]`);
    if (activeDeck) {
        activeDeck.classList.add('active');
    }

    // Carrega flashcards do deck
    try {
        const result = await apiCall(`/decks/${deckId}/flashcards`);
        const { flashcards, deckName, specialtyName, disciplinaName, lastModifiedCards, lastModifiedTimestamp, newCards, deletedCards, lastChangeTimestamp } = result.data;

        // Normaliza arrays de imagens (alguns decks podem vir como string)
        const normalizedFlashcards = (flashcards || []).map(card => normalizeCardImages(card));

        appState.currentDeck = {
            id: deckId,
            specialty,
            flashcards: normalizedFlashcards,
            deckName,
            lastModifiedCards: lastModifiedCards || [],
            lastModifiedTimestamp: lastModifiedTimestamp || null,
            newCards: newCards || [],
            deletedCards: deletedCards || []
        };

        // Popula sets de rastreamento
        appState.newCards = new Set(newCards || []);
        appState.deletedCards = new Set(deletedCards || []);
        appState.editedCards = new Set(lastModifiedCards || []);

        renderDeck(specialtyName, deckName, disciplinaName, normalizedFlashcards);
    } catch (error) {
        mainContent.innerHTML = `
            <div class="empty-state">
                <div class="empty-state-icon">❌</div>
                <h2>Erro ao carregar deck</h2>
                <p>${error.message}</p>
            </div>
        `;
    }
}

function renderDeck(specialtyName, deckName, disciplinaName, flashcards) {
    const mainContent = document.getElementById('main-content');
    mainContent.innerHTML = '';

    // Header
    const header = document.createElement('div');
    header.className = 'content-header';
    header.innerHTML = `
        <h2>${specialtyName} - ${deckName}</h2>
        <div class="breadcrumb">
            ${disciplinaName} › ${specialtyName} › ${deckName} › ${flashcards.length} flashcard${flashcards.length !== 1 ? 's' : ''}
        </div>
    `;
    mainContent.appendChild(header);

    // Deck section
    const deckSection = document.createElement('div');
    deckSection.className = 'deck-section';

    const deckHeader = document.createElement('div');
    deckHeader.className = 'deck-header';
    deckHeader.innerHTML = `
        <div>
            <h3>${specialtyName} › ${deckName} › ${flashcards.length} flashcard${flashcards.length !== 1 ? 's' : ''}</h3>
            <div id="pending-edits-badge" style="display: none; margin-top: 8px; background: rgba(255,255,255,0.2); padding: 6px 12px; border-radius: 6px; font-size: 0.9em;">
                ⚠️ <span id="pending-count">0</span> alteraç<span id="pending-plural">ões</span> não salva<span id="pending-plural2">s</span>
            </div>
        </div>
        <div style="display: flex; gap: 10px; flex-wrap: wrap;">
            <button id="save-pending-btn" class="btn btn-success" onclick="savePendingEdits()" style="display: none;">
                💾 Salvar <span id="save-count">0</span> Alteraç<span id="save-plural">ões</span>
            </button>
            <button id="cancel-pending-btn" class="btn btn-secondary" onclick="cancelPendingEdits()" style="display: none;">
                ↩️ Cancelar Tudo
            </button>
            <button id="finalize-changes-btn" class="btn btn-success" onclick="finalizeChanges()" style="display: none;">
                ✅ Finalizar Alterações
            </button>
            <button id="clear-mods-btn" class="btn btn-warning" onclick="clearAllModifications()" style="display: ${(appState.newCards.size + appState.deletedCards.size + appState.editedCards.size) > 0 ? 'inline-block' : 'none'};">
                🧹 Limpar Modificações
            </button>
            <button id="regenerate-pdf-btn" class="btn btn-primary" onclick="regenerateLastPDF()" style="display: none;" title="Regenera o PDF com as últimas modificações salvas">
                🔄 Regenerar Último PDF
            </button>
            <button class="btn btn-primary" onclick="exportDeckPDF()">
                📄 Exportar Deck
            </button>
            <button class="btn btn-danger" onclick="confirmDeleteDeck()">
                🗑️ Deletar Deck
            </button>
        </div>
    `;

    const flashcardsContainer = document.createElement('div');
    flashcardsContainer.className = 'flashcards-container';

    const totalCards = flashcards.length;

    // Adiciona botão "+" ANTES do primeiro card
    if (flashcards.length > 0) {
        flashcardsContainer.appendChild(createAddCardButton(1, 'no início'));
    }

    // Para cada card, adiciona o card E o botão "+" seguinte
    flashcards.forEach((card, index) => {
        // Adiciona o card
        flashcardsContainer.appendChild(createFlashcardElement(card, totalCards));

        // Adiciona botão "+" APÓS este card
        const nextPosition = card.ordem + 1;
        const label = index === flashcards.length - 1
            ? 'no final'
            : `entre #${card.ordem} e #${nextPosition}`;
        flashcardsContainer.appendChild(createAddCardButton(nextPosition, label));
    });

    // Se não há cards, só mostra botão de adicionar
    if (flashcards.length === 0) {
        flashcardsContainer.appendChild(createAddCardButton(1, 'primeiro card'));
    }

    deckSection.appendChild(deckHeader);
    deckSection.appendChild(flashcardsContainer);
    mainContent.appendChild(deckSection);

    // Atualiza contadores
    updatePendingCount();
    updateRegenerateButton();

    // NOVO: Processa imagens temporárias (converte Files para data URLs)
    processTempImagesInRenderedCards();

    // Scroll to top
    mainContent.scrollTop = 0;
}

// ============ CRIAR ELEMENTO DE FLASHCARD ============

function createFlashcardElement(card, totalCards) {
    const cardDiv = document.createElement('div');
    cardDiv.className = 'flashcard';
    cardDiv.id = `card-${card.id}`;
    cardDiv.draggable = true;
    cardDiv.dataset.cardId = card.id;
    cardDiv.dataset.ordem = card.ordem;

    // Aplica classes baseado no estado
    // Cards pendentes de adição (ainda não salvos)
    if (card.isPending) {
        cardDiv.classList.add('pending', 'new-card');
        cardDiv.title = 'Card pendente - reordenação local (não salvo no servidor)';
    }
    // Cards pendentes de deleção
    else if (appState.pendingDeletions.has(card.id)) {
        cardDiv.classList.add('pending', 'deleted');
    }
    // Cards pendentes de edição
    else if (appState.pendingEdits.has(card.id)) {
        cardDiv.classList.add('pending');
    }
    // Cards deletados salvos localmente
    else if (appState.stagedDeletions.has(card.id)) {
        cardDiv.classList.add('deleted');
    }
    // Cards editados salvos localmente
    else if (appState.stagedEdits.has(card.id)) {
        cardDiv.classList.add('edited');
    }

    // Aplica classe para cards deletados (salvos no servidor)
    if (card.deleted && !appState.pendingDeletions.has(card.id) && !appState.stagedDeletions.has(card.id)) {
        cardDiv.classList.add('deleted');
    }

    // Aplica classe para cards novos (salvos localmente)
    if (card.isNew && appState.stagedAdditionsIds.has(card.id) && !card.isPending) {
        cardDiv.classList.add('new-card');
    }

    // Gera HTML das imagens da pergunta
    let imagensPerguntaHTML = '';
    const hasPerguntaImages = (card.imagensPathPergunta && card.imagensPathPergunta.length > 0) ||
                              (card._tempImages && card._tempImages.pergunta && card._tempImages.pergunta.length > 0);

    if (hasPerguntaImages) {
        imagensPerguntaHTML = '<div class="images">';

        // Imagens salvas no servidor
        if (card.imagensPathPergunta && card.imagensPathPergunta.length > 0) {
            card.imagensPathPergunta.forEach(imgPath => {
                imagensPerguntaHTML += `
                    <div class="image-container">
                        <img src="/${imgPath}" alt="Imagem da pergunta" loading="lazy">
                    </div>
                `;
            });
        }

        // NOVO: Imagens temporárias (ainda não salvas)
        if (card._tempImages && card._tempImages.pergunta && card._tempImages.pergunta.length > 0) {
            card._tempImages.pergunta.forEach((file, index) => {
                imagensPerguntaHTML += `
                    <div class="image-container temp-image" id="temp-img-pergunta-${card.id}-${index}">
                        <div class="temp-badge">📎 Temporária</div>
                        <img src="#" alt="${file.name}" loading="lazy" data-temp-file="${index}">
                        <div class="temp-image-overlay">
                            <span class="temp-image-name">${file.name}</span>
                            <button class="btn btn-danger btn-sm" onclick="removeTempImageFromCard('${card.id}', 'pergunta', ${index})">
                                🗑️ Remover
                            </button>
                        </div>
                    </div>
                `;
            });
        }

        imagensPerguntaHTML += '</div>';
    }

    // Gera HTML das imagens da resposta
    let imagensRespostaHTML = '';
    const hasRespostaImages = (card.imagensPathResposta && card.imagensPathResposta.length > 0) ||
                              (card._tempImages && card._tempImages.resposta && card._tempImages.resposta.length > 0);

    if (hasRespostaImages) {
        imagensRespostaHTML = '<div class="images">';

        // Imagens salvas no servidor
        if (card.imagensPathResposta && card.imagensPathResposta.length > 0) {
            card.imagensPathResposta.forEach(imgPath => {
                imagensRespostaHTML += `
                    <div class="image-container">
                        <img src="/${imgPath}" alt="Imagem da resposta" loading="lazy">
                    </div>
                `;
            });
        }

        // NOVO: Imagens temporárias (ainda não salvas)
        if (card._tempImages && card._tempImages.resposta && card._tempImages.resposta.length > 0) {
            card._tempImages.resposta.forEach((file, index) => {
                imagensRespostaHTML += `
                    <div class="image-container temp-image" id="temp-img-resposta-${card.id}-${index}">
                        <div class="temp-badge">📎 Temporária</div>
                        <img src="#" alt="${file.name}" loading="lazy" data-temp-file="${index}">
                        <div class="temp-image-overlay">
                            <span class="temp-image-name">${file.name}</span>
                            <button class="btn btn-danger btn-sm" onclick="removeTempImageFromCard('${card.id}', 'resposta', ${index})">
                                🗑️ Remover
                            </button>
                        </div>
                    </div>
                `;
            });
        }

        imagensRespostaHTML += '</div>';
    }

    // Define badges baseado no estado
    let badgeHTML = '';

    // Badges de status principal
    if (appState.pendingDeletions.has(card.id) || appState.stagedDeletions.has(card.id) || card.deleted) {
        badgeHTML += '<span class="deleted-badge">🔴 DELETADO</span>';
    }

    if (card.isPending) {
        badgeHTML += '<span class="new-badge">🟢 NOVO</span>';
    } else if (card.isNew && appState.stagedAdditionsIds.has(card.id)) {
        badgeHTML += '<span class="new-badge">🟢 NOVO</span>';
    }

    // Badge de pendência/local
    if (card.isPending || appState.pendingEdits.has(card.id) || appState.pendingDeletions.has(card.id)) {
        badgeHTML += '<span class="pending-badge">🔵 Não Salvo</span>';
    } else if (appState.stagedEdits.has(card.id) || appState.stagedAdditionsIds.has(card.id) || appState.stagedDeletions.has(card.id)) {
        badgeHTML += '<span class="edited-badge">🟡 Salvo Localmente</span>';
    } else if (appState.editedCards.has(card.id)) {
        badgeHTML += '<span class="edited-badge">🟡 Salvo no Servidor</span>';
    }

    // Badge de REORDENAÇÃO (mostra posição original → nova) (mostra posição original → nova)
    if (appState.reorderedCardsPositions.has(card.id)) {
        const posInfo = appState.reorderedCardsPositions.get(card.id);
        console.log(`🎨 Renderizando badge de reordenação para card ${card.id}:`, posInfo);
        badgeHTML += `<span class="reordered-badge">📍 Reordenado: ${posInfo.original} → ${posInfo.current}</span>`;
        cardDiv.classList.add('reordered');
    } else {
        // Log para debugar quando NÃO está no Map
        if (card.id && !card.id.startsWith('temp_')) {
            console.log(`ℹ️ Card ${card.id} NÃO está em reorderedCardsPositions`);
        }
    }

    cardDiv.innerHTML = `
        <div class="flashcard-header drag-handle">
            <div>
                ${badgeHTML}
                <span class="flashcard-number">Card #${card.ordem}</span>
                <span class="drag-indicator">⋮⋮</span>
            </div>
            <div class="flashcard-actions">
                <button class="btn btn-small btn-primary" onclick="editCard('${card.id}')">
                    ✏️ Editar
                </button>
                <button class="btn btn-small btn-danger" onclick="deleteCard('${card.id}', ${card.ordem})">
                    🗑️ Deletar
                </button>
            </div>
        </div>

        <div class="question">
            <div class="qa-label-row">
                <span class="question-label">❓ Pergunta</span>
                <button class="btn btn-small btn-secondary copy-text-btn" onclick="copyCardText('${card.id}', 'pergunta')" type="button">
                    Copiar
                </button>
            </div>
            <div class="view-area" id="view-question-${card.id}">
                <div class="question-content">${formatText(card.pergunta)}</div>
                ${imagensPerguntaHTML}
            </div>
            <div class="editable-area" id="edit-question-${card.id}">
                <textarea id="textarea-question-${card.id}">${card.pergunta}</textarea>
            </div>
        </div>

        <div class="answer">
            <div class="qa-label-row">
                <span class="answer-label">✅ Resposta</span>
                <button class="btn btn-small btn-secondary copy-text-btn" onclick="copyCardText('${card.id}', 'resposta')" type="button">
                    Copiar
                </button>
            </div>
            <div class="view-area" id="view-answer-${card.id}">
                <div class="answer-content">${formatText(card.resposta)}</div>
                ${imagensRespostaHTML}
            </div>
            <div class="editable-area" id="edit-answer-${card.id}">
                <textarea id="textarea-answer-${card.id}">${card.resposta}</textarea>
            </div>
        </div>

        <div class="edit-actions" id="edit-actions-${card.id}" style="display: none; margin-top: 15px;">
            <button class="btn btn-success" onclick="saveCard('${card.id}')">
                ✓ Salvar
            </button>
            <button class="btn btn-secondary" onclick="cancelEdit('${card.id}')">
                ✗ Cancelar
            </button>
        </div>

        <div class="image-management" id="image-management-${card.id}" style="display: none;">
            <div class="image-section">
                <h4>🖼️ Imagens da Pergunta</h4>
                <div id="images-pergunta-${card.id}" class="images-list">
                    ${renderImagesList(card.id, card.imagensLocaisPergunta || [], 'pergunta')}
                </div>
                <button class="btn btn-small btn-primary" onclick="uploadImage('${card.id}', 'pergunta')">
                    ➕ Adicionar Imagem à Pergunta
                </button>
            </div>

            <div class="image-section" style="margin-top: 20px;">
                <h4>🖼️ Imagens da Resposta</h4>
                <div id="images-resposta-${card.id}" class="images-list">
                    ${renderImagesList(card.id, card.imagensLocaisResposta || [], 'resposta')}
                </div>
                <button class="btn btn-small btn-primary" onclick="uploadImage('${card.id}', 'resposta')">
                    ➕ Adicionar Imagem à Resposta
                </button>
            </div>
        </div>
    `;

    // Add drag event listeners
    setupDragAndDrop(cardDiv);

    // Adiciona overlay com X para cards deletados ou pendentes de deleção
    if (card.deleted || appState.pendingDeletions.has(card.id) || appState.stagedDeletions.has(card.id)) {
        const overlay = document.createElement('div');
        overlay.className = 'deleted-overlay';
        overlay.innerHTML = '<div class="deleted-x">✕</div>';
        cardDiv.appendChild(overlay);
    }

    return cardDiv;
}

function formatText(text) {
    if (!text) return '';
    return text.replace(/\n/g, '<br>');

}

function getCardCopyText(cardId, type) {
    const field = type === 'pergunta' ? 'pergunta' : 'resposta';
    const textareaId = field === 'pergunta'
        ? `textarea-question-${cardId}`
        : `textarea-answer-${cardId}`;

    const textarea = document.getElementById(textareaId);
    if (textarea) {
        return textarea.value || '';
    }

    const card = appState.currentDeck?.flashcards.find(c => c.id === cardId);
    if (!card) return '';

    return card[field] || '';
}

async function copyCardText(cardId, type) {
    const text = getCardCopyText(cardId, type).trim();
    const label = type === 'pergunta' ? 'pergunta' : 'resposta';

    if (!text) {
        showToast(`Nada para copiar na ${label}`, 'info');
        return;
    }

    try {
        if (navigator.clipboard && window.isSecureContext) {
            await navigator.clipboard.writeText(text);
        } else {
            const temp = document.createElement('textarea');
            temp.value = text;
            temp.setAttribute('readonly', '');
            temp.style.position = 'fixed';
            temp.style.left = '-9999px';
            document.body.appendChild(temp);
            temp.select();

            const copied = document.execCommand('copy');
            document.body.removeChild(temp);

            if (!copied) {
                throw new Error('Falha ao copiar texto');
            }
        }

        showToast(`${label.charAt(0).toUpperCase() + label.slice(1)} copiada com sucesso!`, 'success');
    } catch (error) {
        showToast(`Erro ao copiar ${label}: ${error.message}`, 'error');
    }
}

/**
 * Cria botão "+" para adicionar card em posição específica
 * @param {number} position - Posição onde o card será inserido (1-indexed)
 * @param {string} label - Descrição da posição para tooltip
 * @returns {HTMLElement} Elemento do botão
 */
function createAddCardButton(position, label) {
    const container = document.createElement('div');
    container.className = 'add-card-position';
    container.dataset.position = position;

    container.innerHTML = `
        <div class="position-tooltip">Adicionar card ${label}</div>
        <button class="add-card-btn" onclick="showAddCardModalAtPosition(${position})"
                title="Adicionar card na posição ${position}">
        </button>
    `;

    return container;
}

function renderImagesList(cardId, images, type) {
    if (!images || images.length === 0) {
        return '<p style="color: #666; font-size: 0.9em;">Nenhuma imagem</p>';
    }

    // Encontra o card atual para pegar caminhos
    const card = appState.currentDeck?.flashcards.find(c => c.id === cardId);
    if (!card) return '';

    const imagePaths = type === 'pergunta'
        ? card.imagensPathPergunta || []
        : card.imagensPathResposta || [];

    return images.map((img, index) => {
        const imgPath = imagePaths[index] || '';
        return `
            <div class="image-item" id="image-${cardId}-${type}-${index}">
                <div class="image-preview">
                    <img src="/${imgPath}" alt="${img}" onerror="this.src='data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%22100%22 height=%22100%22><text x=%2250%%22 y=%2250%%22 text-anchor=%22middle%22 dy=%22.3em%22>?</text></svg>'">
                </div>
                <div class="image-info">
                    <span class="image-name">${img}</span>
                    <button class="btn btn-small btn-danger" onclick="deleteImage('${cardId}', '${type}', ${index}, '${img}')">
                        🗑️ Deletar
                    </button>
                </div>
            </div>
        `;
    }).join('');
}

// ============ GERENCIAMENTO DE IMAGENS ============

async function uploadImage(cardId, type) {
    // Cria input de arquivo temporário
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/png, image/jpeg, image/jpg, image/gif';

    input.onchange = async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        // Valida tamanho (5MB)
        if (file.size > 5 * 1024 * 1024) {
            showToast('Imagem muito grande! Máximo 5MB', 'error');
            return;
        }

        // Valida tipo
        const allowedTypes = ['image/png', 'image/jpeg', 'image/jpg', 'image/gif'];
        if (!allowedTypes.includes(file.type)) {
            showToast('Tipo de arquivo não permitido! Use PNG, JPG ou GIF', 'error');
            return;
        }

        try {
            showToast('Fazendo upload da imagem...', 'info');

            // Cria FormData
            const formData = new FormData();
            formData.append('image', file);
            formData.append('type', type);

            // Faz upload
            const response = await fetch(`${API_BASE}/flashcards/${cardId}/upload-image`, {
                method: 'POST',
                body: formData
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || 'Erro ao fazer upload');
            }

            showToast('✅ Imagem adicionada com sucesso!', 'success');

            // MUDANÇA: Em vez de recarregar o deck inteiro,
            // atualiza apenas a lista de imagens do card específico
            await refreshCardImages(cardId);

        } catch (error) {
            console.error('Erro ao fazer upload:', error);
            showToast(error.message, 'error');
        }
    };

    // Dispara o seletor de arquivos
    input.click();
}

/**
 * Atualiza apenas as imagens de um card específico sem recarregar o deck
 * Isso evita perder alterações pendentes
 */
async function refreshCardImages(cardId) {
    try {
        // Busca apenas os dados atualizados do card
        const response = await fetch(`${API_BASE}/flashcards/${cardId}`);
        const data = await response.json();

        if (!data.success) {
            throw new Error('Erro ao atualizar imagens');
        }

        const card = data.data;

        // Atualiza apenas as listas de imagens na UI
        const imagesPerguntaContainer = document.getElementById(`images-pergunta-${cardId}`);
        const imagesRespostaContainer = document.getElementById(`images-resposta-${cardId}`);

        if (imagesPerguntaContainer) {
            imagesPerguntaContainer.innerHTML = renderImagesList(
                cardId,
                card.imagensLocaisPergunta || [],
                'pergunta'
            );
        }

        if (imagesRespostaContainer) {
            imagesRespostaContainer.innerHTML = renderImagesList(
                cardId,
                card.imagensLocaisResposta || [],
                'resposta'
            );
        }

        // Atualiza o card no appState local (se existir)
        const localCard = appState.currentDeck?.flashcards.find(c => c.id === cardId);
        if (localCard) {
            localCard.imagensLocaisPergunta = card.imagensLocaisPergunta;
            localCard.imagensLocaisResposta = card.imagensLocaisResposta;
            localCard.imagensPathPergunta = card.imagensPathPergunta;
            localCard.imagensPathResposta = card.imagensPathResposta;
        }

    } catch (error) {
        console.error('Erro ao atualizar imagens:', error);
        // Em caso de erro, recarrega o deck como fallback
        await loadDeck(appState.currentDeck.id);
    }
}

/**
 * Renderiza a lista de imagens de um card
 */
function renderImagesList(cardId, images, type) {
    if (!images) {
        images = [];
    }
    if (!Array.isArray(images)) {
        images = typeof images === 'string' ? [images] : [];
    }
    if (images.length === 0) {
        return '<p style="color: #999; font-size: 14px;">Nenhuma imagem</p>';
    }

    return images.map((img, index) => `
        <div class="image-item">
            <span>${img}</span>
            <button class="btn btn-danger btn-sm"
                    onclick="deleteImage('${cardId}', '${type}', ${index}, '${img}')">
                🗑️ Deletar
            </button>
        </div>
    `).join('');
}

async function deleteImage(cardId, type, index, imageName) {
    if (!confirm(`Deletar imagem "${imageName}"?`)) {
        return;
    }

    try {
        showToast('Deletando imagem...', 'info');

        const response = await fetch(`${API_BASE}/flashcards/${cardId}/delete-image`, {
            method: 'DELETE',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ type, imageIndex: index })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || 'Erro ao deletar imagem');
        }

        showToast('✅ Imagem deletada com sucesso!', 'success');

        // Atualiza apenas as imagens do card
        await refreshCardImages(cardId);

    } catch (error) {
        console.error('Erro ao deletar imagem:', error);
        showToast(error.message, 'error');
    }
}

// ============ IMAGENS TEMPORÁRIAS (PARA NOVOS CARDS) ============

/**
 * Adiciona uma imagem temporária a um novo card (antes de salvar)
 */
function addTempImage(cardId, type) {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/png, image/jpeg, image/jpg, image/gif';

    input.onchange = (e) => {
        const file = e.target.files[0];
        if (!file) return;

        // Validação de tamanho e tipo
        if (file.size > 5 * 1024 * 1024) {
            showToast('Imagem muito grande! Máximo 5MB', 'error');
            return;
        }

        const allowedTypes = ['image/png', 'image/jpeg', 'image/jpg', 'image/gif'];
        if (!allowedTypes.includes(file.type)) {
            showToast('Tipo de arquivo não permitido! Use PNG, JPG ou GIF', 'error');
            return;
        }

        // Adiciona à lista temporária
        if (!appState.tempImages.has(cardId)) {
            appState.tempImages.set(cardId, { pergunta: [], resposta: [] });
        }

        const tempImages = appState.tempImages.get(cardId);
        tempImages[type].push(file);

        // Renderiza preview
        renderTempImagePreview(cardId, file, type, tempImages[type].length - 1);

        showToast('Imagem adicionada (será salva junto com o card)', 'success');
    };

    input.click();
}

/**
 * Renderiza preview de imagem temporária
 */
function renderTempImagePreview(cardId, file, type, index) {
    const container = document.getElementById(`new-card-images-${type}`);
    if (!container) return;

    // Cria preview com FileReader
    const reader = new FileReader();
    reader.onload = (e) => {
        const preview = document.createElement('div');
        preview.className = 'temp-image-preview';
        preview.style.cssText = 'display: flex; align-items: center; gap: 10px; margin-bottom: 8px; padding: 8px; background: #f5f5f5; border-radius: 4px;';
        preview.innerHTML = `
            <img src="${e.target.result}" alt="${file.name}"
                 style="max-width: 60px; max-height: 60px; border-radius: 4px; object-fit: cover;">
            <span style="flex: 1; font-size: 13px; color: #555;">${file.name}</span>
            <button class="btn btn-danger btn-sm"
                    onclick="removeTempImage('${cardId}', '${type}', ${index})"
                    type="button">
                🗑️
            </button>
        `;
        container.appendChild(preview);
    };
    reader.readAsDataURL(file);
}

/**
 * Remove uma imagem temporária
 */
function removeTempImage(cardId, type, index) {
    const tempImages = appState.tempImages.get(cardId);
    if (!tempImages) return;

    // Remove do array
    tempImages[type].splice(index, 1);

    // Re-renderiza todos os previews
    const container = document.getElementById(`new-card-images-${type}`);
    if (container) {
        container.innerHTML = '';
        tempImages[type].forEach((file, idx) => {
            renderTempImagePreview(cardId, file, type, idx);
        });
    }

    showToast('Imagem removida', 'info');
}

/**
 * Limpa imagens temporárias de um card
 */
function clearTempImages(cardId) {
    appState.tempImages.delete(cardId);
}

/**
 * Remove uma imagem temporária de um card já renderizado
 */
function removeTempImageFromCard(cardId, type, index) {
    console.log(`🗑️ Removendo imagem temporária: card=${cardId}, type=${type}, index=${index}`);

    // Encontra o card no estado
    const card = appState.currentDeck.flashcards.find(c => c.id === cardId);
    if (!card || !card._tempImages || !card._tempImages[type]) {
        console.warn('Card ou imagens temporárias não encontradas');
        return;
    }

    // Confirma remoção
    const file = card._tempImages[type][index];
    if (!confirm(`Remover imagem temporária "${file.name}"?`)) {
        return;
    }

    // Remove do array
    card._tempImages[type].splice(index, 1);

    // Se não há mais imagens desse tipo, limpa o array
    if (card._tempImages[type].length === 0) {
        delete card._tempImages[type];
    }

    // Se não há mais imagens temporárias, remove a propriedade
    if ((!card._tempImages.pergunta || card._tempImages.pergunta.length === 0) &&
        (!card._tempImages.resposta || card._tempImages.resposta.length === 0)) {
        delete card._tempImages;
    }

    // Re-renderiza o deck para atualizar a visualização
    renderDeck(
        appState.currentDeck.specialty,
        appState.currentDeck.deckName,
        '', // disciplinaName não é necessário aqui
        appState.currentDeck.flashcards
    );

    showToast('Imagem temporária removida', 'info');
}

/**
 * Processa imagens temporárias após renderização do deck
 * Converte Files para data URLs usando FileReader
 */
function processTempImagesInRenderedCards() {
    if (!appState.currentDeck || !appState.currentDeck.flashcards) return;

    appState.currentDeck.flashcards.forEach(card => {
        if (!card._tempImages) return;

        // Processa imagens da pergunta
        if (card._tempImages.pergunta) {
            card._tempImages.pergunta.forEach((file, index) => {
                const imgElement = document.querySelector(`#temp-img-pergunta-${card.id}-${index} img`);
                if (imgElement) {
                    const reader = new FileReader();
                    reader.onload = (e) => {
                        imgElement.src = e.target.result;
                    };
                    reader.readAsDataURL(file);
                }
            });
        }

        // Processa imagens da resposta
        if (card._tempImages.resposta) {
            card._tempImages.resposta.forEach((file, index) => {
                const imgElement = document.querySelector(`#temp-img-resposta-${card.id}-${index} img`);
                if (imgElement) {
                    const reader = new FileReader();
                    reader.onload = (e) => {
                        imgElement.src = e.target.result;
                    };
                    reader.readAsDataURL(file);
                }
            });
        }
    });
}

// ============ EDIÇÃO DE FLASHCARDS ============

function editCard(cardId) {
    const cardEl = document.getElementById(`card-${cardId}`);
    cardEl.classList.add('editing');

    // Esconde visualização, mostra edição
    document.getElementById(`view-question-${cardId}`).classList.add('hidden');
    document.getElementById(`view-answer-${cardId}`).classList.add('hidden');
    document.getElementById(`edit-question-${cardId}`).classList.add('active');
    document.getElementById(`edit-answer-${cardId}`).classList.add('active');
    document.getElementById(`edit-actions-${cardId}`).style.display = 'flex';
    document.getElementById(`edit-actions-${cardId}`).style.gap = '10px';

    // Mostra gerenciamento de imagens
    const imageManagement = document.getElementById(`image-management-${cardId}`);
    if (imageManagement) {
        imageManagement.style.display = 'block';
    }

    // Foca no primeiro textarea
    document.getElementById(`textarea-question-${cardId}`).focus();
}

function cancelEdit(cardId) {
    const cardEl = document.getElementById(`card-${cardId}`);
    cardEl.classList.remove('editing');

    // Mostra visualização, esconde edição
    document.getElementById(`view-question-${cardId}`).classList.remove('hidden');
    document.getElementById(`view-answer-${cardId}`).classList.remove('hidden');
    document.getElementById(`edit-question-${cardId}`).classList.remove('active');
    document.getElementById(`edit-answer-${cardId}`).classList.remove('active');
    document.getElementById(`edit-actions-${cardId}`).style.display = 'none';

    // Esconde gerenciamento de imagens
    const imageManagement = document.getElementById(`image-management-${cardId}`);
    if (imageManagement) {
        imageManagement.style.display = 'none';
    }
}

async function saveCard(cardId) {
    const pergunta = document.getElementById(`textarea-question-${cardId}`).value.trim();
    const resposta = document.getElementById(`textarea-answer-${cardId}`).value.trim();

    if (!pergunta || !resposta) {
        showToast('Pergunta e resposta não podem estar vazias', 'error');
        return;
    }

    // Verifica se é um card temporário (ainda não salvo no servidor)
    const isTemp = cardId.startsWith('temp_');

    if (isTemp) {
        // Card novo: atualiza dados localmente (sem persistir)
        const pendingIndex = appState.pendingAdditions.findIndex(c => c.id === cardId);
        const stagedIndex = appState.stagedAdditions.findIndex(c => c.id === cardId);
        const card = pendingIndex !== -1 ? appState.pendingAdditions[pendingIndex] :
                     (stagedIndex !== -1 ? appState.stagedAdditions[stagedIndex] : null);

        if (card) {
            card.pergunta = pergunta;
            card.resposta = resposta;
            card.perguntaHtml = pergunta;
            card.respostaHtml = resposta;
            console.log(`📝 Card temporário ${cardId} atualizado localmente`);
        }

        // Se estava salvo localmente, volta para pendente
        if (stagedIndex !== -1 && pendingIndex === -1) {
            appState.stagedAdditions.splice(stagedIndex, 1);
            appState.stagedAdditionsIds.delete(cardId);
            if (card) {
                appState.pendingAdditions.push(card);
            }
        }

        // Atualiza também no currentDeck
        const deckCard = appState.currentDeck.flashcards.find(c => c.id === cardId);
        if (deckCard) {
            deckCard.pergunta = pergunta;
            deckCard.resposta = resposta;
            deckCard.perguntaHtml = pergunta;
            deckCard.respostaHtml = resposta;
        }
    } else {
        // Card existente: adiciona/atualiza no pendingEdits
        appState.pendingEdits.set(cardId, { pergunta, resposta });
        console.log(`📝 Card ${cardId} adicionado/atualizado em pendingEdits`);

        // Atualiza também no currentDeck para evitar reverter ao re-renderizar
        const deckCard = appState.currentDeck?.flashcards.find(c => c.id === cardId);
        if (deckCard) {
            deckCard.pergunta = pergunta;
            deckCard.resposta = resposta;
            deckCard.perguntaHtml = pergunta;
            deckCard.respostaHtml = resposta;
        }
    }

    // Atualiza visualização
    document.getElementById(`view-question-${cardId}`).innerHTML =
        `<div class="question-content">${formatText(pergunta)}</div>`;
    document.getElementById(`view-answer-${cardId}`).innerHTML =
        `<div class="answer-content">${formatText(resposta)}</div>`;

    // Marca como pendente
    const cardEl = document.getElementById(`card-${cardId}`);
    cardEl.classList.remove('edited');
    cardEl.classList.add('pending');

    // Atualiza badge
    const header = cardEl.querySelector('.flashcard-header > div:first-child');
    const existingBadge = header.querySelector('.edited-badge, .pending-badge');
    if (existingBadge) {
        existingBadge.remove();
    }
    header.insertAdjacentHTML('afterbegin', '<span class="pending-badge">🔵 Não Salvo</span>');

    cancelEdit(cardId);
    updatePendingCount();
    showToast('Alteração salva em memória. Clique em "Salvar Alterações" para marcar localmente e em "Finalizar Alterações" para persistir.', 'info');
}

// ============ GERENCIAR EDIÇÕES PENDENTES ============

function updatePendingCount() {
    // Conta pendências (não salvas localmente) e alterações locais totais
    const pendingCount = appState.pendingEdits.size +
                         appState.pendingAdditions.length +
                         appState.pendingDeletions.size +
                         (appState.hasPendingReorder ? 1 : 0);

    const stagedCount = appState.stagedEdits.size +
                        appState.stagedAdditions.length +
                        appState.stagedDeletions.size +
                        (appState.hasStagedReorder ? 1 : 0);

    const totalLocalCount = appState.pendingEdits.size + appState.stagedEdits.size +
                            appState.pendingAdditions.length + appState.stagedAdditions.length +
                            appState.pendingDeletions.size + appState.stagedDeletions.size +
                            ((appState.hasPendingReorder || appState.hasStagedReorder) ? 1 : 0);

    console.log('📊 updatePendingCount() chamado:');
    console.log('   pendingEdits:', appState.pendingEdits.size);
    console.log('   pendingAdditions:', appState.pendingAdditions.length);
    console.log('   pendingDeletions:', appState.pendingDeletions.size);
    console.log('   hasPendingReorder:', appState.hasPendingReorder);
    console.log('   stagedEdits:', appState.stagedEdits.size);
    console.log('   stagedAdditions:', appState.stagedAdditions.length);
    console.log('   stagedDeletions:', appState.stagedDeletions.size);
    console.log('   hasStagedReorder:', appState.hasStagedReorder);
    console.log('   COUNT PENDING:', pendingCount);
    console.log('   COUNT TOTAL:', totalLocalCount);

    const badge = document.getElementById('pending-edits-badge');
    const saveBtn = document.getElementById('save-pending-btn');
    const cancelBtn = document.getElementById('cancel-pending-btn');
    const finalizeBtn = document.getElementById('finalize-changes-btn');
    const countSpan = document.getElementById('pending-count');
    const saveCountSpan = document.getElementById('save-count');
    const pluralSpan = document.getElementById('pending-plural');
    const pluralSpan2 = document.getElementById('pending-plural2');
    const savePluralSpan = document.getElementById('save-plural');

    console.log('   Elementos encontrados:');
    console.log('     badge:', !!badge);
    console.log('     saveBtn:', !!saveBtn);
    console.log('     cancelBtn:', !!cancelBtn);
    console.log('     finalizeBtn:', !!finalizeBtn);

    if (pendingCount > 0) {
        console.log('   → MOSTRANDO botões de salvar local (pendingCount > 0)');
        if (badge) {
            badge.style.display = 'block';
            countSpan.textContent = pendingCount;
            pluralSpan.textContent = pendingCount === 1 ? 'ão' : 'ões';
            pluralSpan2.textContent = pendingCount === 1 ? '' : 's';
        }
        if (saveBtn) {
            saveBtn.style.display = 'inline-block';
            saveCountSpan.textContent = pendingCount;
            savePluralSpan.textContent = pendingCount === 1 ? 'ão' : 'ões';
        }
    } else {
        console.log('   → ESCONDENDO botões de salvar local (pendingCount = 0)');
        if (badge) badge.style.display = 'none';
        if (saveBtn) saveBtn.style.display = 'none';
    }

    if (totalLocalCount > 0) {
        if (cancelBtn) cancelBtn.style.display = 'inline-block';
        if (finalizeBtn) finalizeBtn.style.display = 'inline-block';
    } else {
        if (cancelBtn) cancelBtn.style.display = 'none';
        if (finalizeBtn) finalizeBtn.style.display = 'none';
    }
}

/**
 * Atualiza visibilidade do botão "Limpar Modificações"
 */
function updateClearModsButton() {
    const btn = document.getElementById('clear-mods-btn');
    if (!btn) return;

    const totalChanges = appState.newCards.size + appState.deletedCards.size + appState.editedCards.size;

    if (totalChanges > 0) {
        btn.style.display = 'inline-block';
        console.log(`🧹 Botão "Limpar Modificações" exibido (${totalChanges} modificações)`);
    } else {
        btn.style.display = 'none';
        console.log('🧹 Botão "Limpar Modificações" oculto (sem modificações)');
    }
}

async function savePendingEdits() {
    const totalPending = appState.pendingEdits.size +
                         appState.pendingAdditions.length +
                         appState.pendingDeletions.size +
                         (appState.hasPendingReorder ? 1 : 0);

    if (totalPending === 0) {
        showToast('Não há alterações pendentes', 'info');
        return;
    }

    const confirmMsg = `Salvar ${totalPending} alteraç${totalPending === 1 ? 'ão' : 'ões'} localmente?

` +
                       `• ${appState.pendingAdditions.length} adições
` +
                       `• ${appState.pendingEdits.size} edições
` +
                       `• ${appState.pendingDeletions.size} deleções
` +
                       `• ${appState.hasPendingReorder ? '1 reordenação' : '0 reordenações'}`;

    if (!confirm(confirmMsg)) {
        return;
    }

    // Move pendências para alterações salvas localmente
    for (const [cardId, data] of appState.pendingEdits.entries()) {
        appState.stagedEdits.set(cardId, data);
    }

    const stagedAdditionsById = new Map(appState.stagedAdditions.map(card => [card.id, card]));
    for (const card of appState.pendingAdditions) {
        card.isPending = false;
        card.isNew = true;
        stagedAdditionsById.set(card.id, card);
        appState.stagedAdditionsIds.add(card.id);
    }
    appState.stagedAdditions = Array.from(stagedAdditionsById.values());

    for (const cardId of appState.pendingDeletions) {
        appState.stagedDeletions.add(cardId);
        appState.stagedEdits.delete(cardId);
    }

    if (appState.hasPendingReorder) {
        appState.hasStagedReorder = true;
        appState.hasPendingReorder = false;
    }

    // Limpa pendências
    appState.pendingEdits.clear();
    appState.pendingAdditions = [];
    appState.pendingDeletions.clear();

    // Re-renderiza o deck para atualizar badges
    renderDeck(
        appState.currentDeck.specialty,
        appState.currentDeck.deckName,
        '',
        appState.currentDeck.flashcards
    );

    updatePendingCount();
    showToast('Alterações salvas localmente. Clique em "Finalizar Alterações" para persistir e gerar o PDF.', 'success');
}

async function finalizeChanges() {
    const pendingCount = appState.pendingEdits.size +
                         appState.pendingAdditions.length +
                         appState.pendingDeletions.size +
                         (appState.hasPendingReorder ? 1 : 0);

    const stagedCount = appState.stagedEdits.size +
                        appState.stagedAdditions.length +
                        appState.stagedDeletions.size +
                        (appState.hasStagedReorder ? 1 : 0);

    const totalLocal = pendingCount + stagedCount;

    if (totalLocal === 0) {
        showToast('Não há alterações para finalizar', 'info');
        return;
    }

    const confirmMsg = `Finalizar ${totalLocal} alteraç${totalLocal === 1 ? 'ão' : 'ões'} e persistir no servidor?

` +
                       `Pendentes (${pendingCount}):
` +
                       `• ${appState.pendingAdditions.length} adições
` +
                       `• ${appState.pendingEdits.size} edições
` +
                       `• ${appState.pendingDeletions.size} deleções
` +
                       `• ${appState.hasPendingReorder ? '1 reordenação' : '0 reordenações'}

` +
                       `Salvas localmente (${stagedCount}):
` +
                       `• ${appState.stagedAdditions.length} adições
` +
                       `• ${appState.stagedEdits.size} edições
` +
                       `• ${appState.stagedDeletions.size} deleções
` +
                       `• ${appState.hasStagedReorder ? '1 reordenação' : '0 reordenações'}`;

    if (!confirm(confirmMsg)) {
        return;
    }

    showToast(`Finalizando ${totalLocal} alteraç${totalLocal === 1 ? 'ão' : 'ões'}...`, 'info');

    let saved = 0;
    let errors = 0;
    const newCardIds = [];
    const modifiedCardIds = [];
    const deletedCardIds = [];

    const additionsById = new Map();
    for (const card of appState.stagedAdditions) {
        additionsById.set(card.id, card);
    }
    for (const card of appState.pendingAdditions) {
        additionsById.set(card.id, card);
    }
    const additionsToSave = Array.from(additionsById.values());

    const combinedEdits = new Map(appState.stagedEdits);
    for (const [cardId, data] of appState.pendingEdits.entries()) {
        combinedEdits.set(cardId, data);
    }

    const combinedDeletions = new Set([...appState.stagedDeletions, ...appState.pendingDeletions]);

    // Remove edições de cards deletados
    for (const cardId of combinedDeletions) {
        combinedEdits.delete(cardId);
    }

    // Remove edições de cards temporários (serão criados na etapa 1)
    for (const cardId of Array.from(combinedEdits.keys())) {
        if (cardId.startsWith('temp_')) {
            combinedEdits.delete(cardId);
        }
    }

    console.log('📝 Iniciando finalização de alterações:');
    console.log('   additionsToSave:', additionsToSave.length);
    console.log('   combinedEdits:', combinedEdits.size);
    console.log('   combinedDeletions:', combinedDeletions.size);
    console.log('   hasLocalReorder:', appState.hasLocalReorder);
    console.log('   reorderedCardIds:', appState.reorderedCardIds.size);

    // ETAPA 1: Criar novos cards
    console.log('\\n');

    additionsToSave.sort((a, b) => a.ordem - b.ordem);
    console.log('  Cards pendentes ordenados por posição:', additionsToSave.map(c => `${c.id}(pos:${c.ordem})`));

    for (const newCard of additionsToSave) {
        console.log('  Criando card temporário:', newCard.id);
        try {
            const result = await apiCall('/flashcards', {
                method: 'POST',
                body: JSON.stringify({
                    deckId: appState.currentDeck.id,
                    pergunta: newCard.pergunta,
                    resposta: newCard.resposta,
                    ordem: newCard.ordem
                })
            });

            const realId = result.data.id;
            newCardIds.push(realId);
            appState.newCards.add(realId);
            console.log('  ✓ Card criado, ID real:', realId);
            console.log('  ✓ newCardIds agora:', newCardIds);

            if (newCard._tempImages) {
                try {
                    console.log('  📤 Fazendo upload de imagens temporárias...');

                    for (const file of (newCard._tempImages.pergunta || [])) {
                        const formData = new FormData();
                        formData.append('image', file);
                        formData.append('type', 'pergunta');

                        await fetch(`${API_BASE}/flashcards/${realId}/upload-image`, {
                            method: 'POST',
                            body: formData
                        });
                        console.log('    ✓ Imagem da pergunta enviada:', file.name);
                    }

                    for (const file of (newCard._tempImages.resposta || [])) {
                        const formData = new FormData();
                        formData.append('image', file);
                        formData.append('type', 'resposta');

                        await fetch(`${API_BASE}/flashcards/${realId}/upload-image`, {
                            method: 'POST',
                            body: formData
                        });
                        console.log('    ✓ Imagem da resposta enviada:', file.name);
                    }

                    delete newCard._tempImages;
                    console.log('  ✓ Upload de imagens concluído');

                } catch (error) {
                    console.error('  ⚠️ Erro ao fazer upload de imagens:', error);
                    showToast('Card criado, mas algumas imagens falharam no upload', 'warning');
                }
            }

            const cardIndex = appState.currentDeck.flashcards.findIndex(c => c.id === newCard.id);
            if (cardIndex !== -1) {
                appState.currentDeck.flashcards[cardIndex].id = realId;
                appState.currentDeck.flashcards[cardIndex].isPending = false;

                const oldEl = document.getElementById(`card-${newCard.id}`);
                if (oldEl) {
                    oldEl.id = `card-${realId}`;
                    oldEl.dataset.cardId = realId;
                    oldEl.classList.remove('pending');

                    const header = oldEl.querySelector('.flashcard-header > div:first-child');
                    const pendingBadge = header.querySelector('.pending-badge');
                    if (pendingBadge) {
                        pendingBadge.remove();
                    }

                    oldEl.querySelectorAll('button[onclick*="' + newCard.id + '"]').forEach(btn => {
                        btn.setAttribute('onclick', btn.getAttribute('onclick').replace(newCard.id, realId));
                    });
                }
            }

            saved++;
        } catch (error) {
            console.error(`  ❌ Erro ao criar card:`, error);
            errors++;
        }
    }
    console.log('ETAPA 1 finalizada. newCardIds:', newCardIds);

    // ETAPA 2: Editar cards existentes
    console.log('\\n');
    for (const [cardId, data] of combinedEdits.entries()) {
        console.log('  Editando card:', cardId);
        try {
            await apiCall(`/flashcards/${cardId}`, {
                method: 'PUT',
                body: JSON.stringify(data)
            });

            appState.editedCards.add(cardId);
            modifiedCardIds.push(cardId);
            console.log('  ✓ Card editado, ID:', cardId);
            console.log('  ✓ modifiedCardIds agora:', modifiedCardIds);

            const cardEl = document.getElementById(`card-${cardId}`);
            if (cardEl) {
                cardEl.classList.remove('pending');
                cardEl.classList.add('edited');

                const header = cardEl.querySelector('.flashcard-header > div:first-child');
                const existingBadge = header.querySelector('.pending-badge');
                if (existingBadge) {
                    existingBadge.remove();
                    header.insertAdjacentHTML('afterbegin', '<span class="edited-badge">🟡 Salvo no Servidor</span>');
                }
            }

            saved++;
        } catch (error) {
            console.error(`  ❌ Erro ao editar card ${cardId}:`, error);
            errors++;
        }
    }
    console.log('ETAPA 2 finalizada. modifiedCardIds:', modifiedCardIds);

    // ETAPA 3: Deletar cards marcados
    console.log('\\n');
    for (const cardId of combinedDeletions) {
        if (cardId.startsWith('temp_')) {
            continue;
        }
        console.log('  Deletando card:', cardId);
        try {
            await apiCall(`/flashcards/${cardId}`, {
                method: 'DELETE'
            });

            deletedCardIds.push(cardId);
            appState.deletedCards.add(cardId);
            console.log('  ✓ Card deletado, ID:', cardId);
            console.log('  ✓ deletedCardIds agora:', deletedCardIds);

            const cardEl = document.getElementById(`card-${cardId}`);
            if (cardEl) {
                cardEl.classList.remove('pending');

                const header = cardEl.querySelector('.flashcard-header > div:first-child');
                const pendingBadge = header.querySelector('.pending-badge');
                if (pendingBadge) {
                    pendingBadge.remove();
                }
            }

            saved++;
        } catch (error) {
            console.error(`  ❌ Erro ao deletar card ${cardId}:`, error);
            errors++;
        }
    }
    console.log('ETAPA 3 finalizada. deletedCardIds:', deletedCardIds);

    // ETAPA 4: Processar reordenações de cards SALVOS
    console.log('\\n');
    if (appState.hasLocalReorder && appState.reorderedCardIds.size > 0) {
        console.log(`  ${appState.reorderedCardIds.size} card(s) salvo(s) reordenado(s) localmente`);

        for (const cardId of appState.reorderedCardIds) {
            const card = appState.currentDeck.flashcards.find(c => c.id === cardId);
            if (card && !card.isPending && !card.id.startsWith('temp_')) {
                console.log(`  Reordenando card ${cardId} para posição ${card.ordem}`);
                try {
                    await apiCall(`/flashcards/${cardId}/reorder`, {
                        method: 'POST',
                        body: JSON.stringify({ newPosition: card.ordem })
                    });
                    console.log(`  ✓ Card ${cardId} reordenado para posição ${card.ordem}`);
                    saved++;
                } catch (error) {
                    console.error(`  ❌ Erro ao reordenar card ${cardId}:`, error);
                    errors++;
                }
            }
        }
        console.log('ETAPA 4 finalizada.');
    } else {
        console.log('  Nenhuma reordenação local pendente');
    }

    // Limpa todas as alterações locais (incluindo reordenação)
    appState.pendingAdditions = [];
    appState.pendingEdits.clear();
    appState.pendingDeletions.clear();
    appState.stagedEdits.clear();
    appState.stagedAdditions = [];
    appState.stagedAdditionsIds.clear();
    appState.stagedDeletions.clear();
    appState.hasPendingReorder = false;
    appState.hasStagedReorder = false;
    appState.hasLocalReorder = false;
    appState.originalFlashcardsOrder = null;
    appState.reorderedCardIds.clear();
    appState.reorderedCardsPositions.clear();
    updatePendingCount();
    updateEditedCount();

    if (errors === 0) {
        showToast(`✅ ${saved} alteraç${saved === 1 ? 'ão' : 'ões'} salva${saved === 1 ? '' : 's'} com sucesso!`, 'success');

        if (newCardIds.length === 0 && modifiedCardIds.length === 0 && deletedCardIds.length === 0) {
            console.warn('⚠️ AVISO: Todos os arrays de modificações estão vazios!');
            console.warn('   Isso não deveria acontecer se houve salvamento.');
            console.warn('   Verifique se os IDs foram coletados corretamente nas ETAPAs 1, 2 e 3.');
            showToast('⚠️ Aviso: Modificações salvas mas arrays vazios', 'warning');
        }

        if (!appState.currentDeck) {
            console.error('❌ ERRO: currentDeck não está definido!');
            showToast('❌ Erro: Deck não carregado', 'error');
        }

        // Gera PDF com as mudanças que acabamos de salvar
        if (appState.currentDeck && (newCardIds.length > 0 || modifiedCardIds.length > 0 || deletedCardIds.length > 0)) {
            console.log('✅ Entrando no bloco de geração de PDF!');
            console.log('   newCardIds:', newCardIds);
            console.log('   modifiedCardIds:', modifiedCardIds);
            console.log('   deletedCardIds:', deletedCardIds);
            console.log('🔍 Gerando PDF com:', {
                modifiedCardIds,
                newCardIds,
                deletedCardIds
            });

            showToast('📄 Gerando PDF de atualizações...', 'info');

            try {
                await apiCall(`/decks/${appState.currentDeck.id}/track-modifications`, {
                    method: 'POST',
                    body: JSON.stringify({
                        modifiedCardIds: modifiedCardIds,
                        newCardIds: newCardIds,
                        deletedCardIds: deletedCardIds
                    })
                });

                console.log('✓ Rastreamento salvo, gerando PDF...');

                const response = await fetch(`/api/decks/${appState.currentDeck.id}/export-modified-pdf`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({
                        modifiedCardIds: modifiedCardIds,
                        newCardIds: newCardIds,
                        deletedCardIds: deletedCardIds
                    })
                });

                if (!response.ok) {
                    throw new Error('Erro ao gerar PDF');
                }

                const contentDisposition = response.headers.get('Content-Disposition');
                let filename = 'modificacoes.pdf';
                if (contentDisposition) {
                    const filenameMatch = contentDisposition.match(/filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/);
                    if (filenameMatch && filenameMatch[1]) {
                        filename = decodeURIComponent(filenameMatch[1].replace(/['"]/g, ''));
                    }
                }

                const blob = await response.blob();
                const url = window.URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.style.display = 'none';
                a.href = url;
                a.download = filename;
                document.body.appendChild(a);
                a.click();
                window.URL.revokeObjectURL(url);
                document.body.removeChild(a);

                console.log('✓ PDF gerado:', filename);
                showToast(`✅ PDF gerado: ${filename}`, 'success');
            } catch (error) {
                console.error('Erro ao gerar PDF:', error);
                showToast('Erro ao gerar PDF: ' + error.message, 'error');
            }
        } else {
            console.log('❌ Condição de PDF não satisfeita:');
            console.log('   currentDeck:', !!appState.currentDeck);
            console.log('   Arrays não vazios:', (newCardIds.length > 0 || modifiedCardIds.length > 0 || deletedCardIds.length > 0));
        }

        console.log('🔄 Recarregando deck para refletir alterações...');
        await loadDeck(appState.currentDeck.id, appState.currentDeck.specialty);

        updateClearModsButton();
        updateRegenerateButton();
    } else {
        showToast(`⚠️ ${saved} salvas, ${errors} erro${errors === 1 ? '' : 's'}`, 'error');
    }
}

async function cancelPendingEdits() {
    const pendingCount = appState.pendingEdits.size +
                         appState.pendingAdditions.length +
                         appState.pendingDeletions.size +
                         (appState.hasPendingReorder ? 1 : 0);

    const stagedCount = appState.stagedEdits.size +
                        appState.stagedAdditions.length +
                        appState.stagedDeletions.size +
                        (appState.hasStagedReorder ? 1 : 0);

    const totalLocal = pendingCount + stagedCount;

    if (totalLocal === 0) {
        showToast('Não há alterações locais', 'info');
        return;
    }

    const confirmMsg = `Tem certeza que deseja cancelar ${totalLocal} alteraç${totalLocal === 1 ? 'ão' : 'ões'} local(is)?

` +
                       `Pendentes (${pendingCount}):
` +
                       `• ${appState.pendingAdditions.length} adições
` +
                       `• ${appState.pendingEdits.size} edições
` +
                       `• ${appState.pendingDeletions.size} deleções
` +
                       `• ${appState.hasPendingReorder ? '1 reordenação' : '0 reordenações'}

` +
                       `Salvas localmente (${stagedCount}):
` +
                       `• ${appState.stagedAdditions.length} adições
` +
                       `• ${appState.stagedEdits.size} edições
` +
                       `• ${appState.stagedDeletions.size} deleções
` +
                       `• ${appState.hasStagedReorder ? '1 reordenação' : '0 reordenações'}

` +
                       `Esta ação não pode ser desfeita.`;

    if (!confirm(confirmMsg)) {
        return;
    }

    // Guarda informações do deck atual antes de limpar
    const currentDeckId = appState.currentDeck?.id;
    const currentSpecialty = appState.currentDeck?.specialty;

    // Restaura ordem original se houver reordenação local
    if (appState.originalFlashcardsOrder) {
        console.log('↩️ Restaurando ordem original antes de recarregar deck...');
        console.log('   Original tinha:', appState.originalFlashcardsOrder.length, 'cards');
        console.log('   Atual tem:', appState.currentDeck.flashcards.length, 'cards');

        // Reconstrói array de flashcards na ordem original
        const restoredOrder = appState.originalFlashcardsOrder
            .map(backup => {
                const found = appState.currentDeck.flashcards.find(c => c.id === backup.id);
                if (!found) {
                    console.log(`   ⚠️ Card ${backup.id} não encontrado (pode ter sido deletado)`);
                }
                return found;
            })
            .filter(Boolean); // Remove nulls (cards que foram deletados)

        console.log('   Ordem restaurada terá:', restoredOrder.length, 'cards');

        // Restaura ordem
        restoredOrder.forEach((card, idx) => {
            card.ordem = idx + 1;
        });

        // Atualiza o array no estado
        appState.currentDeck.flashcards = restoredOrder;

        console.log(`✓ Ordem restaurada: ${restoredOrder.length} cards`);
    } else {
        console.log('❌ Não há reordenação para restaurar');
        console.log('   hasLocalReorder:', appState.hasLocalReorder);
        console.log('   originalFlashcardsOrder:', !!appState.originalFlashcardsOrder);
    }

    // NOVO: Limpa imagens temporárias de cards pendentes
    console.log('🗑️ Limpando imagens temporárias...');
    for (const card of appState.pendingAdditions) {
        if (card._tempImages) {
            console.log(`   Limpando imagens temporárias do card ${card.id}`);
            delete card._tempImages;
        }
    }
    for (const card of appState.stagedAdditions) {
        if (card._tempImages) {
            console.log(`   Limpando imagens temporárias do card ${card.id}`);
            delete card._tempImages;
        }
    }
    appState.tempImages.clear();
    console.log('✓ Imagens temporárias limpas');

    // Limpa todas as alterações locais
    appState.pendingEdits.clear();
    appState.pendingAdditions = [];
    appState.pendingDeletions.clear();
    appState.stagedEdits.clear();
    appState.stagedAdditions = [];
    appState.stagedAdditionsIds.clear();
    appState.stagedDeletions.clear();
    appState.hasPendingReorder = false;
    appState.hasStagedReorder = false;
    appState.hasLocalReorder = false;
    appState.originalFlashcardsOrder = null;
    appState.reorderedCardIds.clear();
    appState.reorderedCardsPositions.clear(); // Limpa marcações visuais de reordenação

    // Força recarga completa do deck para restaurar estado original
    if (currentDeckId && currentSpecialty) {
        // Limpa referência do deck atual para forçar recarga completa
        appState.currentDeck = null;
        await loadDeck(currentDeckId, currentSpecialty);
        showToast('Todas as alterações foram canceladas', 'success');
    }
}
function deleteCard(cardId, cardNumber) {
    if (!confirm(`Marcar Card #${cardNumber} para deletar?

A deleção será efetivada ao finalizar as alterações.`)) {
        return;
    }

    // Verifica se é um card temporário (ainda não salvo)
    const isTemp = cardId.startsWith('temp_');

    if (isTemp) {
        const card = appState.pendingAdditions.find(c => c.id === cardId) ||
                     appState.stagedAdditions.find(c => c.id === cardId);
        if (card && card._tempImages) {
            console.log(`🗑️ Limpando imagens temporárias do card deletado ${cardId}`);
            delete card._tempImages;
        }

        // Remove imediatamente do DOM e do estado se for temporário
        const cardEl = document.getElementById(`card-${cardId}`);
        if (cardEl) {
            cardEl.remove();
        }
        appState.pendingAdditions = appState.pendingAdditions.filter(c => c.id !== cardId);
        appState.stagedAdditions = appState.stagedAdditions.filter(c => c.id !== cardId);
        appState.stagedAdditionsIds.delete(cardId);
        appState.currentDeck.flashcards = appState.currentDeck.flashcards.filter(c => c.id !== cardId);
        showToast('Card removido', 'info');
    } else {
        // Marca como pendente de deleção (não deleta ainda)
        const cardEl = document.getElementById(`card-${cardId}`);
        cardEl.classList.add('deleted', 'pending');

        // Adiciona overlay com X
        if (!cardEl.querySelector('.deleted-overlay')) {
            const overlay = document.createElement('div');
            overlay.className = 'deleted-overlay';
            overlay.innerHTML = '<div class="deleted-x">✕</div>';
            cardEl.appendChild(overlay);
        }

        // Atualiza badge no header
        const header = cardEl.querySelector('.flashcard-header > div:first-child');
        const deletedBadge = '<span class="deleted-badge">🔴 DELETADO</span>';
        const pendingBadge = '<span class="pending-badge">🔵 Não Salvo</span>';

        // Remove badges existentes
        const existingBadges = header.querySelectorAll('.deleted-badge, .pending-badge, .edited-badge, .new-badge');
        existingBadges.forEach(b => b.remove());

        // Adiciona novos badges
        header.innerHTML = deletedBadge + pendingBadge + header.innerHTML;

        // Adiciona ao conjunto de pendências
        appState.pendingDeletions.add(cardId);

        // Remove de edições pendentes se estava lá
        appState.pendingEdits.delete(cardId);
        appState.stagedEdits.delete(cardId);

        showToast('Card marcado para deletar (não salvo ainda)', 'info');
    }

    // Atualiza contador de pendências
    updatePendingCount();
}
// ============ DRAG AND DROP ============

let draggedElement = null;
let draggedOverElement = null;

function setupDragAndDrop(cardDiv) {
    cardDiv.addEventListener('dragstart', handleDragStart);
    cardDiv.addEventListener('dragend', handleDragEnd);
    cardDiv.addEventListener('dragover', handleDragOver);
    cardDiv.addEventListener('drop', handleDrop);
    cardDiv.addEventListener('dragenter', handleDragEnter);
    cardDiv.addEventListener('dragleave', handleDragLeave);
}

function handleDragStart(e) {
    draggedElement = this;
    this.classList.add('dragging');
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/html', this.innerHTML);
}

function handleDragEnd(e) {
    this.classList.remove('dragging');

    // Remove all drop zone indicators
    document.querySelectorAll('.flashcard').forEach(card => {
        card.classList.remove('drag-over-top', 'drag-over-bottom');
    });

    draggedElement = null;
    draggedOverElement = null;
}

function handleDragOver(e) {
    if (e.preventDefault) {
        e.preventDefault();
    }
    e.dataTransfer.dropEffect = 'move';
    return false;
}

function handleDragEnter(e) {
    if (this === draggedElement) return;

    // Determine if we're hovering over top or bottom half
    const rect = this.getBoundingClientRect();
    const midpoint = rect.top + rect.height / 2;

    this.classList.remove('drag-over-top', 'drag-over-bottom');

    if (e.clientY < midpoint) {
        this.classList.add('drag-over-top');
    } else {
        this.classList.add('drag-over-bottom');
    }

    draggedOverElement = this;
}

function handleDragLeave(e) {
    // Only remove classes if we're actually leaving the element
    if (e.target === this) {
        this.classList.remove('drag-over-top', 'drag-over-bottom');
    }
}

async function handleDrop(e) {
    if (e.stopPropagation) {
        e.stopPropagation();
    }

    if (draggedElement === this) return false;

    const draggedCardId = draggedElement.dataset.cardId;
    const draggedOrder = parseInt(draggedElement.dataset.ordem);
    const targetOrder = parseInt(this.dataset.ordem);

    // Determine new position based on drop zone
    let newPosition;
    const rect = this.getBoundingClientRect();
    const midpoint = rect.top + rect.height / 2;

    if (e.clientY < midpoint) {
        // Dropped on top half - insert before target
        newPosition = targetOrder;
    } else {
        // Dropped on bottom half - insert after target
        newPosition = targetOrder + 1;
    }

    // Adjust if dragging from above
    if (draggedOrder < targetOrder && e.clientY >= midpoint) {
        newPosition = targetOrder;
    } else if (draggedOrder < targetOrder && e.clientY < midpoint) {
        newPosition = targetOrder;
    }

    // Verifica se é card pendente
    const isPendingCard = draggedCardId.startsWith('temp_');

    console.log('🎯 handleDrop - Informações do card arrastado:');
    console.log('   draggedCardId:', draggedCardId);
    console.log('   isPendingCard:', isPendingCard);
    console.log('   newPosition:', newPosition);

    if (isPendingCard) {
        console.log('   ➜ Usando REORDENAÇÃO LOCAL (card pendente)');
        // Reordenação LOCAL para cards pendentes
        try {
            reorderPendingCardLocally(draggedCardId, newPosition);
            showToast('Card reordenado localmente. Salve localmente e finalize para persistir.', 'info');
        } catch (error) {
            showToast('Erro ao reordenar card: ' + error.message, 'error');
        }
    } else {
        console.log('   ➜ Usando REORDENAÇÃO VIA API (card salvo)');
        console.log('   ⚠️ Mudando para reordenação local também para cards salvos...');

        // MUDANÇA: Cards salvos também usam reordenação local
        try {
            reorderPendingCardLocally(draggedCardId, newPosition);
            showToast('Card reordenado localmente. Salve localmente e finalize para persistir.', 'info');
        } catch (error) {
            showToast('Erro ao reordenar card: ' + error.message, 'error');
        }
    }

    return false;
}

/**
 * Reordena um card pendente apenas em memória (sem chamada API)
 * @param {string} cardId - ID do card (temp_XXXX)
 * @param {number} newPosition - Nova posição (1-indexed)
 */
function reorderPendingCardLocally(cardId, newPosition) {
    if (!appState.currentDeck || !appState.currentDeck.flashcards) {
        throw new Error('Nenhum deck carregado');
    }

    // Salva ordem original na primeira vez
    if (!appState.hasLocalReorder) {
        appState.originalFlashcardsOrder = appState.currentDeck.flashcards.map(c => ({
            id: c.id,
            ordem: c.ordem,
            isPending: c.isPending || false
        }));
        appState.hasLocalReorder = true;
        console.log('💾 Ordem original salva para possível cancelamento');
        console.log('   Total de cards:', appState.originalFlashcardsOrder.length);
    }

    // Cria uma cópia do array para não modificar a referência original diretamente
    const flashcards = [...appState.currentDeck.flashcards];

    // Encontra o card
    const currentIndex = flashcards.findIndex(c => c.id === cardId);

    if (currentIndex === -1) {
        throw new Error('Card não encontrado no deck');
    }

    const currentPosition = flashcards[currentIndex].ordem;

    // Não faz nada se posição não mudou
    if (currentPosition === newPosition) {
        return;
    }

    // Remove da posição atual
    const [movedCard] = flashcards.splice(currentIndex, 1);

    // Insere na nova posição
    const newIndex = newPosition - 1;
    flashcards.splice(newIndex, 0, movedCard);

    // Renumera todos os cards E rastreia mudanças de posição
    console.log('🔄 Renumerando cards após reordenação:');
    flashcards.forEach((card, idx) => {
        const novaOrdem = idx + 1;
        const ordemAnterior = card.ordem;
        card.ordem = novaOrdem;

        // Para TODOS os cards (salvos e pendentes), rastreia mudança de posição
        const originalCard = appState.originalFlashcardsOrder.find(c => c.id === card.id);
        if (originalCard && originalCard.ordem !== novaOrdem) {
            // Se ainda não rastreou esse card, salva posição ORIGINAL (da primeira vez)
            if (!appState.reorderedCardsPositions.has(card.id)) {
                appState.reorderedCardsPositions.set(card.id, {
                    original: originalCard.ordem,
                    current: novaOrdem
                });
                console.log(`  ✓ Card ${card.id} rastreado: ${originalCard.ordem} → ${novaOrdem}`);
            } else {
                // Card já foi reordenado antes, só atualiza posição ATUAL
                const posInfo = appState.reorderedCardsPositions.get(card.id);
                posInfo.current = novaOrdem;
                console.log(`  ↻ Card ${card.id} atualizado: ${posInfo.original} → ${novaOrdem}`);
            }
        }

        // Rastreia cards SALVOS que foram movidos (para chamadas API)
        if (!card.isPending && !card.id.startsWith('temp_')) {
            if (originalCard && originalCard.ordem !== novaOrdem) {
                appState.reorderedCardIds.add(card.id);
            }
        }
    });

    console.log(`📍 Total de cards rastreados em reorderedCardsPositions: ${appState.reorderedCardsPositions.size}`);
    console.log('   Map completo:', Array.from(appState.reorderedCardsPositions.entries()));

    appState.hasPendingReorder = true;

    // Atualiza o estado com o array reordenado
    appState.currentDeck.flashcards = flashcards;

    // Re-renderiza o deck PRIMEIRO (para criar elementos do DOM)
    renderDeck(
        appState.currentDeck.specialty,
        appState.currentDeck.deckName,
        '',
        flashcards
    );

    // Atualiza contadores DEPOIS (renderDeck já chama, mas garantimos que está atualizado)
    updatePendingCount();

    console.log(`✓ Card ${cardId} reordenado localmente: ${currentPosition} → ${newPosition}`);
    console.log(`  Cards salvos afetados: ${appState.reorderedCardIds.size}`);
    console.log(`  hasLocalReorder: ${appState.hasLocalReorder}`);
    console.log(`  Total pendências: ${appState.pendingEdits.size + appState.pendingAdditions.length + appState.pendingDeletions.size + (appState.hasPendingReorder ? 1 : 0)}`);
}

// ============ INDICADOR DE VERSÃO ============

function addVersionIndicator() {
    // Cria elemento de versão no canto inferior direito
    const versionDiv = document.createElement('div');
    versionDiv.id = 'version-indicator';
    versionDiv.innerHTML = `
        <div style="cursor: pointer;" onclick="this.parentElement.classList.toggle('expanded')">
            v${APP_VERSION}
        </div>
        <div class="version-details">
            <strong>Versão ${APP_VERSION}</strong><br>
            Atualizado: ${APP_UPDATE_DATE}<br>
            <small>${APP_UPDATE_NOTES}</small>
        </div>
    `;
    document.body.appendChild(versionDiv);
}

// ============ MODAL DE VERSÕES ============

function showVersions() {
    const modal = document.getElementById('versions-modal');
    const content = document.getElementById('versions-content');

    modal.style.display = 'flex';

    // Conteúdo do changelog formatado
    content.innerHTML = generateChangelogHTML();
}

function closeVersionsModal() {
    const modal = document.getElementById('versions-modal');
    modal.style.display = 'none';
}

function showUpdates() {
    const mainContent = document.getElementById('main-content');

    mainContent.innerHTML = `
        <div class="content-header">
            <h2>🔄 Atualizações de Decks</h2>
            <div class="breadcrumb">Controle de status e diretrizes por tema</div>
        </div>
        <div class="stats-container">
            <div class="stats-section">
                <div id="updates-content">
                    <div class="loading">Carregando atualizações...</div>
                </div>
            </div>
        </div>
    `;

    loadUpdatesOverview();
}

function normalizeCardImages(card) {
    if (!card || typeof card !== 'object') return card;

    const toArray = value => {
        if (!value) return [];
        if (Array.isArray(value)) return value;
        if (typeof value === 'string') return [value];
        return [];
    };

    card.imagensLocaisPergunta = toArray(card.imagensLocaisPergunta);
    card.imagensLocaisResposta = toArray(card.imagensLocaisResposta);
    card.imagensPathPergunta = toArray(card.imagensPathPergunta);
    card.imagensPathResposta = toArray(card.imagensPathResposta);

    return card;
}

async function loadUpdatesOverview() {
    const content = document.getElementById('updates-content');
    if (!content) return;

    try {
        const result = await apiCall('/updates');
        renderUpdatesModal(result.data);
    } catch (error) {
        content.innerHTML = '<div class="loading">Erro ao carregar atualizações</div>';
    }
}
function buildStatusOptions(options, selected) {
    return options
        .map(value => {
            const label = UPDATE_STATUS_LABELS[value] || value;
            const isSelected = value === selected ? ' selected' : '';
            return '<option value="' + value + '"' + isSelected + '>' + label + '</option>';
        })
        .join('');
}
function normalizeUpdateData(updates) {
    return {
        flashcardsStatus: updates?.flashcardsStatus || 'DESATUALIZADO',
        pdfStatus: updates?.pdfStatus || 'DESATUALIZADO',
        appStatus: updates?.appStatus || 'DESATUALIZADO',
        platformStatus: updates?.platformStatus || 'DESATUALIZADO',
        directives: Array.isArray(updates?.directives) ? updates.directives : []
    };
}

function updateDirectivesEmptyState(listEl) {
    const empty = listEl.parentElement.querySelector('.updates-directive-empty');
    if (!empty) return;
    empty.style.display = listEl.children.length === 0 ? 'block' : 'none';
}

function createDirectiveRow(listEl, value = '') {
    const row = document.createElement('div');
    row.className = 'updates-directive-row';

    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'updates-directive-input';
    input.value = value;
    input.placeholder = 'Ex: Diretriz 2024';

    const removeBtn = document.createElement('button');
    removeBtn.className = 'btn btn-secondary btn-small';
    removeBtn.textContent = 'Remover';
    removeBtn.addEventListener('click', () => {
        row.remove();
        updateDirectivesEmptyState(listEl);
    });

    row.appendChild(input);
    row.appendChild(removeBtn);

    return row;
}

async function saveDeckUpdates(deckEl) {
    const deckId = deckEl.dataset.deckId;
    const flashcardsStatus = deckEl.querySelector('select[data-field="flashcardsStatus"]').value;
    const pdfStatus = deckEl.querySelector('select[data-field="pdfStatus"]').value;
    const appStatus = deckEl.querySelector('select[data-field="appStatus"]').value;
    const platformStatus = deckEl.querySelector('select[data-field="platformStatus"]').value;
    const directives = Array.from(deckEl.querySelectorAll('.updates-directive-input'))
        .map(input => input.value.trim())
        .filter(value => value.length > 0);

    const saveBtn = deckEl.querySelector('.updates-save-btn');
    const originalText = saveBtn.textContent;
    saveBtn.disabled = true;
    saveBtn.textContent = 'Salvando...';

    try {
        await apiCall('/decks/' + deckId + '/updates', {
            method: 'PATCH',
            body: JSON.stringify({
                flashcardsStatus,
                pdfStatus,
                appStatus,
                platformStatus,
                directives
            })
        });

        showToast('Atualizações salvas com sucesso!', 'success');
    } catch (error) {
        console.error('Erro ao salvar atualizações:', error);
    } finally {
        saveBtn.disabled = false;
        saveBtn.textContent = originalText;
    }
}
function renderUpdatesModal(data) {
    const container = document.getElementById('updates-content');
    container.innerHTML = '';

    const disciplinas = data?.disciplinas || [];
    if (disciplinas.length === 0) {
        container.innerHTML = '<div class="loading">Nenhum deck encontrado</div>';
        return;
    }

    const wrapper = document.createElement('div');
    wrapper.className = 'updates-container';

    disciplinas.forEach(disciplina => {
        (disciplina.assuntos || []).forEach(assunto => {
            const decks = assunto.decks || [];
            const section = document.createElement('div');
            section.className = 'updates-section';

            const header = document.createElement('div');
            header.className = 'updates-specialty-header';

            const title = document.createElement('div');
            title.className = 'updates-specialty-title';

            const nameEl = document.createElement('div');
            nameEl.textContent = assunto.nome || 'Sem nome';

            const metaEl = document.createElement('div');
            metaEl.className = 'updates-specialty-meta';
            metaEl.textContent = disciplina.nome || '';

            title.appendChild(nameEl);
            title.appendChild(metaEl);

            const countEl = document.createElement('div');
            countEl.className = 'updates-specialty-count';
            countEl.textContent = `${decks.length} deck${decks.length !== 1 ? 's' : ''}`;

            const toggle = document.createElement('span');
            toggle.className = 'updates-toggle';
            toggle.textContent = '▾';

            header.appendChild(title);
            header.appendChild(countEl);
            header.appendChild(toggle);

            const decksContainer = document.createElement('div');
            decksContainer.className = 'updates-decks';

            header.addEventListener('click', () => {
                header.classList.toggle('expanded');
                decksContainer.classList.toggle('expanded');
            });

            if (decks.length === 0) {
                const empty = document.createElement('div');
                empty.className = 'updates-directive-empty';
                empty.textContent = 'Nenhum deck nesta especialidade.';
                decksContainer.appendChild(empty);
            } else {
                decks.forEach(deck => {
                    const updates = normalizeUpdateData(deck.updates);

                    const deckEl = document.createElement('div');
                    deckEl.className = 'updates-deck';
                    deckEl.dataset.deckId = deck.id;

                    const deckHeader = document.createElement('div');
                    deckHeader.className = 'updates-deck-header';

                    const deckName = document.createElement('div');
                    deckName.className = 'updates-deck-name';
                    deckName.textContent = deck.nome;

                    const actionRow = document.createElement('div');
                    actionRow.className = 'updates-action-row';

                    const saveBtn = document.createElement('button');
                    saveBtn.className = 'btn btn-success btn-small updates-save-btn';
                    saveBtn.textContent = 'Salvar';

                    actionRow.appendChild(saveBtn);
                    deckHeader.appendChild(deckName);
                    deckHeader.appendChild(actionRow);

                    const grid = document.createElement('div');
                    grid.className = 'updates-grid';

                    const addSelectRow = (labelText, field, options, selected) => {
                        const label = document.createElement('label');
                        label.textContent = labelText;

                        const select = document.createElement('select');
                        select.className = 'updates-select';
                        select.dataset.field = field;
                        select.innerHTML = buildStatusOptions(options, selected);

                        grid.appendChild(label);
                        grid.appendChild(select);
                    };

                    addSelectRow('📚 Flashcards', 'flashcardsStatus', UPDATE_STATUS_OPTIONS.flashcards, updates.flashcardsStatus);
                    addSelectRow('📄 PDF Oficial', 'pdfStatus', UPDATE_STATUS_OPTIONS.pdf, updates.pdfStatus);
                    addSelectRow('📱 App', 'appStatus', UPDATE_STATUS_OPTIONS.app, updates.appStatus);
                    addSelectRow('🖥️ Plataforma', 'platformStatus', UPDATE_STATUS_OPTIONS.platform, updates.platformStatus);

                    const directivesBox = document.createElement('div');
                    directivesBox.className = 'updates-directives';

                    const directivesHeader = document.createElement('div');
                    directivesHeader.className = 'updates-directives-header';
                    directivesHeader.textContent = 'Diretrizes';

                    const directivesList = document.createElement('div');
                    directivesList.className = 'updates-directives-list';

                    const directivesEmpty = document.createElement('div');
                    directivesEmpty.className = 'updates-directive-empty';
                    directivesEmpty.textContent = 'Nenhuma diretriz cadastrada.';

                    const directivesActions = document.createElement('div');
                    directivesActions.className = 'updates-action-row';

                    const addBtn = document.createElement('button');
                    addBtn.className = 'btn btn-secondary btn-small updates-add-directive';
                    addBtn.textContent = 'Adicionar diretriz';

                    directivesActions.appendChild(addBtn);

                    directivesBox.appendChild(directivesHeader);
                    directivesBox.appendChild(directivesList);
                    directivesBox.appendChild(directivesEmpty);
                    directivesBox.appendChild(directivesActions);

                    if (updates.directives.length > 0) {
                        updates.directives.forEach(directive => {
                            directivesList.appendChild(createDirectiveRow(directivesList, directive));
                        });
                    }
                    updateDirectivesEmptyState(directivesList);

                    addBtn.addEventListener('click', () => {
                        directivesList.appendChild(createDirectiveRow(directivesList));
                        updateDirectivesEmptyState(directivesList);
                    });

                    saveBtn.addEventListener('click', () => saveDeckUpdates(deckEl));

                    deckEl.appendChild(deckHeader);
                    deckEl.appendChild(grid);
                    deckEl.appendChild(directivesBox);
                    decksContainer.appendChild(deckEl);
                });
            }

            section.appendChild(header);
            section.appendChild(decksContainer);
            wrapper.appendChild(section);
        });
    });

    container.appendChild(wrapper);
}
function generateChangelogHTML() {
    return `
        <div class="version-section">
            <div class="version-title">
                <span class="version-badge">v2.4.2</span>
                <span class="version-date">2026-02-01 14:10</span>
            </div>
            <div class="version-changes">
                <div class="change-category">
                    <div class="change-category-title">🐛 Corrigido</div>
                    <ul class="change-list">
                        <li><strong>Bug crítico de persistência</strong> - Backend agora respeita propriedade <code>ordem</code> enviada pelo frontend</li>
                        <li>Cards criados em posições específicas mantêm posição após reload (F5)</li>
                        <li>Eliminado problema de cards "pulando" para última posição ao recarregar</li>
                    </ul>
                </div>
                <div class="change-category">
                    <div class="change-category-title">🔧 Técnico - Backend</div>
                    <ul class="change-list">
                        <li>Modificado <code>createFlashcard()</code> em <code>server/controllers/flashcards.js</code></li>
                        <li>Backend aceita <code>ordem</code> opcional em <code>req.body</code></li>
                        <li>Inserção em posição específica + renumeração automática de cards posteriores</li>
                        <li>Solução definitiva - uma única requisição HTTP por card</li>
                    </ul>
                </div>
            </div>
        </div>

        <div class="version-section">
            <div class="version-title">
                <span class="version-badge">v2.4.1</span>
                <span class="version-date">2026-02-01 14:00</span>
            </div>
            <div class="version-changes">
                <div class="change-category">
                    <div class="change-category-title">🐛 Corrigido</div>
                    <ul class="change-list">
                        <li><strong>Bug crítico de posicionamento</strong> - Cards criados em posições específicas agora são salvos corretamente no servidor</li>
                        <li>Adicionado propriedade <code>ordem</code> no body da requisição POST <code>/flashcards</code></li>
                        <li>Cards não vão mais para posições erradas (ex: posição 2 → 22) ao salvar</li>
                    </ul>
                </div>
                <div class="change-category">
                    <div class="change-category-title">🔧 Técnico</div>
                    <ul class="change-list">
                        <li>Modificado <code>savePendingEdits()</code>: adicionado <code>ordem: newCard.ordem</code> no JSON da API</li>
                        <li>Garantia de que servidor recebe posição exata desejada pelo usuário</li>
                    </ul>
                </div>
            </div>
        </div>

        <div class="version-section">
            <div class="version-title">
                <span class="version-badge">v2.4.0</span>
                <span class="version-date">2026-02-01 13:50</span>
            </div>
            <div class="version-changes">
                <div class="change-category">
                    <div class="change-category-title">✨ Adicionado</div>
                    <ul class="change-list">
                        <li><strong>Botões "+" entre cards</strong> - Permite adicionar cards em qualquer posição sem precisar reordenar</li>
                        <li><strong>Inserção direta na posição</strong> - Clique no "+" para criar card exatamente onde deseja</li>
                        <li><strong>Tooltip informativo</strong> - Cada botão mostra "Adicionar card no início/entre/no final"</li>
                        <li><strong>Modal contextual</strong> - Título do modal indica posição exata de inserção</li>
                    </ul>
                </div>
                <div class="change-category">
                    <div class="change-category-title">🎯 Melhorado</div>
                    <ul class="change-list">
                        <li>UX aprimorada - Elimina necessidade de adicionar ao final e reordenar manualmente</li>
                        <li>Workflow mais intuitivo - Usuário visualiza e escolhe posição antes de criar</li>
                        <li>Renumeração automática - Cards existentes ajustam numeração ao inserir novo</li>
                    </ul>
                </div>
                <div class="change-category">
                    <div class="change-category-title">🎨 Interface</div>
                    <ul class="change-list">
                        <li>Botão circular "+" estilizado com animação de rotação no hover</li>
                        <li>Design minimalista com borda pontilhada roxa</li>
                        <li>Tooltip aparece ao passar mouse sobre botão</li>
                        <li>Transições suaves e feedback visual imediato</li>
                    </ul>
                </div>
                <div class="change-category">
                    <div class="change-category-title">🔧 Técnico</div>
                    <ul class="change-list">
                        <li>Função <code>showAddCardModalAtPosition(position)</code> - Modal com título dinâmico</li>
                        <li>Função <code>executeAddCardAtPosition(position)</code> - Cria card na posição específica</li>
                        <li>Função <code>insertCardAtPosition(newCard, position)</code> - Insere e renumera cards</li>
                        <li>Função <code>createAddCardButton(position, label)</code> - Gera botões "+" com tooltips</li>
                        <li>Ordenação de <code>pendingAdditions</code> antes de salvar no servidor</li>
                    </ul>
                </div>
                <div class="change-category">
                    <div class="change-category-title">🔄 Modificado</div>
                    <ul class="change-list">
                        <li>Removido botão "Adicionar Card" do header do deck</li>
                        <li>Função <code>renderDeck()</code> agora injeta botões "+" dinamicamente</li>
                    </ul>
                </div>
            </div>
        </div>

        <div class="version-section">
            <div class="version-title">
                <span class="version-badge">v2.3.0</span>
                <span class="version-date">2026-02-01 14:20</span>
            </div>
            <div class="version-changes">
                <div class="change-category">
                    <div class="change-category-title">✨ Adicionado</div>
                    <ul class="change-list">
                        <li><strong>Botão "Versões" no navbar</strong> - Botão 🔖 no header superior para acesso rápido ao changelog</li>
                        <li><strong>Modal de histórico de versões</strong> - Interface visual elegante com todas as versões</li>
                        <li><strong>CHANGELOG.md centralizado</strong> - Arquivo Markdown com histórico completo de mudanças</li>
                        <li><strong>Badge de versão atual</strong> - Mostra versão e data no rodapé do modal</li>
                    </ul>
                </div>
                <div class="change-category">
                    <div class="change-category-title">🎨 Interface</div>
                    <ul class="change-list">
                        <li>Modal com animação de fade-in e backdrop blur</li>
                        <li>Organização visual por versão com badges coloridos</li>
                        <li>Categorias de mudanças (Adicionado, Corrigido, Melhorado, etc.)</li>
                        <li>Design responsivo e scrollável</li>
                    </ul>
                </div>
                <div class="change-category">
                    <div class="change-category-title">🔧 Técnico</div>
                    <ul class="change-list">
                        <li>Funções <code>showVersions()</code> e <code>closeVersionsModal()</code> em app.js</li>
                        <li>Função <code>generateChangelogHTML()</code> para renderizar changelog</li>
                        <li>Estilos CSS completos para modal e formatação de versões</li>
                    </ul>
                </div>
            </div>
        </div>

        <div class="version-section">
            <div class="version-title">
                <span class="version-badge">v2.2.0</span>
                <span class="version-date">2026-02-01 14:15</span>
            </div>
            <div class="version-changes">
                <div class="change-category">
                    <div class="change-category-title">✨ Adicionado</div>
                    <ul class="change-list">
                        <li><strong>Reordenação local para TODOS os cards</strong> - Cards salvos e pendentes agora usam reordenação local</li>
                        <li><strong>Badge visual de reordenação</strong> - Badge roxo animado mostrando <code>posição original → nova</code></li>
                        <li><strong>Destaque visual</strong> - Borda e fundo roxo em cards reordenados</li>
                        <li><strong>Botões Salvar/Cancelar</strong> - Aparecem ao reordenar qualquer card</li>
                    </ul>
                </div>
                <div class="change-category">
                    <div class="change-category-title">🔄 Modificado</div>
                    <ul class="change-list">
                        <li>Cards salvos agora requerem "Salvar Alterações" para persistir reordenação</li>
                        <li>Reordenações são agrupadas e salvas em batch (mais eficiente)</li>
                    </ul>
                </div>
                <div class="change-category">
                    <div class="change-category-title">🎯 Melhorado</div>
                    <ul class="change-list">
                        <li>UX mais consistente - Todos os tipos de modificação seguem mesmo padrão</li>
                        <li>Feedback visual completo ao reorganizar deck</li>
                        <li>Possibilidade de cancelar reordenações antes de salvar</li>
                    </ul>
                </div>
            </div>
        </div>

        <div class="version-section">
            <div class="version-title">
                <span class="version-badge">v2.1.1</span>
                <span class="version-date">2026-02-01 14:10</span>
            </div>
            <div class="version-changes">
                <div class="change-category">
                    <div class="change-category-title">🐛 Debug</div>
                    <ul class="change-list">
                        <li>Adicionados logs detalhados para investigar badge de reordenação</li>
                        <li>Logs em <code>reorderPendingCardLocally()</code> e <code>createFlashcardElement()</code></li>
                    </ul>
                </div>
            </div>
        </div>

        <div class="version-section">
            <div class="version-title">
                <span class="version-badge">v2.1.0</span>
                <span class="version-date">2026-02-01 14:00</span>
            </div>
            <div class="version-changes">
                <div class="change-category">
                    <div class="change-category-title">✨ Adicionado</div>
                    <ul class="change-list">
                        <li>Sistema de rastreamento de posições originais (<code>reorderedCardsPositions</code>)</li>
                        <li>Badge roxo com ícone 📍 mostrando reordenação</li>
                        <li>Animação de pulso no badge de reordenação</li>
                        <li>Estilos CSS para cards reordenados (<code>.reordered</code>)</li>
                    </ul>
                </div>
            </div>
        </div>

        <div class="version-section">
            <div class="version-title">
                <span class="version-badge">v2.0.1</span>
                <span class="version-date">2026-02-01 13:50</span>
            </div>
            <div class="version-changes">
                <div class="change-category">
                    <div class="change-category-title">🐛 Corrigido</div>
                    <ul class="change-list">
                        <li>Ordem de execução em <code>reorderPendingCardLocally()</code></li>
                        <li>Restauração de ordem original em <code>cancelPendingEdits()</code></li>
                    </ul>
                </div>
                <div class="change-category">
                    <div class="change-category-title">📊 Debug</div>
                    <ul class="change-list">
                        <li>Logs detalhados em <code>updatePendingCount()</code></li>
                        <li>Logs em <code>cancelPendingEdits()</code></li>
                    </ul>
                </div>
            </div>
        </div>

        <div class="version-section">
            <div class="version-title">
                <span class="version-badge">v2.0.0</span>
                <span class="version-date">2026-02-01 13:43</span>
            </div>
            <div class="version-changes">
                <div class="change-category">
                    <div class="change-category-title">✨ Sistema de Rastreamento de Reordenação Local</div>
                    <ul class="change-list">
                        <li><strong>Reordenação local de cards pendentes</strong> - Cards com ID <code>temp_*</code> são reordenados apenas em memória</li>
                        <li><strong>Botões Salvar/Cancelar</strong> - Aparecem ao reordenar, editar, adicionar ou deletar</li>
                        <li><strong>Cancelamento de reordenações</strong> - Restaura ordem original ao cancelar</li>
                        <li><strong>Salvamento inteligente</strong> - Cards pendentes criados na ordem correta, cards salvos reordenados via API</li>
                    </ul>
                </div>
                <div class="change-category">
                    <div class="change-category-title">⚠️ Avisos</div>
                    <ul class="change-list">
                        <li>Aviso ao fechar navegador com reordenações não salvas</li>
                        <li>Aviso ao trocar de deck com reordenações pendentes</li>
                    </ul>
                </div>
            </div>
        </div>

        <div class="version-section">
            <div class="version-title">
                <span class="version-badge">v1.0.0</span>
                <span class="version-date">Data Anterior</span>
            </div>
            <div class="version-changes">
                <div class="change-category">
                    <div class="change-category-title">✨ Funcionalidades Iniciais</div>
                    <ul class="change-list">
                        <li>Sistema CRUD completo de flashcards</li>
                        <li>Organização por especialidades e decks</li>
                        <li>Editor inline de perguntas e respostas</li>
                        <li>Sistema de imagens (pergunta e resposta)</li>
                        <li>Drag and drop para reordenar cards</li>
                        <li>Exportação de decks para PDF</li>
                        <li>Sistema de edições pendentes</li>
                        <li>Rastreamento de cards novos, editados e deletados</li>
                        <li>Estatísticas globais de flashcards</li>
                        <li>Busca por especialidades e decks</li>
                    </ul>
                </div>
            </div>
        </div>

        <div style="text-align: center; margin-top: 30px; padding-top: 20px; border-top: 2px solid #e1e4e8; color: #6c757d;">
            <p><strong>Versão Atual:</strong> ${APP_VERSION} | <strong>Última Atualização:</strong> ${APP_UPDATE_DATE}</p>
            <p style="font-size: 0.9em;">Para mais detalhes, consulte o arquivo <code>CHANGELOG.md</code></p>
        </div>
    `;
}

// ============ BUSCA ============

function setupSearch() {
    const searchInput = document.getElementById('search-input');
    let searchTimeout;

    searchInput.addEventListener('input', (e) => {
        clearTimeout(searchTimeout);
        searchTimeout = setTimeout(() => {
            filterNavigation(e.target.value.toLowerCase());
        }, 300);
    });
}

function filterNavigation(searchTerm) {
    const specialties = document.querySelectorAll('.specialty');

    if (!searchTerm) {
        specialties.forEach(specialty => {
            specialty.style.display = 'block';
            const deckItems = specialty.querySelectorAll('.deck-item');
            deckItems.forEach(item => item.style.display = 'block');
        });
        return;
    }

    specialties.forEach(specialty => {
        const header = specialty.querySelector('.specialty-header');
        const decksList = specialty.querySelector('.decks-list');
        const deckItems = specialty.querySelectorAll('.deck-item');

        const specialtyName = header.textContent.toLowerCase();
        const specialtyMatches = specialtyName.includes(searchTerm);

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

        if (hasVisibleDeck || specialtyMatches) {
            specialty.style.display = 'block';
            if (searchTerm) {
                header.classList.add('expanded');
                decksList.classList.add('expanded');
            }
        } else {
            specialty.style.display = 'none';
        }
    });
}

// ============ LOG DE ATIVIDADES ============

async function showLogs() {
    const mainContent = document.getElementById('main-content');

    try {
        const result = await apiCall('/logs?limit=200');
        const logs = result.data;

        const actionLabels = {
            'card_created': '➕ Card Criado',
            'card_edited': '✏️ Card Editado',
            'card_deleted': '🗑️ Card Deletado',
            'card_moved': '🔄 Card Movido',
            'deck_deleted': '🗑️ Deck Deletado',
            'specialty_deleted': '🗑️ Especialidade Deletada'
        };

        const actionColors = {
            'card_created': '#4caf50',
            'card_edited': '#2196f3',
            'card_deleted': '#f44336',
            'card_moved': '#ff9800',
            'deck_deleted': '#d32f2f',
            'specialty_deleted': '#b71c1c'
        };

        const logRows = logs.map(log => {
            const actionLabel = actionLabels[log.action] || log.action;
            const actionColor = actionColors[log.action] || '#666';

            let detailsText = '';
            if (log.action === 'card_moved') {
                detailsText = `${log.details.specialty} > ${log.details.deck} > Card #${log.details.fromPosition} → #${log.details.toPosition}`;
            } else if (log.action === 'deck_deleted') {
                detailsText = `${log.details.specialty} > ${log.details.deckName} (${log.details.cardsDeleted} flashcards deletados)`;
            } else if (log.action === 'specialty_deleted') {
                detailsText = `${log.details.specialtyName} (${log.details.decksDeleted} decks, ${log.details.cardsDeleted} flashcards deletados)`;
            } else {
                detailsText = `${log.details.specialty} > ${log.details.deck} > Card #${log.details.cardNumber}`;
            }

            return `
                <tr>
                    <td style="padding: 12px; border-bottom: 1px solid #e1e4e8; font-size: 0.85em; color: #666;">${log.date}</td>
                    <td style="padding: 12px; border-bottom: 1px solid #e1e4e8;">
                        <span style="background: ${actionColor}; color: white; padding: 4px 10px; border-radius: 12px; font-size: 0.85em; font-weight: 600;">
                            ${actionLabel}
                        </span>
                    </td>
                    <td style="padding: 12px; border-bottom: 1px solid #e1e4e8; font-size: 0.9em;">${detailsText}</td>
                </tr>
            `;
        }).join('');

        mainContent.innerHTML = `
            <div class="content-header">
                <h2>📋 Log de Atividades</h2>
                <div class="breadcrumb">Histórico das últimas ${logs.length} modificações</div>
            </div>

            <div class="stats-container">
                <div class="stats-section">
                    ${logs.length === 0 ? `
                        <div style="text-align: center; padding: 60px 20px; color: #666;">
                            <div style="font-size: 3em; margin-bottom: 20px; opacity: 0.3;">📋</div>
                            <h3>Nenhuma atividade registrada</h3>
                            <p>As modificações aparecerão aqui quando você editar, criar, deletar ou mover flashcards.</p>
                        </div>
                    ` : `
                        <div style="background: white; border-radius: 8px; overflow: hidden; box-shadow: 0 2px 8px rgba(0,0,0,0.1);">
                            <table style="width: 100%; border-collapse: collapse;">
                                <thead>
                                    <tr style="background: #f6f8fa;">
                                        <th style="padding: 12px; text-align: left; font-weight: 600; color: #24292e; border-bottom: 2px solid #e1e4e8; width: 180px;">Data/Hora</th>
                                        <th style="padding: 12px; text-align: left; font-weight: 600; color: #24292e; border-bottom: 2px solid #e1e4e8; width: 150px;">Ação</th>
                                        <th style="padding: 12px; text-align: left; font-weight: 600; color: #24292e; border-bottom: 2px solid #e1e4e8;">Detalhes</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    ${logRows}
                                </tbody>
                            </table>
                        </div>
                    `}
                </div>
            </div>
        `;

        mainContent.scrollTop = 0;
    } catch (error) {
        mainContent.innerHTML = `
            <div class="empty-state">
                <div class="empty-state-icon">❌</div>
                <h2>Erro ao carregar logs</h2>
                <p>${error.message}</p>
            </div>
        `;
    }
}

// ============ ESTATÍSTICAS ============

async function showStatistics() {
    const mainContent = document.getElementById('main-content');

    try {
        const result = await apiCall('/stats');
        const stats = result.data;

        const { overview, bySpecialty, analysis } = stats;

        // Calcula porcentagens
        const specialtyRows = bySpecialty.map(spec => {
            const percentage = ((spec.cards / overview.cards) * 100).toFixed(1);
            return `
                <tr>
                    <td style="padding: 10px; border-bottom: 1px solid #e1e4e8;">${spec.name}</td>
                    <td style="padding: 10px; border-bottom: 1px solid #e1e4e8; text-align: center;">${spec.decks}</td>
                    <td style="padding: 10px; border-bottom: 1px solid #e1e4e8; text-align: center;">${spec.cards}</td>
                    <td style="padding: 10px; border-bottom: 1px solid #e1e4e8; text-align: center;">${spec.images}</td>
                    <td style="padding: 10px; border-bottom: 1px solid #e1e4e8; text-align: center;">
                        <div style="background: linear-gradient(90deg, #667eea ${percentage}%, #e1e4e8 ${percentage}%); padding: 5px; border-radius: 4px;">
                            ${percentage}%
                        </div>
                    </td>
                </tr>
            `;
        }).join('');

        mainContent.innerHTML = `
            <div class="content-header">
                <h2>📊 Estatísticas do Sistema</h2>
                <div class="breadcrumb">Visão geral completa dos flashcards</div>
            </div>

            <div class="stats-container">
                <!-- Visão Geral -->
                <div class="stats-section">
                    <h3 style="margin-bottom: 20px; color: #24292e;">Visão Geral</h3>
                    <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 20px; margin-bottom: 30px;">
                        <div class="stat-card">
                            <div class="stat-number">${overview.cards}</div>
                            <div class="stat-label">Total de Flashcards</div>
                        </div>
                        <div class="stat-card">
                            <div class="stat-number">${overview.decks}</div>
                            <div class="stat-label">Total de Decks</div>
                        </div>
                        <div class="stat-card">
                            <div class="stat-number">${overview.specialties}</div>
                            <div class="stat-label">Especialidades</div>
                        </div>
                        <div class="stat-card">
                            <div class="stat-number">${overview.images}</div>
                            <div class="stat-label">Total de Imagens</div>
                        </div>
                        <div class="stat-card">
                            <div class="stat-number">${overview.avgCardsPerDeck}</div>
                            <div class="stat-label">Média Cards/Deck</div>
                        </div>
                    </div>
                </div>

                <!-- Análise -->
                <div class="stats-section" style="margin-bottom: 30px;">
                    <h3 style="margin-bottom: 20px; color: #24292e;">Análise</h3>
                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 20px;">
                        <div style="background: #e8f5e9; border-left: 4px solid #4caf50; padding: 15px; border-radius: 6px;">
                            <div style="font-weight: bold; color: #388e3c; margin-bottom: 5px;">🏆 Maior Deck</div>
                            <div style="font-size: 1.1em; margin-bottom: 3px;">${analysis.largestDeck.name}</div>
                            <div style="color: #666; font-size: 0.9em;">${analysis.largestDeck.specialty} · ${analysis.largestDeck.cards} flashcards</div>
                        </div>
                        ${analysis.smallestDeck ? `
                        <div style="background: #e3f2fd; border-left: 4px solid #2196f3; padding: 15px; border-radius: 6px;">
                            <div style="font-weight: bold; color: #1976d2; margin-bottom: 5px;">📌 Menor Deck</div>
                            <div style="font-size: 1.1em; margin-bottom: 3px;">${analysis.smallestDeck.name}</div>
                            <div style="color: #666; font-size: 0.9em;">${analysis.smallestDeck.specialty} · ${analysis.smallestDeck.cards} flashcards</div>
                        </div>
                        ` : ''}
                    </div>
                </div>

                <!-- Por Especialidade -->
                <div class="stats-section">
                    <h3 style="margin-bottom: 20px; color: #24292e;">Por Especialidade</h3>
                    <div style="background: white; border-radius: 8px; overflow: hidden; box-shadow: 0 2px 8px rgba(0,0,0,0.1);">
                        <table style="width: 100%; border-collapse: collapse;">
                            <thead>
                                <tr style="background: #f6f8fa;">
                                    <th style="padding: 12px; text-align: left; font-weight: 600; color: #24292e; border-bottom: 2px solid #e1e4e8;">Especialidade</th>
                                    <th style="padding: 12px; text-align: center; font-weight: 600; color: #24292e; border-bottom: 2px solid #e1e4e8;">Decks</th>
                                    <th style="padding: 12px; text-align: center; font-weight: 600; color: #24292e; border-bottom: 2px solid #e1e4e8;">Flashcards</th>
                                    <th style="padding: 12px; text-align: center; font-weight: 600; color: #24292e; border-bottom: 2px solid #e1e4e8;">Imagens</th>
                                    <th style="padding: 12px; text-align: center; font-weight: 600; color: #24292e; border-bottom: 2px solid #e1e4e8;">% do Total</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${specialtyRows}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        `;

        mainContent.scrollTop = 0;
    } catch (error) {
        mainContent.innerHTML = `
            <div class="empty-state">
                <div class="empty-state-icon">❌</div>
                <h2>Erro ao carregar estatísticas</h2>
                <p>${error.message}</p>
            </div>
        `;
    }
}

// ============ DELETAR DECK ============

function confirmDeleteDeck() {
    if (!appState.currentDeck) {
        showToast('Nenhum deck selecionado', 'error');
        return;
    }

    const deckName = appState.currentDeck.deckName || 'este deck';
    const numCards = appState.currentDeck.flashcards.length;

    // Cria modal de confirmação
    const modal = document.createElement('div');
    modal.id = 'delete-deck-modal';
    modal.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        right: 0;
        bottom: 0;
        background: rgba(0, 0, 0, 0.7);
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 10000;
        animation: fadeIn 0.2s;
    `;

    modal.innerHTML = `
        <div style="
            background: white;
            border-radius: 12px;
            padding: 30px;
            max-width: 500px;
            width: 90%;
            box-shadow: 0 10px 40px rgba(0,0,0,0.3);
            animation: slideIn 0.3s;
        ">
            <div style="text-align: center; margin-bottom: 20px;">
                <div style="font-size: 4em; margin-bottom: 10px;">⚠️</div>
                <h2 style="margin: 0 0 10px 0; color: #f44336;">Deletar Deck</h2>
                <p style="color: #666; margin: 0;">Esta ação não pode ser desfeita!</p>
            </div>

            <div style="
                background: #fff3cd;
                border: 2px solid #ffc107;
                border-radius: 8px;
                padding: 15px;
                margin-bottom: 20px;
            ">
                <strong style="color: #856404;">Você está prestes a deletar:</strong>
                <div style="margin-top: 10px; color: #856404;">
                    📚 <strong>${deckName}</strong><br>
                    📊 ${numCards} flashcard${numCards !== 1 ? 's' : ''} será${numCards !== 1 ? 'ão' : ''} perdido${numCards !== 1 ? 's' : ''}
                </div>
            </div>

            <div style="margin-bottom: 20px;">
                <label style="display: block; margin-bottom: 8px; font-weight: 600; color: #333;">
                    Digite o nome do deck para confirmar:
                </label>
                <input
                    type="text"
                    id="confirm-deck-name"
                    placeholder="${deckName}"
                    style="
                        width: 100%;
                        padding: 10px;
                        border: 2px solid #ddd;
                        border-radius: 6px;
                        font-size: 14px;
                        box-sizing: border-box;
                    "
                    autocomplete="off"
                >
            </div>

            <div style="display: flex; gap: 10px; justify-content: flex-end;">
                <button
                    onclick="closeDeleteModal()"
                    class="btn btn-secondary"
                    style="padding: 10px 20px;"
                >
                    ✗ Cancelar
                </button>
                <button
                    onclick="executeDeckDeletion()"
                    class="btn btn-danger"
                    style="padding: 10px 20px;"
                    id="confirm-delete-btn"
                    disabled
                >
                    🗑️ Deletar Permanentemente
                </button>
            </div>
        </div>
    `;

    document.body.appendChild(modal);

    // Habilita botão apenas quando o nome estiver correto
    const input = document.getElementById('confirm-deck-name');
    const confirmBtn = document.getElementById('confirm-delete-btn');

    input.addEventListener('input', (e) => {
        if (e.target.value === deckName) {
            confirmBtn.disabled = false;
            confirmBtn.style.opacity = '1';
        } else {
            confirmBtn.disabled = true;
            confirmBtn.style.opacity = '0.5';
        }
    });

    // Foco no input
    setTimeout(() => input.focus(), 100);

    // Fecha com ESC
    const handleEsc = (e) => {
        if (e.key === 'Escape') {
            closeDeleteModal();
            document.removeEventListener('keydown', handleEsc);
        }
    };
    document.addEventListener('keydown', handleEsc);
}

function closeDeleteModal() {
    const modal = document.getElementById('delete-deck-modal');
    if (modal) {
        modal.remove();
    }
}

async function executeDeckDeletion() {
    if (!appState.currentDeck) return;

    const deckId = appState.currentDeck.id;
    const deckName = appState.currentDeck.deckName;

    try {
        closeDeleteModal();
        showToast('Deletando deck...', 'info');

        await apiCall(`/decks/${deckId}`, {
            method: 'DELETE'
        });

        showToast(`Deck "${deckName}" deletado com sucesso!`, 'success');

        // Limpa estado
        appState.currentDeck = null;

        // Recarrega especialidades
        await loadSpecialties();

        // Mostra tela inicial
        const mainContent = document.getElementById('main-content');
        mainContent.innerHTML = `
            <div class="empty-state">
                <div class="empty-state-icon">📖</div>
                <h2>Deck deletado</h2>
                <p>Selecione outro deck na barra lateral</p>
            </div>
        `;

    } catch (error) {
        showToast('Erro ao deletar deck: ' + error.message, 'error');
    }
}

// ============ DELETAR ESPECIALIDADE ============

function confirmDeleteSpecialty(specialtyId, specialtyName, numDecks) {
    // Encontra a especialidade para obter o número de cards
    const specialty = appState.specialties.find(s => s.id === specialtyId);
    const numCards = specialty ? specialty.numCards : 0;

    // Cria modal de confirmação
    const modal = document.createElement('div');
    modal.id = 'delete-specialty-modal';
    modal.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        right: 0;
        bottom: 0;
        background: rgba(0, 0, 0, 0.7);
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 10000;
        animation: fadeIn 0.2s;
    `;

    modal.innerHTML = `
        <div style="
            background: white;
            border-radius: 12px;
            padding: 30px;
            max-width: 500px;
            width: 90%;
            box-shadow: 0 10px 40px rgba(0,0,0,0.3);
            animation: slideIn 0.3s;
        ">
            <div style="text-align: center; margin-bottom: 20px;">
                <div style="font-size: 4em; margin-bottom: 10px;">⚠️</div>
                <h2 style="margin: 0 0 10px 0; color: #f44336;">Deletar Especialidade</h2>
                <p style="color: #666; margin: 0;">Esta ação não pode ser desfeita!</p>
            </div>

            <div style="
                background: #fff3cd;
                border: 2px solid #ffc107;
                border-radius: 8px;
                padding: 15px;
                margin-bottom: 20px;
            ">
                <strong style="color: #856404;">Você está prestes a deletar:</strong>
                <div style="margin-top: 10px; color: #856404;">
                    📚 <strong>${specialtyName}</strong><br>
                    📂 ${numDecks} deck${numDecks !== 1 ? 's' : ''}<br>
                    📊 ${numCards} flashcard${numCards !== 1 ? 's' : ''} será${numCards !== 1 ? 'ão' : ''} perdido${numCards !== 1 ? 's' : ''}
                </div>
            </div>

            <div style="margin-bottom: 20px;">
                <label style="display: block; margin-bottom: 8px; font-weight: 600; color: #333;">
                    Digite o nome da especialidade para confirmar:
                </label>
                <input
                    type="text"
                    id="confirm-specialty-name"
                    placeholder="${specialtyName}"
                    style="
                        width: 100%;
                        padding: 10px;
                        border: 2px solid #ddd;
                        border-radius: 6px;
                        font-size: 14px;
                        box-sizing: border-box;
                    "
                    autocomplete="off"
                >
            </div>

            <div style="display: flex; gap: 10px; justify-content: flex-end;">
                <button
                    onclick="closeDeleteSpecialtyModal()"
                    class="btn btn-secondary"
                    style="padding: 10px 20px;"
                >
                    ✗ Cancelar
                </button>
                <button
                    onclick="executeSpecialtyDeletion('${specialtyId}', '${specialtyName.replace(/'/g, "\'")}')"
                    class="btn btn-danger"
                    style="padding: 10px 20px;"
                    id="confirm-delete-specialty-btn"
                    disabled
                >
                    🗑️ Deletar Permanentemente
                </button>
            </div>
        </div>
    `;

    document.body.appendChild(modal);

    // Habilita botão apenas quando o nome estiver correto
    const input = document.getElementById('confirm-specialty-name');
    const confirmBtn = document.getElementById('confirm-delete-specialty-btn');

    input.addEventListener('input', (e) => {
        if (e.target.value === specialtyName) {
            confirmBtn.disabled = false;
            confirmBtn.style.opacity = '1';
        } else {
            confirmBtn.disabled = true;
            confirmBtn.style.opacity = '0.5';
        }
    });

    // Foco no input
    setTimeout(() => input.focus(), 100);

    // Fecha com ESC
    const handleEsc = (e) => {
        if (e.key === 'Escape') {
            closeDeleteSpecialtyModal();
            document.removeEventListener('keydown', handleEsc);
        }
    };
    document.addEventListener('keydown', handleEsc);
}

function closeDeleteSpecialtyModal() {
    const modal = document.getElementById('delete-specialty-modal');
    if (modal) {
        modal.remove();
    }
}

async function executeSpecialtyDeletion(specialtyId, specialtyName) {
    try {
        closeDeleteSpecialtyModal();
        showToast('Deletando especialidade...', 'info');

        await apiCall(`/specialties/${specialtyId}`, {
            method: 'DELETE'
        });

        showToast(`Especialidade "${specialtyName}" deletada com sucesso!`, 'success');

        // Limpa estado se o deck atual pertencia a essa especialidade
        if (appState.currentDeck && appState.currentDeck.specialty.id === specialtyId) {
            appState.currentDeck = null;
        }

        // Recarrega especialidades
        await loadSpecialties();

        // Se não há deck selecionado, mostra tela inicial
        if (!appState.currentDeck) {
            const mainContent = document.getElementById('main-content');
            mainContent.innerHTML = `
                <div class="empty-state">
                    <div class="empty-state-icon">📖</div>
                    <h2>Especialidade deletada</h2>
                    <p>Selecione outra especialidade na barra lateral</p>
                </div>
            `;
        }

    } catch (error) {
        showToast('Erro ao deletar especialidade: ' + error.message, 'error');
    }
}

// ============ UTILIDADES ============

async function exportDeckPDF() {
    if (!appState.currentDeck || !appState.currentDeck.id) {
        showToast('Nenhum deck selecionado', 'error');
        return;
    }

    try {
        showToast('Gerando PDF... Isso pode levar alguns segundos.', 'info');

        const response = await fetch(`${API_BASE}/decks/${appState.currentDeck.id}/export-pdf`, {
            method: 'POST'
        });

        if (!response.ok) {
            throw new Error('Erro ao gerar PDF');
        }

        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${appState.currentDeck.deckName || 'deck'}_${Date.now()}.pdf`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);

        showToast('PDF exportado com sucesso!', 'success');
    } catch (error) {
        showToast('Erro ao exportar PDF: ' + error.message, 'error');
    }
}

async function exportSpecialtyPDF(specialtyId) {
    if (!specialtyId) {
        showToast('Especialidade não encontrada', 'error');
        return;
    }

    try {
        showToast('Gerando PDF da especialidade... Isso pode levar alguns segundos.', 'info');

        const response = await fetch(`${API_BASE}/specialties/${specialtyId}/export-pdf`, {
            method: 'POST'
        });

        if (!response.ok) {
            const data = await response.json();
            throw new Error(data.error || 'Erro ao gerar PDF');
        }

        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;

        // Pega o nome da especialidade para o arquivo
        const specialty = appState.specialties.find(s => s.id === specialtyId);
        const specialtyName = specialty ? specialty.nome : 'especialidade';

        a.download = `${specialtyName}_completo_${Date.now()}.pdf`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);

        showToast('✅ PDF da especialidade exportado com sucesso!', 'success');
    } catch (error) {
        console.error('Erro ao exportar PDF da especialidade:', error);
        showToast('Erro ao exportar PDF: ' + error.message, 'error');
    }
}

async function exportAllSpecialties() {
    const totalSpecialties = appState.specialties.length;

    if (totalSpecialties === 0) {
        showToast('Nenhuma especialidade disponível para exportar', 'error');
        return;
    }

    // Confirmação com o usuário
    if (!confirm(`Exportar TODAS as ${totalSpecialties} especialidades em um arquivo ZIP?

Isso pode levar alguns minutos dependendo da quantidade de flashcards.

Os PDFs serão gerados SEM IMAGENS para reduzir o tamanho do arquivo.`)) {
        return;
    }

    try {
        showToast(`📦 Gerando ZIP com ${totalSpecialties} especialidades... Isso pode levar alguns minutos.`, 'info');

        const response = await fetch(`${API_BASE}/export-all-specialties-zip`, {
            method: 'POST'
        });

        if (!response.ok) {
            const data = await response.json();
            throw new Error(data.error || 'Erro ao gerar ZIP');
        }

        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `flashcards_completo_${Date.now()}.zip`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);

        showToast(`✅ ZIP exportado com sucesso! ${totalSpecialties} especialidades incluídas.`, 'success');
    } catch (error) {
        console.error('Erro ao exportar ZIP completo:', error);
        showToast('Erro ao exportar ZIP: ' + error.message, 'error');
    }
}

async function generateModifiedPDF(modifiedCardIds, newCardIds = [], deletedCardIds = []) {
    if (!appState.currentDeck || !appState.currentDeck.id) {
        showToast('Nenhum deck selecionado', 'error');
        return;
    }

    try {
        const response = await fetch(`${API_BASE}/decks/${appState.currentDeck.id}/export-modified-pdf`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                modifiedCardIds,
                newCardIds,
                deletedCardIds
            })
        });

        if (!response.ok) {
            throw new Error('Erro ao gerar PDF de modificações');
        }

        // Extrai o nome do arquivo do cabeçalho Content-Disposition
        const contentDisposition = response.headers.get('Content-Disposition');
        let filename = 'modificacoes.pdf';
        if (contentDisposition) {
            const filenameMatch = contentDisposition.match(/filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/);
            if (filenameMatch && filenameMatch[1]) {
                filename = decodeURIComponent(filenameMatch[1].replace(/['"]/g, ''));
            }
        }

        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.style.display = 'none';
        a.href = url;
        a.download = filename;

        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);

        showToast('📄 PDF de modificações gerado com sucesso!', 'success');
    } catch (error) {
        console.error('Erro ao gerar PDF de modificações:', error);
        showToast('Erro ao gerar PDF de modificações: ' + error.message, 'error');
    }
}

function updateEditedCount() {
    const badge = document.getElementById('stats-badge');
    const count = appState.editedCards.size;

    document.getElementById('edited-count').textContent =
        `${count} editado${count !== 1 ? 's' : ''}`;

    if (count > 0) {
        badge.classList.add('has-edits');
    } else {
        badge.classList.remove('has-edits');
    }
}

function updateRegenerateButton() {
    const btn = document.getElementById('regenerate-pdf-btn');
    if (!btn) return;

    const modifiedCount = appState.currentDeck?.lastModifiedCards?.length || 0;
    const newCount = appState.currentDeck?.newCards?.length || 0;
    const deletedCount = appState.currentDeck?.deletedCards?.length || 0;
    const totalCount = modifiedCount + newCount + deletedCount;

    if (totalCount > 0) {
        btn.style.display = 'inline-block';

        // Adiciona informação da data no tooltip
        if (appState.currentDeck.lastModifiedTimestamp) {
            const date = new Date(appState.currentDeck.lastModifiedTimestamp);
            const dateStr = date.toLocaleDateString('pt-BR') + ' às ' + date.toLocaleTimeString('pt-BR');
            btn.title = `Regenera o PDF com ${totalCount} modificaç${totalCount === 1 ? 'ão' : 'ões'} salva${totalCount === 1 ? '' : 's'} em ${dateStr}`;
        }
    } else {
        btn.style.display = 'none';
    }
}

async function regenerateLastPDF() {
    const modifiedCardIds = appState.currentDeck?.lastModifiedCards || [];
    const newCardIds = appState.currentDeck?.newCards || [];
    const deletedCardIds = appState.currentDeck?.deletedCards || [];
    const totalCount = modifiedCardIds.length + newCardIds.length + deletedCardIds.length;

    if (totalCount === 0) {
        showToast('Não há modificações registradas para regenerar', 'info');
        return;
    }

    const count = totalCount;
    const date = appState.currentDeck.lastModifiedTimestamp ?
        new Date(appState.currentDeck.lastModifiedTimestamp).toLocaleString('pt-BR') :
        'desconhecida';

    if (!confirm(`Regenerar PDF com ${count} modificaç${count === 1 ? 'ão' : 'ões'} salva${count === 1 ? '' : 's'} em ${date}?`)) {
        return;
    }

    showToast('📄 Regenerando PDF de modificações...', 'info');
    await generateModifiedPDF(
        modifiedCardIds,
        newCardIds,
        deletedCardIds
    );
}

async function exportJSON() {
    try {
        const response = await fetch('/api/export');
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `summary_${Date.now()}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);

        showToast('JSON exportado com sucesso!', 'success');
    } catch (error) {
        showToast('Erro ao exportar JSON: ' + error.message, 'error');
    }
}

async function createBackup() {
    try {
        const result = await apiCall('/backup', { method: 'POST' });
        showToast(`Backup criado: ${result.file}`, 'success');
    } catch (error) {
        showToast('Erro ao criar backup: ' + error.message, 'error');
    }
}

// ============ TOAST NOTIFICATIONS ============

function showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');

    const toast = document.createElement('div');
    toast.className = `toast ${type}`;

    const icons = {
        success: '✓',
        error: '✗',
        info: 'ℹ'
    };

    toast.innerHTML = `
        <div class="toast-icon">${icons[type] || icons.info}</div>
        <div class="toast-message">${message}</div>
    `;

    container.appendChild(toast);

    setTimeout(() => {
        toast.style.opacity = '0';
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

// ============ MODAL DE ADIÇÃO DE CARD ============

function showAddCardModal() {
    const modalHTML = `
        <div id="add-card-modal">
            <div class="modal-content">
                <h2>➕ Adicionar Novo Card</h2>

                <label style="display: block; margin-top: 20px; font-weight: 600;">Pergunta:</label>
                <textarea id="new-card-question" style="width: 100%; min-height: 100px; padding: 10px;
                          border: 2px solid #ddd; border-radius: 6px; font-family: inherit; margin-top: 8px;"></textarea>

                <div style="margin-top: 15px; padding: 15px; background: #f9f9f9; border-radius: 6px;">
                    <h4 style="margin: 0 0 10px 0; font-size: 14px; color: #555;">🖼️ Imagens da Pergunta</h4>
                    <div id="new-card-images-pergunta" style="margin-bottom: 10px;"></div>
                    <button type="button" class="btn btn-secondary btn-sm" onclick="addTempImage('new-card', 'pergunta')">
                        ➕ Adicionar Imagem à Pergunta
                    </button>
                </div>

                <label style="display: block; margin-top: 20px; font-weight: 600;">Resposta:</label>
                <textarea id="new-card-answer" style="width: 100%; min-height: 100px; padding: 10px;
                          border: 2px solid #ddd; border-radius: 6px; font-family: inherit; margin-top: 8px;"></textarea>

                <div style="margin-top: 15px; padding: 15px; background: #f9f9f9; border-radius: 6px;">
                    <h4 style="margin: 0 0 10px 0; font-size: 14px; color: #555;">🖼️ Imagens da Resposta</h4>
                    <div id="new-card-images-resposta" style="margin-bottom: 10px;"></div>
                    <button type="button" class="btn btn-secondary btn-sm" onclick="addTempImage('new-card', 'resposta')">
                        ➕ Adicionar Imagem à Resposta
                    </button>
                </div>

                <div class="modal-actions">
                    <button class="btn btn-success" onclick="executeAddCard()">✓ Criar</button>
                    <button class="btn btn-secondary" onclick="closeAddCardModal()">✗ Cancelar</button>
                </div>
            </div>
        </div>
    `;
    document.body.insertAdjacentHTML('beforeend', modalHTML);
}

function closeAddCardModal() {
    // Limpa imagens temporárias se o usuário cancelar
    clearTempImages('new-card');

    const modal = document.getElementById('add-card-modal');
    if (modal) modal.remove();
}

function executeAddCard() {
    const pergunta = document.getElementById('new-card-question').value.trim();
    const resposta = document.getElementById('new-card-answer').value.trim();

    if (!pergunta || !resposta) {
        showToast('Preencha pergunta e resposta', 'error');
        return;
    }

    // Armazena imagens temporárias antes de fechar modal
    const tempImages = appState.tempImages.get('new-card');

    // Cria card temporário localmente (ainda não salvo no servidor)
    const tempId = `temp_${Date.now()}`;
    const newCard = {
        id: tempId,
        ordem: appState.currentDeck.flashcards.length + 1,
        pergunta,
        resposta,
        perguntaHtml: pergunta,
        respostaHtml: resposta,
        isNew: true,
        isPending: true, // Marca como pendente
        deleted: false,
        imagensLocaisPergunta: [],
        imagensLocaisResposta: [],
        imagensPathPergunta: [],
        imagensPathResposta: [],
        _tempImages: tempImages  // NOVO: guarda referência às imagens temporárias
    };

    // Adiciona ao array de pendências
    appState.pendingAdditions.push(newCard);

    // Adiciona ao deck atual
    appState.currentDeck.flashcards.push(newCard);

    // Remove as imagens temporárias do estado global (foram transferidas para o card)
    appState.tempImages.delete('new-card');

    closeAddCardModal();

    const imageCount = (tempImages?.pergunta?.length || 0) + (tempImages?.resposta?.length || 0);
    if (imageCount > 0) {
        showToast(`Card adicionado com ${imageCount} imagem(ns) (não salvo ainda)`, 'info');
    } else {
        showToast('Card adicionado (não salvo ainda)', 'info');
    }

    // Re-renderiza o deck para mostrar o novo card
    renderDeck(
        appState.currentDeck.specialty,
        appState.currentDeck.deckName,
        '', // disciplinaName não é necessário aqui
        appState.currentDeck.flashcards
    );

    // Atualiza contador de pendências
    updatePendingCount();
}

/**
 * Modal para adicionar card em posição específica
 * @param {number} position - Posição onde o card será inserido (1-indexed)
 */
function showAddCardModalAtPosition(position) {
    const totalCards = appState.currentDeck ? appState.currentDeck.flashcards.length : 0;

    let positionText = '';
    if (position === 1 && totalCards === 0) {
        positionText = 'como primeiro card';
    } else if (position === 1) {
        positionText = 'no início (posição 1)';
    } else if (position > totalCards) {
        positionText = `no final (posição ${position})`;
    } else {
        positionText = `na posição ${position}`;
    }

    const modalHTML = `
        <div id="add-card-modal">
            <div class="modal-content">
                <h2>➕ Adicionar Card ${positionText}</h2>

                <label style="display: block; margin-top: 20px; font-weight: 600;">Pergunta:</label>
                <textarea id="new-card-question" style="width: 100%; min-height: 100px; padding: 10px;
                          border: 2px solid #ddd; border-radius: 6px; font-family: inherit; margin-top: 8px;"></textarea>

                <div style="margin-top: 15px; padding: 15px; background: #f9f9f9; border-radius: 6px;">
                    <h4 style="margin: 0 0 10px 0; font-size: 14px; color: #555;">🖼️ Imagens da Pergunta</h4>
                    <div id="new-card-images-pergunta" style="margin-bottom: 10px;"></div>
                    <button type="button" class="btn btn-secondary btn-sm" onclick="addTempImage('new-card', 'pergunta')">
                        ➕ Adicionar Imagem à Pergunta
                    </button>
                </div>

                <label style="display: block; margin-top: 20px; font-weight: 600;">Resposta:</label>
                <textarea id="new-card-answer" style="width: 100%; min-height: 100px; padding: 10px;
                          border: 2px solid #ddd; border-radius: 6px; font-family: inherit; margin-top: 8px;"></textarea>

                <div style="margin-top: 15px; padding: 15px; background: #f9f9f9; border-radius: 6px;">
                    <h4 style="margin: 0 0 10px 0; font-size: 14px; color: #555;">🖼️ Imagens da Resposta</h4>
                    <div id="new-card-images-resposta" style="margin-bottom: 10px;"></div>
                    <button type="button" class="btn btn-secondary btn-sm" onclick="addTempImage('new-card', 'resposta')">
                        ➕ Adicionar Imagem à Resposta
                    </button>
                </div>

                <div class="modal-actions">
                    <button class="btn btn-success" onclick="executeAddCardAtPosition(${position})">✓ Criar</button>
                    <button class="btn btn-secondary" onclick="closeAddCardModal()">✗ Cancelar</button>
                </div>
            </div>
        </div>
    `;
    document.body.insertAdjacentHTML('beforeend', modalHTML);

    // Foca no campo de pergunta
    setTimeout(() => {
        const questionField = document.getElementById('new-card-question');
        if (questionField) questionField.focus();
    }, 100);
}

/**
 * Executa adição de card na posição específica
 * @param {number} position - Posição de inserção (1-indexed)
 */
function executeAddCardAtPosition(position) {
    const pergunta = document.getElementById('new-card-question').value.trim();
    const resposta = document.getElementById('new-card-answer').value.trim();

    if (!pergunta || !resposta) {
        showToast('Preencha pergunta e resposta', 'error');
        return;
    }

    // Armazena imagens temporárias antes de fechar modal
    const tempImages = appState.tempImages.get('new-card');

    // Cria card temporário
    const tempId = `temp_${Date.now()}`;
    const newCard = {
        id: tempId,
        ordem: position, // Posição desejada
        pergunta,
        resposta,
        perguntaHtml: pergunta,
        respostaHtml: resposta,
        isNew: true,
        isPending: true,
        deleted: false,
        imagensLocaisPergunta: [],
        imagensLocaisResposta: [],
        imagensPathPergunta: [],
        imagensPathResposta: [],
        _tempImages: tempImages  // NOVO: guarda referência às imagens temporárias
    };

    // Insere na posição específica
    insertCardAtPosition(newCard, position);

    // Remove as imagens temporárias do estado global (foram transferidas para o card)
    appState.tempImages.delete('new-card');

    closeAddCardModal();

    const imageCount = (tempImages?.pergunta?.length || 0) + (tempImages?.resposta?.length || 0);
    if (imageCount > 0) {
        showToast(`Card adicionado na posição ${position} com ${imageCount} imagem(ns) (não salvo ainda)`, 'info');
    } else {
        showToast(`Card adicionado na posição ${position} (não salvo ainda)`, 'info');
    }

    // Re-renderiza o deck
    renderDeck(
        appState.currentDeck.specialty,
        appState.currentDeck.deckName,
        '',
        appState.currentDeck.flashcards
    );

    // Atualiza contador de pendências
    updatePendingCount();
}

/**
 * Insere card em posição específica e renumera os demais
 * @param {Object} newCard - Card a ser inserido
 * @param {number} position - Posição de inserção (1-indexed)
 */
function insertCardAtPosition(newCard, position) {
    if (!appState.currentDeck || !appState.currentDeck.flashcards) {
        console.error('Nenhum deck carregado');
        return;
    }

    const flashcards = appState.currentDeck.flashcards;

    // Insere na posição desejada (position - 1 porque array é 0-indexed)
    const insertIndex = Math.max(0, Math.min(position - 1, flashcards.length));
    flashcards.splice(insertIndex, 0, newCard);

    // Renumera todos os cards
    flashcards.forEach((card, idx) => {
        card.ordem = idx + 1;
    });

    // Adiciona ao array de pendências
    appState.pendingAdditions.push(newCard);

    console.log(`✓ Card inserido na posição ${position}, total de cards: ${flashcards.length}`);
}

// ============ LIMPAR MODIFICAÇÕES ============

async function clearAllModifications() {
    const totalChanges = appState.newCards.size + appState.deletedCards.size + appState.editedCards.size;

    if (totalChanges === 0) {
        showToast('Não há modificações para limpar', 'info');
        return;
    }

    const confirmMsg = `Limpar TODAS as ${totalChanges} modificações?

` +
                      `• ${appState.newCards.size} cards novos perderão a marcação
` +
                      `• ${appState.deletedCards.size} cards deletados serão removidos PERMANENTEMENTE
` +
                      `• ${appState.editedCards.size} cards editados perderão a marcação

` +
                      `Esta ação não pode ser desfeita.`;

    if (!confirm(confirmMsg)) {
        return;
    }

    try {
        await apiCall(`/decks/${appState.currentDeck.id}/clear-modifications`, {
            method: 'POST'
        });

        showToast('Modificações limpas com sucesso!', 'success');

        // Limpa estado local
        appState.newCards.clear();
        appState.deletedCards.clear();
        appState.editedCards.clear();

        // Recarrega deck
        await loadDeck(appState.currentDeck.id, appState.currentDeck.specialty);
    } catch (error) {
        showToast('Erro ao limpar modificações: ' + error.message, 'error');
    }
}

























