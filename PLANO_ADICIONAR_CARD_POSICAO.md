# 📌 Plano: Adicionar Card em Posição Específica

## 🎯 Objetivo

Permitir que o usuário adicione cards em qualquer posição desejada, sem precisar adicionar no final e depois reordenar.

---

## 📊 Situação Atual vs Nova

### Atual (v2.3.0)
```
┌────────────────────────────────────────┐
│ Header do Deck                         │
│ [➕ Adicionar Card]  [Salvar]  [...]  │ ← Botão fixo no header
└────────────────────────────────────────┘

Card #1
Card #2
Card #3

→ Adiciona sempre no FINAL (posição 4)
→ Usuário precisa arrastar para reordenar
```

### Novo (v2.4.0)
```
┌────────────────────────────────────────┐
│ Header do Deck                         │
│ [Salvar]  [Cancelar]  [Exportar]      │ ← SEM botão fixo
└────────────────────────────────────────┘

[➕] ← Adicionar no INÍCIO (posição 1)

┌─────────────────────────────────────┐
│ Card #1                             │
└─────────────────────────────────────┘

[➕] ← Adicionar ENTRE 1 e 2 (posição 2)

┌─────────────────────────────────────┐
│ Card #2                             │
└─────────────────────────────────────┘

[➕] ← Adicionar ENTRE 2 e 3 (posição 3)

┌─────────────────────────────────────┐
│ Card #3                             │
└─────────────────────────────────────┘

[➕] ← Adicionar no FINAL (posição 4)

→ Clica no [➕] da posição desejada
→ Card é criado exatamente ali
→ Numeração dos outros ajusta automaticamente
```

---

## 🏗️ Arquitetura da Solução

### Componentes Principais

1. **Botão "+" Flutuante**
   - Aparece entre cada card
   - Design minimalista e elegante
   - Hover effect

2. **Sistema de Posicionamento**
   - Cada botão "+" conhece sua posição
   - Modal recebe posição ao abrir
   - Card é inserido na posição correta

3. **Renumeração Automática**
   - Cards subsequentes são renumerados
   - Ordem mantida no estado
   - Visual atualizado imediatamente

---

## 📋 Plano de Implementação Detalhado

### **ETAPA 1: Design e Estilos CSS**

#### 1.1 Criar Botão "+" Estilizado

**Arquivo:** `public/css/style.css`

**Adicionar:**
```css
/* Botão de Adicionar Card em Posição Específica */
.add-card-position {
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 10px 0;
    margin: 10px 0;
    position: relative;
    cursor: pointer;
    transition: all 0.3s ease;
    opacity: 0.3;
}

.add-card-position:hover {
    opacity: 1;
}

.add-card-position::before {
    content: '';
    position: absolute;
    left: 0;
    right: 0;
    top: 50%;
    height: 1px;
    background: linear-gradient(
        to right,
        transparent,
        #d1d5da 20%,
        #d1d5da 80%,
        transparent
    );
    z-index: 0;
}

.add-card-btn {
    position: relative;
    z-index: 1;
    background: white;
    border: 2px dashed #667eea;
    color: #667eea;
    width: 40px;
    height: 40px;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 1.5em;
    font-weight: 300;
    transition: all 0.3s ease;
    cursor: pointer;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

.add-card-btn:hover {
    background: #667eea;
    color: white;
    border-style: solid;
    transform: scale(1.1) rotate(90deg);
    box-shadow: 0 4px 12px rgba(102, 126, 234, 0.3);
}

.add-card-btn::after {
    content: '+';
}

.position-tooltip {
    display: none;
    position: absolute;
    top: -35px;
    left: 50%;
    transform: translateX(-50%);
    background: #2c3e50;
    color: white;
    padding: 6px 12px;
    border-radius: 6px;
    font-size: 0.85em;
    white-space: nowrap;
    z-index: 10;
}

.position-tooltip::after {
    content: '';
    position: absolute;
    bottom: -5px;
    left: 50%;
    transform: translateX(-50%);
    width: 0;
    height: 0;
    border-left: 5px solid transparent;
    border-right: 5px solid transparent;
    border-top: 5px solid #2c3e50;
}

.add-card-position:hover .position-tooltip {
    display: block;
}

/* Animação de entrada */
@keyframes fadeInScale {
    from {
        opacity: 0;
        transform: scale(0.8);
    }
    to {
        opacity: 0.3;
        transform: scale(1);
    }
}

.add-card-position {
    animation: fadeInScale 0.3s ease;
}
```

**Visual esperado:**
```
     ·················································
            ╭───────────────╮
            │       +       │  ← Círculo com "+"
            ╰───────────────╯
                   ↑
              "Adicionar aqui"
     ·················································
```

---

### **ETAPA 2: Modificar Renderização de Cards**

#### 2.1 Atualizar `renderDeck()`

**Arquivo:** `public/js/app.js`

**Localização:** Função `renderDeck()` (linha ~227)

**Modificação:**
```javascript
function renderDeck(specialtyName, deckName, disciplinaName, flashcards) {
    // ... código existente até criar flashcardsContainer ...

    const flashcardsContainer = document.createElement('div');
    flashcardsContainer.className = 'flashcards-container';

    const totalCards = flashcards.length;

    // NOVO: Adiciona botão "+" ANTES do primeiro card
    flashcardsContainer.appendChild(createAddCardButton(1, 'início'));

    // Para cada card, adiciona o card E o botão "+" seguinte
    flashcards.forEach((card, index) => {
        // Adiciona o card
        flashcardsContainer.appendChild(createFlashcardElement(card, totalCards));

        // NOVO: Adiciona botão "+" APÓS este card (para inserir na próxima posição)
        const nextPosition = card.ordem + 1;
        const label = index === flashcards.length - 1 ? 'final' : `entre #${card.ordem} e #${nextPosition}`;
        flashcardsContainer.appendChild(createAddCardButton(nextPosition, label));
    });

    // Se não há cards, só mostra botão de adicionar
    if (flashcards.length === 0) {
        flashcardsContainer.innerHTML = '';
        flashcardsContainer.appendChild(createAddCardButton(1, 'primeiro card'));
    }

    // ... resto do código ...
}
```

---

#### 2.2 Criar Função `createAddCardButton()`

**Arquivo:** `public/js/app.js`

**Adicionar após `createFlashcardElement()`:**

```javascript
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
```

---

### **ETAPA 3: Modificar Modal de Adição**

#### 3.1 Atualizar `showAddCardModal()`

**Arquivo:** `public/js/app.js`

**Modificação:**
```javascript
// ANTIGA função (sem parâmetros)
function showAddCardModal() {
    // ...
}

// NOVA função (aceita posição opcional)
function showAddCardModalAtPosition(position = null) {
    const modal = document.getElementById('add-card-modal');

    // Limpa campos
    document.getElementById('new-card-question').value = '';
    document.getElementById('new-card-answer').value = '';

    // NOVO: Salva posição desejada no modal (data attribute)
    if (position !== null) {
        modal.dataset.insertPosition = position;

        // NOVO: Atualiza título do modal para indicar posição
        const modalTitle = modal.querySelector('h2');
        const totalCards = appState.currentDeck?.flashcards.length || 0;

        if (position === 1) {
            modalTitle.textContent = `➕ Adicionar Card no Início (posição 1)`;
        } else if (position > totalCards) {
            modalTitle.textContent = `➕ Adicionar Card no Final (posição ${position})`;
        } else {
            modalTitle.textContent = `➕ Adicionar Card na Posição ${position}`;
        }
    } else {
        // Fallback: adicionar no final
        modal.dataset.insertPosition = (appState.currentDeck?.flashcards.length || 0) + 1;
        modal.querySelector('h2').textContent = '➕ Adicionar Novo Card';
    }

    modal.style.display = 'flex';
}

// Manter função antiga para compatibilidade (chamadas existentes)
function showAddCardModal() {
    showAddCardModalAtPosition(null);
}
```

---

#### 3.2 Atualizar `addNewCard()`

**Arquivo:** `public/js/app.js`

**Modificação na função de adição:**

```javascript
function addNewCard() {
    const pergunta = document.getElementById('new-card-question').value.trim();
    const resposta = document.getElementById('new-card-answer').value.trim();
    const modal = document.getElementById('add-card-modal');

    if (!pergunta || !resposta) {
        showToast('Preencha pergunta e resposta', 'error');
        return;
    }

    if (!appState.currentDeck) {
        showToast('Nenhum deck carregado', 'error');
        return;
    }

    // NOVO: Obtém posição desejada do modal
    const insertPosition = parseInt(modal.dataset.insertPosition) ||
                          (appState.currentDeck.flashcards.length + 1);

    // Cria card temporário
    const tempId = `temp_${Date.now()}`;
    const newCard = {
        id: tempId,
        pergunta: pergunta,
        resposta: resposta,
        ordem: insertPosition, // NOVO: Define ordem na criação
        imagensPathPergunta: [],
        imagensPathResposta: [],
        isPending: true
    };

    // NOVO: Insere card na posição específica
    insertCardAtPosition(newCard, insertPosition);

    // Adiciona às pendências
    appState.pendingAdditions.push(newCard);

    // Re-renderiza deck
    renderDeck(
        appState.currentDeck.specialty,
        appState.currentDeck.deckName,
        '',
        appState.currentDeck.flashcards
    );

    // Atualiza contadores
    updatePendingCount();

    // Fecha modal
    modal.style.display = 'none';

    showToast(`Card adicionado na posição ${insertPosition}!`, 'success');

    console.log(`✓ Card ${tempId} criado na posição ${insertPosition}`);
}
```

---

#### 3.3 Criar Função `insertCardAtPosition()`

**Arquivo:** `public/js/app.js`

**Adicionar nova função:**

```javascript
/**
 * Insere card em posição específica e renumera os demais
 * @param {Object} newCard - Card a ser inserido
 * @param {number} position - Posição desejada (1-indexed)
 */
function insertCardAtPosition(newCard, position) {
    const flashcards = appState.currentDeck.flashcards;

    // Insere na posição desejada (converte para 0-indexed)
    const index = position - 1;
    flashcards.splice(index, 0, newCard);

    // Renumera TODOS os cards
    flashcards.forEach((card, idx) => {
        card.ordem = idx + 1;
    });

    console.log(`📍 Card inserido na posição ${position}`);
    console.log(`   Total de cards agora: ${flashcards.length}`);
    console.log(`   Ordem final:`, flashcards.map(c => `#${c.ordem}:${c.id}`).join(', '));
}
```

---

### **ETAPA 4: Remover Botão do Header**

#### 4.1 Atualizar `renderDeck()`

**Arquivo:** `public/js/app.js`

**Modificar header do deck (linha ~248):**

```javascript
// ANTES:
deckHeader.innerHTML = `
    <div>
        ...
    </div>
    <div style="display: flex; gap: 10px; flex-wrap: wrap;">
        <button class="btn btn-success" onclick="showAddCardModal()">
            ➕ Adicionar Card
        </button>
        ...
    </div>
`;

// DEPOIS (remover botão de adicionar):
deckHeader.innerHTML = `
    <div>
        ...
    </div>
    <div style="display: flex; gap: 10px; flex-wrap: wrap;">
        <!-- Botão "Adicionar Card" REMOVIDO - agora usa botões "+" entre cards -->
        <button id="save-pending-btn" ...>
            💾 Salvar ...
        </button>
        ...
    </div>
`;
```

---

### **ETAPA 5: Ajustes em Salvamento**

#### 5.1 Verificar `savePendingEdits()`

**Arquivo:** `public/js/app.js`

**Garantir que `pendingAdditions` está na ordem correta:**

```javascript
async function savePendingEdits() {
    // ... código existente ...

    // ETAPA 1: Criar novos cards
    console.log('\n🔹 ETAPA 1: Criar novos cards');

    // NOVO: Ordena pendingAdditions pela ordem antes de criar
    appState.pendingAdditions.sort((a, b) => a.ordem - b.ordem);

    for (const newCard of appState.pendingAdditions) {
        console.log(`  Criando card na posição ${newCard.ordem}:`, newCard.id);
        try {
            const result = await apiCall('/flashcards', {
                method: 'POST',
                body: JSON.stringify({
                    deckId: appState.currentDeck.id,
                    pergunta: newCard.pergunta,
                    resposta: newCard.resposta,
                    ordem: newCard.ordem  // NOVO: Envia ordem ao backend
                })
            });
            // ... resto do código ...
        }
    }

    // ... resto da função ...
}
```

---

### **ETAPA 6: Testes e Validação**

#### 6.1 Casos de Teste

**Teste 1: Adicionar no Início**
```
Situação: Deck com 3 cards
Ação: Clicar no [+] antes do Card #1
Resultado Esperado:
  - Modal abre: "Adicionar Card no Início (posição 1)"
  - Criar card com pergunta/resposta
  - Card aparece na posição 1
  - Cards antigos: 1→2, 2→3, 3→4
```

**Teste 2: Adicionar no Meio**
```
Situação: Deck com 5 cards
Ação: Clicar no [+] entre Card #2 e #3
Resultado Esperado:
  - Modal: "Adicionar Card na Posição 3"
  - Novo card vira #3
  - Cards 3,4,5 viram 4,5,6
```

**Teste 3: Adicionar no Final**
```
Situação: Deck com 4 cards
Ação: Clicar no [+] após Card #4
Resultado Esperado:
  - Modal: "Adicionar Card no Final (posição 5)"
  - Novo card #5 criado
  - Outros cards não mudam numeração
```

**Teste 4: Deck Vazio**
```
Situação: Deck sem cards
Ação: Deck mostra apenas um [+]
Resultado Esperado:
  - Tooltip: "Adicionar primeiro card"
  - Cria card #1
```

**Teste 5: Múltiplas Adições + Salvar**
```
Situação: Adicionar 3 cards em posições diferentes
Ação:
  1. Adicionar na posição 2
  2. Adicionar na posição 1
  3. Adicionar no final
  4. Clicar "Salvar Alterações"
Resultado Esperado:
  - Cards criados no servidor na ordem correta
  - Numeração mantida após reload
```

**Teste 6: Adicionar + Reordenar + Salvar**
```
Situação: Adicionar card e depois arrastar
Ação:
  1. Adicionar na posição 3
  2. Arrastar para posição 1
  3. Salvar
Resultado Esperado:
  - Card criado na posição final (1)
  - Badge de reordenação mostra: 3 → 1
```

---

### **ETAPA 7: Melhorias Opcionais**

#### 7.1 Botão "+" com Animação de Destaque

**CSS adicional:**
```css
/* Pulsa suavemente para chamar atenção */
@keyframes pulse-add-btn {
    0%, 100% {
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
    }
    50% {
        box-shadow: 0 2px 8px rgba(102, 126, 234, 0.3);
    }
}

.add-card-btn {
    animation: pulse-add-btn 3s infinite;
}
```

#### 7.2 Atalho de Teclado

**JavaScript:**
```javascript
// Adicionar listener global
document.addEventListener('keydown', (e) => {
    // Ctrl + I = Insert card at current position
    if (e.ctrlKey && e.key === 'i') {
        e.preventDefault();
        // Abre modal na próxima posição disponível
        const nextPos = (appState.currentDeck?.flashcards.length || 0) + 1;
        showAddCardModalAtPosition(nextPos);
    }
});
```

#### 7.3 Drag and Drop para Reordenar Botões "+"

Permitir arrastar botão "+" para mudar onde quer adicionar (avançado).

---

## 📊 Resumo de Mudanças

### Arquivos Modificados

| Arquivo | Mudanças |
|---------|----------|
| `public/css/style.css` | + Estilos para `.add-card-position`, `.add-card-btn`, tooltip |
| `public/js/app.js` | Modificar `renderDeck()`, adicionar `createAddCardButton()`, `insertCardAtPosition()`, atualizar `showAddCardModal()`, `addNewCard()` |

### Funções Novas

- `createAddCardButton(position, label)` - Cria botão "+"
- `insertCardAtPosition(newCard, position)` - Insere e renumera
- `showAddCardModalAtPosition(position)` - Abre modal com posição

### Funções Modificadas

- `renderDeck()` - Adiciona botões "+" entre cards
- `showAddCardModal()` - Aceita parâmetro de posição
- `addNewCard()` - Insere na posição especificada
- `savePendingEdits()` - Ordena `pendingAdditions` antes de salvar

---

## 🎨 Protótipo Visual

### Antes (Atual)
```
╔═══════════════════════════════════════════════════════════╗
║ Deck: Cardiologia > Arritmias                             ║
║ [➕ Adicionar Card]  [💾 Salvar]  [📄 Exportar]          ║
╚═══════════════════════════════════════════════════════════╝

┌───────────────────────────────────────────────────────────┐
│ Card #1: O que é fibrilação atrial?                      │
└───────────────────────────────────────────────────────────┘

┌───────────────────────────────────────────────────────────┐
│ Card #2: Tratamento de FA                                │
└───────────────────────────────────────────────────────────┘

┌───────────────────────────────────────────────────────────┐
│ Card #3: Classificação de FA                             │
└───────────────────────────────────────────────────────────┘
```

### Depois (Nova UX)
```
╔═══════════════════════════════════════════════════════════╗
║ Deck: Cardiologia > Arritmias                             ║
║ [💾 Salvar]  [↩️ Cancelar]  [📄 Exportar]                ║
╚═══════════════════════════════════════════════════════════╝

     ·················································
            ╭───────────╮  "Adicionar no início"
            │     +     │
            ╰───────────╯
     ·················································

┌───────────────────────────────────────────────────────────┐
│ Card #1: O que é fibrilação atrial?                      │
└───────────────────────────────────────────────────────────┘

     ·················································
            ╭───────────╮  "Adicionar entre #1 e #2"
            │     +     │
            ╰───────────╯
     ·················································

┌───────────────────────────────────────────────────────────┐
│ Card #2: Tratamento de FA                                │
└───────────────────────────────────────────────────────────┘

     ·················································
            ╭───────────╮  "Adicionar entre #2 e #3"
            │     +     │
            ╰───────────╯
     ·················································

┌───────────────────────────────────────────────────────────┐
│ Card #3: Classificação de FA                             │
└───────────────────────────────────────────────────────────┘

     ·················································
            ╭───────────╮  "Adicionar no final"
            │     +     │
            ╰───────────╯
     ·················································
```

---

## ⚡ Benefícios da Nova Abordagem

### UX Melhorada
- ✅ **Menos cliques** - Não precisa adicionar e depois reordenar
- ✅ **Mais intuitivo** - Posição visual clara
- ✅ **Feedback imediato** - Tooltip mostra onde será adicionado

### Performance
- ✅ **Menos operações** - Não precisa de reordenação posterior
- ✅ **Ordem correta desde início** - Array já organizado

### Funcionalidade
- ✅ **Flexibilidade total** - Adiciona em qualquer posição
- ✅ **Renumeração automática** - Sistema cuida da ordem
- ✅ **Compatível com reordenação** - Pode adicionar E arrastar depois

---

## 🚀 Próximos Passos

1. **Implementar Etapa 1** (CSS)
2. **Implementar Etapa 2** (Renderização)
3. **Implementar Etapa 3** (Modal)
4. **Implementar Etapa 4** (Remover botão header)
5. **Implementar Etapa 5** (Salvamento)
6. **Testar** (Todos os casos de teste)
7. **Atualizar versão** (2.3.0 → 2.4.0)
8. **Atualizar changelog**

---

## 📝 Checklist de Implementação

- [ ] Criar estilos CSS para botão "+"
- [ ] Criar função `createAddCardButton()`
- [ ] Modificar `renderDeck()` para inserir botões
- [ ] Criar função `insertCardAtPosition()`
- [ ] Atualizar `showAddCardModal()` para aceitar posição
- [ ] Modificar `addNewCard()` para usar posição
- [ ] Remover botão "Adicionar Card" do header
- [ ] Atualizar `savePendingEdits()` para ordenar
- [ ] Testar todos os cenários
- [ ] Atualizar versão para 2.4.0
- [ ] Atualizar CHANGELOG.md
- [ ] Atualizar modal de versões

---

**Versão planejada:** 2.4.0
**Estimativa:** Grande melhoria de UX
**Impacto:** MINOR (nova funcionalidade compatível)
