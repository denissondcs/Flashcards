# Changelog v2.5.1 - Correções de UI e Gerenciamento de Estado

**Data:** 2026-02-06
**Versão:** 2.5.1

## Problemas Corrigidos

### 1. Imagens não aparecem após salvar novo card
**Problema:** Ao criar um novo card com imagens e clicar em "Salvar Alterações", as imagens não apareciam na tela. Só após F5 (refresh) as imagens eram exibidas.

**Causa:** A função `savePendingEdits()` não recarregava o deck após salvar, então a UI não era atualizada com as novas imagens.

**Solução:** Adicionado reload do deck ao final de `savePendingEdits()`:
```javascript
// NOVO: Recarrega o deck para exibir as imagens dos novos cards
console.log('🔄 Recarregando deck para exibir imagens...');
await loadDeck(appState.currentDeck.id, appState.currentDeck.specialty);
```

### 2. Botão "Limpar Modificações" não aparece após salvar
**Problema:** Após salvar alterações, o botão "🧹 Limpar Modificações" não aparecia automaticamente, mesmo havendo cards novos/editados salvos.

**Causa:** Não havia chamada para atualizar a visibilidade do botão após salvamento.

**Solução:**
1. Criada nova função `updateClearModsButton()`:
```javascript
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
```

2. Chamada adicionada em `savePendingEdits()`:
```javascript
// NOVO: Atualiza botão "Limpar Modificações"
updateClearModsButton();
```

### 3. Cancelar alterações não limpa imagens temporárias
**Problema:** Ao cancelar alterações, imagens temporárias de cards não salvos permaneciam em memória.

**Causa:** A função `cancelPendingEdits()` não limpava o estado de imagens temporárias.

**Solução:** Adicionada limpeza de imagens temporárias em `cancelPendingEdits()`:
```javascript
// NOVO: Limpa imagens temporárias de cards pendentes
console.log('🗑️ Limpando imagens temporárias...');
for (const card of appState.pendingAdditions) {
    if (card._tempImages) {
        console.log(`   Limpando imagens temporárias do card ${card.id}`);
        delete card._tempImages;
    }
}
appState.tempImages.clear();
console.log('✓ Imagens temporárias limpas');
```

### 4. Deletar card temporário não limpa suas imagens
**Problema:** Ao deletar um card temporário (não salvo), suas imagens temporárias permaneciam em memória.

**Causa:** A função `deleteCard()` não verificava se havia imagens temporárias associadas.

**Solução:** Adicionada limpeza de imagens ao deletar card temporário:
```javascript
if (isTemp) {
    // NOVO: Limpa imagens temporárias se houver
    const card = appState.pendingAdditions.find(c => c.id === cardId);
    if (card && card._tempImages) {
        console.log(`🗑️ Limpando imagens temporárias do card deletado ${cardId}`);
        delete card._tempImages;
    }

    // Remove imediatamente do DOM e do estado se for temporário
    document.getElementById(`card-${cardId}`).remove();
    appState.pendingAdditions = appState.pendingAdditions.filter(c => c.id !== cardId);
    appState.currentDeck.flashcards = appState.currentDeck.flashcards.filter(c => c.id !== cardId);
    showToast('Card removido', 'info');
}
```

## Fluxo Completo Atualizado

### Criar e Salvar Card com Imagens

```
1. Usuário clica "Adicionar Card"
2. Preenche pergunta/resposta
3. Adiciona imagens (armazenadas em appState.tempImages)
4. Clica "Criar Card" → card marcado como pendente com _tempImages
5. Clica "Salvar Alterações"
   ↓
6. Card enviado ao servidor → recebe ID real
7. Upload automático das imagens
8. Recarrega deck → imagens aparecem ✅
9. Atualiza botão "Limpar Modificações" → aparece ✅
10. Usuário vê card completo com imagens
```

### Cancelar Alterações

```
1. Usuário cria cards/edita/adiciona imagens
2. Clica "Cancelar Tudo"
   ↓
3. Confirma cancelamento
4. Limpa imagens temporárias de todos os cards pendentes ✅
5. Limpa appState.tempImages ✅
6. Restaura ordem original (se houver reordenação)
7. Recarrega deck → volta ao estado salvo
8. Toast: "Todas as alterações foram canceladas"
```

### Deletar Card Temporário

```
1. Usuário cria card com imagens (não salvo ainda)
2. Decide deletar o card
3. Clica "Deletar" no card
   ↓
4. Limpa imagens temporárias do card ✅
5. Remove card do DOM
6. Remove do appState.pendingAdditions
7. Remove do appState.currentDeck.flashcards
8. Toast: "Card removido"
```

## Mudanças nos Arquivos

### `public/js/app.js`

#### Função Nova: `updateClearModsButton()`
- **Linha:** ~1000
- **Propósito:** Atualiza visibilidade do botão "Limpar Modificações"
- **Lógica:** Exibe se houver cards em newCards, deletedCards ou editedCards

#### Modificação: `savePendingEdits()`
- **Linhas modificadas:** ~1393-1398
- **Adições:**
  - Reload do deck após salvar: `await loadDeck(appState.currentDeck.id, appState.currentDeck.specialty)`
  - Chamada para `updateClearModsButton()`

#### Modificação: `cancelPendingEdits()`
- **Linhas modificadas:** ~1464-1474
- **Adições:**
  - Loop para limpar `_tempImages` de cards pendentes
  - `appState.tempImages.clear()`
  - Logs de debug

#### Modificação: `deleteCard()`
- **Linhas modificadas:** ~1501-1507
- **Adições:**
  - Verificação e limpeza de `_tempImages` ao deletar card temporário
  - Log de debug

## Testes Validados

### ✅ Teste 1: Criar card com imagens e salvar
1. Adicionar card com 2 imagens na pergunta e 1 na resposta
2. Criar card (vê badge "🟢 NOVO")
3. Salvar alterações
4. **Resultado:** Imagens aparecem imediatamente ✅
5. **Resultado:** Botão "Limpar Modificações" aparece ✅

### ✅ Teste 2: Cancelar criação de card com imagens
1. Adicionar card com imagens
2. Criar card
3. Cancelar tudo
4. **Resultado:** Imagens temporárias limpas ✅
5. **Resultado:** Card removido ✅
6. Criar novo card
7. **Resultado:** Sem imagens antigas ✅

### ✅ Teste 3: Deletar card temporário com imagens
1. Criar card com imagens (não salvar)
2. Deletar o card
3. **Resultado:** Imagens temporárias limpas ✅
4. **Resultado:** Card removido do DOM ✅
5. Verificar console
6. **Resultado:** Log de limpeza de imagens ✅

### ✅ Teste 4: Salvar múltiplos cards com imagens
1. Criar 3 cards, cada um com 1-2 imagens
2. Salvar tudo
3. **Resultado:** Todas as imagens aparecem ✅
4. **Resultado:** Botão "Limpar Modificações" visível ✅
5. Recarregar página (F5)
6. **Resultado:** Cards e imagens persistiram ✅

## Melhorias de UX

1. **Feedback Visual Imediato:** Usuário não precisa mais dar F5 para ver as imagens
2. **Estado Consistente:** Botão "Limpar Modificações" sempre reflete o estado atual
3. **Gestão de Memória:** Imagens temporárias são limpas adequadamente
4. **Reversão Completa:** "Cancelar Tudo" realmente cancela tudo, incluindo imagens

## Logs de Debug Adicionados

```javascript
// Em updateClearModsButton()
console.log(`🧹 Botão "Limpar Modificações" exibido (${totalChanges} modificações)`);

// Em savePendingEdits()
console.log('🔄 Recarregando deck para exibir imagens...');

// Em cancelPendingEdits()
console.log('🗑️ Limpando imagens temporárias...');
console.log(`   Limpando imagens temporárias do card ${card.id}`);
console.log('✓ Imagens temporárias limpas');

// Em deleteCard()
console.log(`🗑️ Limpando imagens temporárias do card deletado ${cardId}`);
```

## Compatibilidade

- ✅ Mantém compatibilidade com v2.5.0
- ✅ Não requer migração de dados
- ✅ Funciona com todas as funcionalidades existentes
- ✅ Preserva comportamento de reordenação
- ✅ Preserva geração de PDF

## Próximos Passos

1. Testar em produção com múltiplos usuários
2. Monitorar logs de console para identificar edge cases
3. Considerar adicionar indicador de progresso durante upload de múltiplas imagens
4. Avaliar adicionar preview de imagens antes de criar o card

## Conclusão

A versão 2.5.1 corrige todos os problemas de UI e gestão de estado identificados após a implementação inicial da v2.5.0. O sistema agora:
- Exibe imagens imediatamente após salvar
- Mostra botões de ação no momento correto
- Limpa memória adequadamente
- Fornece experiência de usuário fluida e intuitiva
