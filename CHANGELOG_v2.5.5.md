# Changelog v2.5.5 - Correção do Botão "Regenerar Último PDF"

**Data:** 2026-02-06
**Versão:** 2.5.5

## Bug Corrigido

### Botão "Regenerar Último PDF" não aparecia após salvar

**Problema:** Após salvar alterações, o botão "🔄 Regenerar Último PDF" não aparecia, mesmo com modificações acumuladas no backend.

**Causa Raiz:**
No `savePendingEdits()`, após gerar o PDF, o código sobrescrevia `appState.currentDeck.lastModifiedCards` com apenas os IDs do salvamento atual, ignorando os IDs acumulados do backend:

```javascript
// ❌ ERRADO - Sobrescrevia com apenas salvamento atual
appState.currentDeck.lastModifiedCards = modifiedCardIds;  // [1, 5] (apenas este salvamento)
appState.currentDeck.lastModifiedTimestamp = new Date().toISOString();
updateRegenerateButton();  // Chamado com dados incompletos!
```

Depois, `loadDeck()` era chamado e buscava os dados corretos do backend (com IDs acumulados), mas o botão já havia sido atualizado com os dados errados.

## Solução

### Removida atualização prematura do estado local

```javascript
// ✅ CORRETO - Não atualiza localmente, deixa loadDeck() buscar dados corretos
// REMOVIDO:
// appState.currentDeck.lastModifiedCards = modifiedCardIds;
// appState.currentDeck.lastModifiedTimestamp = new Date().toISOString();
// updateRegenerateButton();
```

### Adicionada chamada explícita após loadDeck()

```javascript
// Recarrega o deck (busca dados acumulados do backend)
await loadDeck(appState.currentDeck.id, appState.currentDeck.specialty);

// Atualiza botões com dados corretos (acumulados)
updateClearModsButton();
updateRegenerateButton();  // ✅ Agora com dados acumulados corretos!
```

## Fluxo Corrigido

### Antes (Bugado)
```
1. savePendingEdits() executa
2. trackModifications() → backend acumula: [1, 2, 5, 8]
3. Gera PDF com salvamento atual: [8]
4. Atualiza estado local: lastModifiedCards = [8] ❌
5. updateRegenerateButton() → verifica [8] → mostra botão ✓
6. loadDeck() → busca dados corretos: [1, 2, 5, 8]
7. renderDeck() → updateRegenerateButton() → verifica [1, 2, 5, 8]
8. Botão aparece, mas estava com dados errados no passo 5
```

### Depois (Corrigido)
```
1. savePendingEdits() executa
2. trackModifications() → backend acumula: [1, 2, 5, 8]
3. Gera PDF com salvamento atual: [8]
4. NÃO atualiza estado local ✅
5. loadDeck() → busca dados corretos: [1, 2, 5, 8] ✅
6. renderDeck() → updateRegenerateButton() → verifica [1, 2, 5, 8] ✅
7. updateRegenerateButton() chamado novamente → verifica [1, 2, 5, 8] ✅
8. Botão aparece com dados corretos!
```

## Mudanças no Código

### `public/js/app.js`

#### Linhas ~1537-1546: Removida atualização prematura
**Antes:**
```javascript
console.log('✓ PDF gerado:', filename);

// Atualiza estado local
appState.currentDeck.lastModifiedCards = modifiedCardIds;
appState.currentDeck.lastModifiedTimestamp = new Date().toISOString();

// Atualiza UI para mostrar botão de regenerar
updateRegenerateButton();

showToast(`✅ PDF gerado: ${filename}`, 'success');
```

**Depois:**
```javascript
console.log('✓ PDF gerado:', filename);

// REMOVIDO: Não atualiza estado local aqui pois será atualizado pelo loadDeck()
// que busca os dados acumulados corretos do backend

showToast(`✅ PDF gerado: ${filename}`, 'success');
```

#### Linhas ~1557-1563: Adicionada chamada explícita
**Antes:**
```javascript
await loadDeck(appState.currentDeck.id, appState.currentDeck.specialty);

updateClearModsButton();
```

**Depois:**
```javascript
await loadDeck(appState.currentDeck.id, appState.currentDeck.specialty);

// Atualiza botões após recarregar (dados acumulados agora estão corretos)
updateClearModsButton();
updateRegenerateButton();  // ✅ Atualiza com dados acumulados do backend
```

## Teste de Validação

### Cenário de Teste
```
1. Editar card 1 → Salvar
   Backend: lastModifiedCards = [1]
   Frontend após loadDeck: lastModifiedCards = [1]
   Botão "Regenerar PDF": VISÍVEL ✅

2. Editar card 5 → Salvar
   Backend: lastModifiedCards = [1, 5] (acumulou!)
   Frontend após loadDeck: lastModifiedCards = [1, 5]
   Botão "Regenerar PDF": VISÍVEL ✅
   Tooltip: "Regenera o PDF com 2 modificações salvas em [data]"

3. Clicar "Regenerar Último PDF"
   PDF gerado com: cards 1 e 5 ✅

4. Limpar Modificações
   Backend: lastModifiedCards = []
   Frontend após loadDeck: lastModifiedCards = []
   Botão "Regenerar PDF": OCULTO ✅
```

## Verificação no Console

Após salvar, verifique o console (F12):
```
✓ Rastreamento salvo para deck deck-123:
  Neste salvamento: 1 editados, 0 novos, 0 deletados
  Total acumulado: 2 editados, 0 novos, 0 deletados  ← Backend acumulou!
🔄 Recarregando deck para exibir imagens...
```

Depois verifique `appState.currentDeck.lastModifiedCards`:
```javascript
console.log(appState.currentDeck.lastModifiedCards);
// Deve mostrar: [1, 5]  ← Acumulado do backend!
```

## Impacto

**Antes:**
- Botão não aparecia após salvar (ou aparecia inconsistentemente)
- Usuário não sabia que podia regenerar o PDF
- Confusão sobre estado das modificações

**Depois:**
- ✅ Botão aparece corretamente após cada salvamento
- ✅ Tooltip mostra contagem precisa de modificações acumuladas
- ✅ Estado do frontend sincronizado com backend
- ✅ Experiência de usuário consistente

## Compatibilidade

- ✅ Compatível com v2.5.4 (acumulação de modificações)
- ✅ Não requer migração de dados
- ✅ Funciona retroativamente com decks existentes
- ✅ Backend inalterado (bug estava apenas no frontend)

## Conclusão

A versão 2.5.5 corrige o bug que impedia o botão "Regenerar Último PDF" de aparecer após salvar alterações. Agora o frontend busca corretamente os dados acumulados do backend e exibe o botão quando há modificações registradas.
