# Changelog v2.5.4 - Acumulação de Modificações no PDF

**Data:** 2026-02-06
**Versão:** 2.5.4

## Mudança Implementada

### PDF de Modificações Agora Acumula Histórico

**Requisito:** Todas as alterações feitas pelo usuário devem ser acumuladas no histórico de modificações até clicar em "Limpar Modificações". O PDF deve conter todas as modificações desde o último "Limpar".

**Comportamento Anterior:**
```
1. Edita card 1 → Salva → lastModifiedCards = [1]
2. Deleta card 20 → Salva → lastModifiedCards = [20] ❌ (sobrescreveu!)
3. Regenerar PDF → Mostra apenas card 20 ❌ (perdeu o card 1!)
```

**Comportamento Novo:**
```
1. Edita card 1 → Salva → lastModifiedCards = [1]
2. Deleta card 20 → Salva → lastModifiedCards = [1] ✅ (acumulou!)
3. Edita card 5 → Salva → lastModifiedCards = [1, 5] ✅ (acumulou!)
4. Regenerar PDF → Mostra cards 1 e 5 editados + card 20 deletado ✅
5. Limpar Modificações → Histórico zerado, recomeça do zero
```

## Mudanças no Código

### Backend: `server/controllers/flashcards.js`

#### Função: `trackModifications()`
**Linhas:** ~1744-1746

**Antes:**
```javascript
// Armazena os IDs dos cards modificados, novos e deletados
deckData.lastModifiedCards = modified;  // ❌ SOBRESCREVE
deckData.newCards = [...new Set([...(deckData.newCards || []), ...newCards])];  // ✅ ACUMULA
deckData.deletedCards = [...new Set([...(deckData.deletedCards || []), ...deleted])];  // ✅ ACUMULA
```

**Depois:**
```javascript
// MODIFICADO: Acumula os IDs dos cards modificados (não sobrescreve)
// Todas as modificações são acumuladas até clicar em "Limpar Modificações"
deckData.lastModifiedCards = [...new Set([...(deckData.lastModifiedCards || []), ...modified])];  // ✅ ACUMULA
deckData.newCards = [...new Set([...(deckData.newCards || []), ...newCards])];  // ✅ ACUMULA
deckData.deletedCards = [...new Set([...(deckData.deletedCards || []), ...deleted])];  // ✅ ACUMULA
```

**Explicação da Mudança:**
```javascript
// Antes (sobrescreve)
deckData.lastModifiedCards = modified;

// Depois (acumula)
deckData.lastModifiedCards = [
    ...new Set([                              // Remove duplicatas
        ...(deckData.lastModifiedCards || []), // Cards modificados anteriormente
        ...modified                            // Novos cards modificados neste salvamento
    ])
];
```

**Por que usar `Set`?**
- Remove IDs duplicados (se o mesmo card for editado várias vezes)
- Mantém apenas uma entrada por card
- Garante que cada card modificado apareça apenas 1 vez no PDF

#### Logs Atualizados
**Linhas:** ~1751-1754

**Antes:**
```javascript
console.log(`✓ Rastreamento salvo para deck ${id}: ${modified.length} editados, ${newCards.length} novos, ${deleted.length} deletados`);
```

**Depois:**
```javascript
console.log(`✓ Rastreamento salvo para deck ${id}:`);
console.log(`  Neste salvamento: ${modified.length} editados, ${newCards.length} novos, ${deleted.length} deletados`);
console.log(`  Total acumulado: ${deckData.lastModifiedCards.length} editados, ${deckData.newCards.length} novos, ${deckData.deletedCards.length} deletados`);
```

**Benefício:**
- Mostra claramente quantas modificações foram feitas neste salvamento
- Mostra o total acumulado desde o último "Limpar Modificações"

### Frontend: Sem Mudanças Necessárias

A função `regenerateLastPDF()` já utiliza os dados do backend:
```javascript
async function regenerateLastPDF() {
    // ...
    await generateModifiedPDF(
        appState.currentDeck.lastModifiedCards || [],  // ✅ Vem do backend (acumulado)
        appState.currentDeck.newCards || [],           // ✅ Vem do backend (acumulado)
        appState.currentDeck.deletedCards || []        // ✅ Vem do backend (acumulado)
    );
}
```

## Fluxo de Uso Atualizado

### Cenário Completo

```
Estado Inicial: Histórico vazio
  lastModifiedCards = []
  newCards = []
  deletedCards = []

─────────────────────────────────────────────────────────────

Ação 1: Criar card novo (ID: 100)
  → Salvar Alterações

Backend:
  lastModifiedCards = []
  newCards = [100] ✅
  deletedCards = []

Regenerar PDF → Mostra: [Card 100 NOVO]

─────────────────────────────────────────────────────────────

Ação 2: Editar card 1
  → Salvar Alterações

Backend:
  lastModifiedCards = [1] ✅ (acumulou)
  newCards = [100] ✅ (manteve)
  deletedCards = []

Regenerar PDF → Mostra: [Card 100 NOVO, Card 1 EDITADO]

─────────────────────────────────────────────────────────────

Ação 3: Editar card 5 e deletar card 20
  → Salvar Alterações

Backend:
  lastModifiedCards = [1, 5] ✅ (acumulou)
  newCards = [100] ✅ (manteve)
  deletedCards = [20] ✅ (acumulou)

Regenerar PDF → Mostra: [Card 100 NOVO, Cards 1 e 5 EDITADOS, Card 20 DELETADO]

─────────────────────────────────────────────────────────────

Ação 4: Editar card 1 novamente
  → Salvar Alterações

Backend:
  lastModifiedCards = [1, 5] ✅ (Set remove duplicata)
  newCards = [100] ✅
  deletedCards = [20] ✅

Regenerar PDF → Mostra: [Card 100 NOVO, Cards 1 e 5 EDITADOS, Card 20 DELETADO]
(Card 1 aparece apenas 1 vez, mesmo sendo editado 2 vezes)

─────────────────────────────────────────────────────────────

Ação 5: Limpar Modificações

Backend limpa tudo:
  lastModifiedCards = [] ✅
  newCards = [] ✅
  deletedCards = [] ✅

Regenerar PDF → "Não há modificações registradas para regenerar"

─────────────────────────────────────────────────────────────

Ação 6: Criar novo card (ID: 101)
  → Salvar Alterações

Backend (novo histórico):
  lastModifiedCards = []
  newCards = [101] ✅
  deletedCards = []

Regenerar PDF → Mostra: [Card 101 NOVO]
(Histórico recomeçou do zero)
```

## Comportamento da Função "Limpar Modificações"

### Backend: `clearModifications()`
**Linhas:** ~2333-2337

```javascript
// Limpa flags de novos
deckData.flashcards.forEach(card => {
    if (deckData.newCards && deckData.newCards.includes(card.id)) {
        card.isNew = false;  // Remove flag "novo"
    }
});

// Remove permanentemente cards deletados (hard delete)
deckData.flashcards = deckData.flashcards.filter(c => !c.deleted);

// Renumera cards
deckData.flashcards.forEach((card, idx) => {
    card.ordem = idx + 1;
});

// Limpa arrays de rastreamento
deckData.lastModifiedCards = [];  // ✅ Zera histórico de edições
deckData.newCards = [];            // ✅ Zera histórico de novos
deckData.deletedCards = [];        // ✅ Zera histórico de deleções
deckData.lastChangeTimestamp = null;
deckData.lastModifiedTimestamp = null;
```

**Efeitos:**
1. Remove badges "🟢 NOVO" dos cards
2. Deleta permanentemente cards marcados como deletados
3. Renumera os cards restantes
4. **Zera todo o histórico de modificações**
5. Próximo salvamento inicia novo histórico

## Casos de Teste

### ✅ Teste 1: Acumulação Básica
```
1. Editar card 1 → Salvar
2. Verificar console: "Total acumulado: 1 editados"
3. Editar card 5 → Salvar
4. Verificar console: "Total acumulado: 2 editados"
5. Regenerar PDF
6. Verificar PDF: Deve conter cards 1 e 5
```

### ✅ Teste 2: Editar Mesmo Card Múltiplas Vezes
```
1. Editar card 10 → Salvar
2. Verificar console: "Total acumulado: 1 editados"
3. Editar card 10 novamente → Salvar
4. Verificar console: "Total acumulado: 1 editados" (não duplicou!)
5. Regenerar PDF
6. Verificar PDF: Card 10 aparece apenas 1 vez
```

### ✅ Teste 3: Mistura de Operações
```
1. Criar card novo (ID: 50) → Salvar
2. Editar card 3 → Salvar
3. Deletar card 7 → Salvar
4. Verificar console:
   - Total acumulado: 1 editados, 1 novos, 1 deletados
5. Regenerar PDF
6. Verificar PDF: Mostra card 50 (novo), card 3 (editado), card 7 (deletado)
```

### ✅ Teste 4: Limpar Modificações e Recomeçar
```
1. Editar cards 1, 2, 3 → Salvar
2. Verificar: "Total acumulado: 3 editados"
3. Limpar Modificações
4. Verificar: Histórico zerado
5. Editar card 10 → Salvar
6. Verificar: "Total acumulado: 1 editados"
7. Regenerar PDF
8. Verificar PDF: Mostra apenas card 10 (não mostra 1, 2, 3)
```

### ✅ Teste 5: Acumulação Entre Sessões
```
1. Editar card 5 → Salvar
2. Fechar navegador
3. Reabrir aplicação
4. Carregar mesmo deck
5. Verificar: Botão "Regenerar Último PDF" visível
6. Editar card 8 → Salvar
7. Regenerar PDF
8. Verificar PDF: Mostra cards 5 e 8 (acumulou entre sessões!)
```

## Logs no Console

### Durante Salvamento
```
✓ Rastreamento salvo para deck deck-id:
  Neste salvamento: 2 editados, 1 novos, 0 deletados
  Total acumulado: 5 editados, 3 novos, 1 deletados
```

**Interpretação:**
- Neste salvamento: 2 cards foram editados, 1 card foi criado
- Total desde último "Limpar": 5 cards editados (acumulados), 3 novos, 1 deletado

### Ao Regenerar PDF
```
🔍 Gerando PDF com:
  modifiedCardIds: [1, 5, 8, 12, 15]  // 5 cards editados
  newCardIds: [100, 101, 102]          // 3 cards novos
  deletedCardIds: [20]                 // 1 card deletado
```

## Vantagens da Implementação

1. **Histórico Completo**
   - PDF contém todas as modificações desde o último "Limpar"
   - Nada é perdido entre salvamentos

2. **Controle Total**
   - Usuário decide quando resetar o histórico (via "Limpar Modificações")
   - Pode acumular modificações por dias/semanas se desejar

3. **Sem Duplicatas**
   - `Set` garante que cada card aparece apenas 1 vez
   - Editar mesmo card 10 vezes = 1 entrada no PDF

4. **Persistência**
   - Histórico sobrevive a recarregamento de página
   - Acumula mesmo entre sessões diferentes

5. **Rastreamento Detalhado**
   - Logs mostram claramente salvamentos individuais vs. total acumulado
   - Facilita debug e entendimento do estado

## Compatibilidade

- ✅ Compatível com todas as versões anteriores (2.5.0 - 2.5.3)
- ✅ Não requer migração de dados existentes
- ✅ Decks que já têm `lastModifiedCards` continuam funcionando
- ✅ Decks sem histórico iniciam com arrays vazios

## Observações Importantes

### Quando o Histórico é Zerado

O histórico de modificações é zerado **APENAS** quando:
1. Usuário clica em "🧹 Limpar Modificações" explicitamente
2. Histórico é removido manualmente do `summary.json`

### Quando o Histórico NÃO é Zerado

O histórico **NÃO** é zerado quando:
- ❌ Usuário recarrega a página (F5)
- ❌ Usuário fecha e reabre o navegador
- ❌ Usuário troca de deck e volta
- ❌ Usuário salva alterações múltiplas vezes
- ❌ Usuário regenera o PDF

## Conclusão

A versão 2.5.4 implementa **acumulação de modificações** no histórico. Todas as alterações feitas pelo usuário são acumuladas até que ele clique em "Limpar Modificações", garantindo que o PDF de modificações contenha um histórico completo e preciso de todas as mudanças realizadas.

Isso torna o sistema mais útil para revisões incrementais e permite que usuários mantenham um registro completo de suas alterações ao longo do tempo.
