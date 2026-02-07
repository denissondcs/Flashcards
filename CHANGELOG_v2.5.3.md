# Changelog v2.5.3 - Contagem Correta de Alterações

**Data:** 2026-02-06
**Versão:** 2.5.3

## Problema Corrigido

### Múltiplas modificações no mesmo card contavam como alterações separadas

**Sintoma:** Ao editar um card novo (temporário) várias vezes antes de salvar, a contagem de alterações pendentes podia aumentar incorretamente.

**Cenário Problemático:**
```
1. Criar card novo → pendingAdditions = [card1] → "1 alteração não salva" ✅
2. Editar texto do card1 → pendingEdits.set(card1) → "2 alterações não salvas" ❌
3. Adicionar imagem ao card1 → _tempImages → "2 alterações não salvas" ✅
```

**Resultado Esperado:** Todas as modificações no card1 = **1 alteração**

**Causa Raiz:**
- Função `saveCard()` não verificava se o card era temporário (ID começando com `temp_`)
- Cards temporários eram adicionados tanto em `pendingAdditions` quanto em `pendingEdits`
- Isso causava duplicação na contagem

## Solução Implementada

### Modificação em `saveCard()`

**Antes:**
```javascript
async function saveCard(cardId) {
    const pergunta = ...;
    const resposta = ...;

    // Sempre adicionava ao pendingEdits
    appState.pendingEdits.set(cardId, { pergunta, resposta });

    // ... resto do código
}
```

**Depois:**
```javascript
async function saveCard(cardId) {
    const pergunta = ...;
    const resposta = ...;

    // NOVO: Verifica se é um card temporário
    const isTemp = cardId.startsWith('temp_');

    if (isTemp) {
        // Card novo: atualiza diretamente no pendingAdditions
        // NÃO adiciona ao pendingEdits (evita duplicação)
        const card = appState.pendingAdditions.find(c => c.id === cardId);
        if (card) {
            card.pergunta = pergunta;
            card.resposta = resposta;
            card.perguntaHtml = pergunta;
            card.respostaHtml = resposta;
            console.log(`📝 Card temporário ${cardId} atualizado em pendingAdditions`);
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
    }

    // ... resto do código
}
```

## Regras de Contagem Atualizadas

### Cards Novos (Temporários - ID `temp_*`)
- **Estado:** `pendingAdditions` (array)
- **Contagem:** 1 alteração por card, independente de quantas vezes for editado
- **Modificações incluídas:**
  - Texto inicial (pergunta/resposta)
  - Edições de texto
  - Imagens temporárias (`_tempImages`)

**Exemplo:**
```
1. Criar card novo com texto → count = 1
2. Editar texto do card → count = 1 (ainda!)
3. Adicionar 2 imagens → count = 1 (ainda!)
4. Editar texto novamente → count = 1 (ainda!)
```

### Cards Existentes (ID numérico)
- **Estado:** `pendingEdits` (Map)
- **Contagem:** 1 alteração por card, independente de quantas vezes for editado
- **Modificações incluídas:**
  - Edições de texto

**Exemplo:**
```
1. Editar card #22 → pendingEdits.set(22, ...) → count = 1
2. Editar card #22 novamente → pendingEdits.set(22, ...) → count = 1 (ainda!)
3. Editar card #23 → pendingEdits.set(23, ...) → count = 2
4. Editar card #22 de novo → pendingEdits.set(22, ...) → count = 2 (ainda!)
```

**Nota:** Adicionar imagens a cards existentes **não** adiciona ao `pendingEdits` porque as imagens vão direto para o servidor via `uploadImage()` → `refreshCardImages()`.

### Cards Deletados
- **Estado:** `pendingDeletions` (Set)
- **Contagem:** 1 alteração por card deletado

### Reordenação
- **Estado:** `hasLocalReorder` (boolean)
- **Contagem:** 0 ou 1 (todas as reordenações juntas = 1 alteração)

## Fórmula de Contagem

```javascript
const count = appState.pendingEdits.size +          // Cards existentes editados
              appState.pendingAdditions.length +    // Cards novos
              appState.pendingDeletions.size +      // Cards deletados
              (appState.hasLocalReorder ? 1 : 0);  // Reordenação (todas = 1)
```

**Garantias:**
- ✅ `pendingEdits` é um **Map** → sobrescreve se já existir → 1 alteração por card
- ✅ `pendingAdditions` é um **Array** → objeto único por card → 1 alteração por card
- ✅ `pendingDeletions` é um **Set** → valores únicos → 1 alteração por card
- ✅ Cards temporários **NÃO** vão para `pendingEdits` → sem duplicação

## Testes de Validação

### ✅ Teste 1: Editar card novo múltiplas vezes
```
1. Criar card novo
2. Verificar: "1 alteração não salva"
3. Editar o card novo (mudar texto)
4. Salvar edição
5. Verificar: "1 alteração não salva" (não mudou!)
6. Editar novamente
7. Salvar edição
8. Verificar: "1 alteração não salva" (ainda 1!)
```

### ✅ Teste 2: Adicionar imagens a card novo
```
1. Criar card novo
2. Verificar: "1 alteração não salva"
3. Editar o card
4. Adicionar 2 imagens temporárias
5. Salvar edição
6. Verificar: "1 alteração não salva" (ainda 1!)
```

### ✅ Teste 3: Editar card existente múltiplas vezes
```
1. Editar card #22
2. Salvar em memória
3. Verificar: "1 alteração não salva"
4. Editar card #22 novamente
5. Salvar em memória
6. Verificar: "1 alteração não salva" (sobrescreveu!)
```

### ✅ Teste 4: Editar múltiplos cards
```
1. Editar card #22 → "1 alteração não salva"
2. Editar card #23 → "2 alterações não salvas"
3. Editar card #22 novamente → "2 alterações não salvas" (não aumentou!)
4. Editar card #24 → "3 alterações não salvas"
```

### ✅ Teste 5: Combinação de operações
```
1. Criar card novo → "1 alteração"
2. Editar card novo → "1 alteração" (ainda!)
3. Editar card existente #22 → "2 alterações"
4. Deletar card #23 → "3 alterações"
5. Editar card #22 novamente → "3 alterações" (não aumentou!)
6. Reordenar cards → "4 alterações" (reordenação = +1)
```

## Logs de Debug Adicionados

```javascript
// Em saveCard() para card temporário
console.log(`📝 Card temporário ${cardId} atualizado em pendingAdditions`);

// Em saveCard() para card existente
console.log(`📝 Card ${cardId} adicionado/atualizado em pendingEdits`);

// Em updatePendingCount() (já existente)
console.log('📊 updatePendingCount() chamado:');
console.log('   pendingEdits:', appState.pendingEdits.size);
console.log('   pendingAdditions:', appState.pendingAdditions.length);
console.log('   pendingDeletions:', appState.pendingDeletions.size);
console.log('   hasLocalReorder:', appState.hasLocalReorder);
console.log('   COUNT TOTAL:', count);
```

## Verificação no Console

Após fazer modificações, abra o console (F12) e verifique os logs:

```
📊 updatePendingCount() chamado:
   pendingEdits: 2
   pendingAdditions: 1
   pendingDeletions: 0
   hasLocalReorder: false
   COUNT TOTAL: 3
```

Isso confirma que:
- 2 cards existentes foram editados
- 1 card novo foi criado
- Total = 3 alterações

## Compatibilidade

- ✅ Compatível com v2.5.0, v2.5.1 e v2.5.2
- ✅ Não requer migração de dados
- ✅ Funciona com todas as funcionalidades existentes
- ✅ Preserva comportamento de upload de imagens
- ✅ Mantém gestão de memória

## Impacto na UX

**Antes:**
- Editar mesmo card várias vezes aumentava contagem (confuso)
- Usuário via "5 alterações" quando só tinha modificado 3 cards

**Depois:**
- Contagem reflete o número real de cards modificados
- Usuário vê "3 alterações" quando modificou 3 cards
- Mais intuitivo e preciso

## Conclusão

A versão 2.5.3 garante que **todas as modificações no mesmo flashcard** (editar texto múltiplas vezes, adicionar imagens, etc.) sejam contadas como **apenas 1 alteração**.

Isso torna a contagem de alterações pendentes mais precisa e intuitiva para o usuário.
