# Changelog v2.5.0 - Gerenciamento de Imagens Aprimorado

**Data:** 2026-02-06
**Versão:** 2.5.0

## Resumo das Mudanças

Correção completa do sistema de gerenciamento de imagens em flashcards, resolvendo dois problemas críticos:

1. **Problema:** Mensagem "alterações não salvas" ao adicionar imagem em card existente
2. **Problema:** Impossível adicionar imagens ao criar novo card

## Mudanças Implementadas

### 1. Frontend (`public/js/app.js`)

#### 1.1. Estado da Aplicação
- **Adicionado:** `tempImages: new Map()` ao `appState` para armazenar imagens temporárias antes de salvar o card no servidor

#### 1.2. Novas Funções de Gerenciamento de Imagens Temporárias

##### `addTempImage(cardId, type)`
- Permite adicionar imagens a novos cards antes de salvá-los
- Valida tamanho (máx 5MB) e tipo de arquivo
- Armazena arquivos em memória usando Map

##### `renderTempImagePreview(cardId, file, type, index)`
- Renderiza preview visual das imagens temporárias
- Usa FileReader para converter para base64
- Mostra nome do arquivo e botão de remoção

##### `removeTempImage(cardId, type, index)`
- Remove imagem temporária da lista
- Re-renderiza previews atualizados

##### `clearTempImages(cardId)`
- Limpa todas as imagens temporárias de um card
- Chamada ao cancelar modal de criação

##### `refreshCardImages(cardId)`
- **Nova abordagem:** Atualiza apenas as imagens de um card específico
- Faz requisição GET `/api/flashcards/:id` para buscar dados atualizados
- Atualiza somente containers de imagens no DOM
- **Não recarrega o deck inteiro** - preserva alterações pendentes
- Fallback para `loadDeck()` em caso de erro

##### `renderImagesList(cardId, images, type)`
- Função auxiliar para renderizar lista de imagens
- Usada por `refreshCardImages()`

#### 1.3. Modificações em Modais de Criação

##### `showAddCardModal()`
- **Adicionado:** Seções de upload de imagens para pergunta e resposta
- Interface visual com previews
- Botões para adicionar imagens à pergunta e à resposta

##### `showAddCardModalAtPosition(position)`
- Mesmas adições de `showAddCardModal()`
- Mantém funcionalidade de posicionamento específico

##### `closeAddCardModal()`
- **Modificado:** Agora limpa imagens temporárias ao cancelar
- Chama `clearTempImages('new-card')`

#### 1.4. Modificações em Funções de Criação

##### `executeAddCard()`
- **Modificado:** Armazena referência a imagens temporárias no card
- Adiciona propriedade `_tempImages` ao novo card
- Remove imagens do estado global após transferência
- Mensagem de toast informativa sobre quantidade de imagens

##### `executeAddCardAtPosition(position)`
- Mesmas modificações de `executeAddCard()`
- Mantém lógica de posicionamento

#### 1.5. Modificações em Salvamento

##### `savePendingEdits()` - ETAPA 1
- **Novo fluxo:** Após criar card no servidor e receber ID real:
  1. Verifica se card tem `_tempImages`
  2. Faz upload de cada imagem da pergunta via FormData
  3. Faz upload de cada imagem da resposta via FormData
  4. Remove propriedade `_tempImages` após sucesso
  5. Mostra aviso se upload de imagens falhar

##### `uploadImage(cardId, type)`
- **MUDANÇA CRÍTICA:** Não recarrega mais o deck após upload
- Chama `refreshCardImages(cardId)` em vez de `loadDeck()`
- **Resultado:** Preserva alterações pendentes no editor

##### `deleteImage(cardId, type, index, imageName)`
- **Modificado:** Usa `refreshCardImages()` em vez de `loadDeck()`
- Mesma abordagem de atualização pontual

#### 1.6. Versionamento
- **Atualizado:** Versão para 2.5.0
- **Data:** 2026-02-06 10:00
- **Notas:** "Gerenciamento de imagens aprimorado: upload em novos cards e sem recarregar deck"

### 2. Backend (`server/controllers/flashcards.js`)

#### 2.1. Modificação de `getFlashcard`
- **Adicionado:** Mapeamento de caminhos de imagens para URLs
- Usa função existente `mapImagePaths()` para processar o card
- Retorna `imagensPathPergunta` e `imagensPathResposta` completos
- **Resultado:** Frontend pode exibir imagens atualizadas sem recarregar deck

## Fluxo de Dados

### Fluxo 1: Criar Novo Card com Imagens

```
1. Usuário clica "Adicionar Card"
2. Modal exibe campos de texto + seções de upload
3. Usuário adiciona imagens → armazenadas em appState.tempImages
4. Previews renderizados via FileReader
5. Usuário clica "Criar"
6. Card criado localmente com _tempImages
7. Imagens movidas para o card, removidas do estado global
8. Usuário clica "Salvar Alterações"
9. Card enviado ao servidor, recebe ID real
10. Loop de upload: cada imagem enviada via POST /flashcards/:id/upload-image
11. Card atualizado no DOM com novo ID
12. Imagens persistidas no servidor
```

### Fluxo 2: Adicionar Imagem a Card Existente

```
1. Usuário edita card existente
2. Altera texto (fica em appState.pendingEdits)
3. Clica "Gerenciar Imagens" → "Adicionar Imagem"
4. Seleciona arquivo
5. Upload via POST /flashcards/:id/upload-image
6. refreshCardImages(cardId) busca dados atualizados
7. Atualiza apenas containers de imagens no DOM
8. appState.pendingEdits preservado (texto editado não é perdido)
9. Usuário pode continuar editando ou salvar alterações de texto
```

## Problemas Resolvidos

### ✅ Problema 1: Mensagem "alterações não salvas" ao adicionar imagem
**Causa:** `uploadImage()` chamava `loadDeck()`, que verificava `pendingEdits` e disparava alerta
**Solução:** `uploadImage()` agora chama `refreshCardImages()`, que atualiza apenas o card específico sem verificar pendências

### ✅ Problema 2: Impossível adicionar imagens ao criar novo card
**Causa Sintoma 1:** Modal de criação não tinha seções de upload
**Solução:** Adicionadas seções de upload nos modais `showAddCardModal()` e `showAddCardModalAtPosition()`

**Causa Sintoma 2:** Cards temporários não existiam no servidor, causando erro 404
**Solução:** Sistema de armazenamento temporário (`tempImages`) mantém imagens em memória até card ser salvo e receber ID real

## Testes Recomendados

### Teste 1: Criar novo card com imagens
1. ✅ Clicar em "Adicionar Card"
2. ✅ Preencher pergunta e resposta
3. ✅ Adicionar 1-2 imagens à pergunta
4. ✅ Adicionar 1-2 imagens à resposta
5. ✅ Verificar previews renderizados
6. ✅ Clicar "Criar Card"
7. ✅ Verificar badge "🟢 NOVO" com indicador de imagens
8. ✅ Clicar "Salvar Alterações"
9. ✅ Verificar que imagens foram carregadas
10. ✅ Recarregar página e verificar persistência

### Teste 2: Adicionar imagem a card existente durante edição
1. ✅ Selecionar um card existente
2. ✅ Clicar em "Editar"
3. ✅ Modificar a pergunta ou resposta
4. ✅ Clicar em "Gerenciar Imagens"
5. ✅ Adicionar uma imagem
6. ✅ **Verificar que NÃO aparece mensagem "alterações não salvas"**
7. ✅ Verificar que imagem aparece imediatamente
8. ✅ Verificar que alterações de texto ainda estão pendentes
9. ✅ Clicar "Salvar" para confirmar alterações de texto

### Teste 3: Adicionar imagem sem editar texto
1. ✅ Selecionar um card existente
2. ✅ Clicar em "Editar"
3. ✅ NÃO modificar texto
4. ✅ Adicionar uma imagem
5. ✅ Verificar que imagem foi adicionada
6. ✅ Clicar "Cancelar" para sair do modo de edição
7. ✅ Verificar que imagem ainda está lá (não foi perdida)

### Teste 4: Cancelar criação de card com imagens temporárias
1. ✅ Criar novo card
2. ✅ Adicionar imagens temporárias
3. ✅ NÃO clicar em "Criar Card"
4. ✅ Clicar em "Cancelar"
5. ✅ Verificar que imagens temporárias foram descartadas
6. ✅ Criar outro card e verificar que não há imagens antigas

### Teste 5: Trocar de deck com alterações pendentes
1. ✅ Editar card e não salvar
2. ✅ Tentar trocar de deck
3. ✅ Verificar aviso sobre perda de alterações
4. ✅ Confirmar e verificar limpeza de estado

## Arquivos Modificados

- ✅ `public/js/app.js` - Frontend principal
- ✅ `server/controllers/flashcards.js` - Endpoint getFlashcard
- ✅ `server/routes/api.js` - Já tinha a rota (sem modificações necessárias)

## Compatibilidade

- ✅ Mantém compatibilidade com cards existentes
- ✅ Não requer migração de dados
- ✅ Funciona com estrutura de diretórios existente
- ✅ Preserva funcionalidade de reordenação
- ✅ Preserva funcionalidade de deleção
- ✅ Compatível com exportação PDF

## Notas Técnicas

### Armazenamento Temporário
- Usa `Map` para eficiência O(1) nas operações
- Chaves são strings (`'new-card'` para novos cards)
- Valores são objetos `{ pergunta: [File], resposta: [File] }`
- Arquivos mantidos como objetos `File` nativos do browser
- Conversão para base64 apenas para preview (não armazenada)

### Upload de Imagens
- Usa `FormData` para enviar arquivos binários
- Endpoint: `POST /api/flashcards/:id/upload-image`
- Validações: tamanho (5MB), tipo (PNG/JPG/GIF)
- Upload sequencial (não paralelo) para evitar condições de corrida

### Atualização de UI
- `refreshCardImages()` faz GET em `/api/flashcards/:id`
- Atualiza containers específicos: `#images-pergunta-${cardId}`, `#images-resposta-${cardId}`
- Atualiza também `appState.currentDeck.flashcards` localmente
- Fallback para `loadDeck()` em caso de erro (segurança)

### Gestão de Estado
- `appState.tempImages` limpo ao criar card ou cancelar modal
- `_tempImages` no card é propriedade transitória (removida após upload)
- Estado de edição (`pendingEdits`) completamente separado de imagens
- Não há conflito entre edições de texto e uploads de imagens

## Próximos Passos Sugeridos

1. **Implementar drag-and-drop para reordenar imagens**
2. **Adicionar preview maior ao clicar na imagem**
3. **Permitir editar legenda/alt text das imagens**
4. **Suporte a copiar/colar imagens diretamente (Ctrl+V)**
5. **Compressão automática de imagens grandes**
6. **Indicador de progresso durante upload de múltiplas imagens**

## Conclusão

A versão 2.5.0 resolve completamente os problemas de gerenciamento de imagens, permitindo:
- ✅ Adicionar imagens durante criação de cards
- ✅ Adicionar imagens sem perder alterações pendentes
- ✅ Workflow mais intuitivo e sem mensagens confusas
- ✅ Melhor experiência de usuário
