# 📋 Histórico de Versões - Flashcards Medicina Editor

Todas as mudanças notáveis neste projeto serão documentadas neste arquivo.

---

## [2.4.2] - 2026-02-01 14:10

### 🐛 Corrigido
- **Bug crítico de persistência de posicionamento** - Backend agora respeita propriedade `ordem` enviada pelo frontend
- Cards criados em posições específicas agora mantêm posição após reload (F5)
- Eliminado problema de cards "pulando" para última posição ao recarregar página

### 🔧 Técnico - Backend
- Modificado `createFlashcard()` em `server/controllers/flashcards.js`
- Backend agora aceita propriedade `ordem` opcional em `req.body`
- Se `ordem` fornecida e válida (1 ≤ ordem ≤ totalCards): insere na posição específica e renumera cards posteriores
- Se `ordem` não fornecida ou inválida: mantém comportamento padrão (adicionar ao final)
- Adicionados logs detalhados: `"📍 Inserindo card na posição X (intermediária)"`

### 📊 Impacto
- Solução definitiva para posicionamento de cards
- Uma única requisição HTTP por card (eficiente)
- Compatível com versões anteriores (cards sem `ordem` funcionam normalmente)

---

## [2.4.1] - 2026-02-01 14:00

### 🐛 Corrigido
- **Bug crítico de posicionamento** - Cards criados em posições específicas agora são salvos corretamente no servidor
- Adicionado propriedade `ordem` no body da requisição POST `/flashcards`
- Cards não vão mais para posições erradas (ex: posição 2 → 22) ao salvar

### 🔧 Técnico
- Modificado `savePendingEdits()` linha ~876: adicionado `ordem: newCard.ordem` no JSON da API
- Garantia de que servidor recebe posição exata desejada pelo usuário

---

## [2.4.0] - 2026-02-01 13:50

### ✨ Adicionado
- **Botões "+" entre cards** - Permite adicionar cards em qualquer posição sem precisar reordenar
- **Inserção direta na posição** - Clique no "+" para criar card exatamente onde deseja
- **Tooltip informativo** - Cada botão mostra "Adicionar card no início/entre/no final"
- **Modal contextual** - Título do modal indica posição exata de inserção

### 🎯 Melhorado
- **UX aprimorada** - Elimina necessidade de adicionar ao final e reordenar manualmente
- **Workflow mais intuitivo** - Usuário visualiza e escolhe posição antes de criar
- **Renumeração automática** - Cards existentes ajustam numeração ao inserir novo

### 🎨 Interface
- Botão circular "+" estilizado com animação de rotação no hover
- Design minimalista com borda pontilhada roxa
- Tooltip aparece ao passar mouse sobre botão
- Transições suaves e feedback visual imediato

### 🔧 Técnico
- Função `showAddCardModalAtPosition(position)` - Modal com título dinâmico
- Função `executeAddCardAtPosition(position)` - Cria card na posição específica
- Função `insertCardAtPosition(newCard, position)` - Insere e renumera cards
- Função `createAddCardButton(position, label)` - Gera botões "+" com tooltips
- Ordenação de `pendingAdditions` antes de salvar no servidor
- CSS completo para `.add-card-position`, `.add-card-btn`, `.position-tooltip`

### 🔄 Modificado
- Removido botão "Adicionar Card" do header do deck
- Função `renderDeck()` agora injeta botões "+" dinamicamente
- `savePendingEdits()` ordena cards por posição antes de enviar ao servidor

---

## [2.3.0] - 2026-02-01 14:20

### ✨ Adicionado
- **Botão "Versões" no navbar** - Botão 🔖 no header superior para acesso rápido ao changelog
- **Modal de histórico de versões** - Interface visual elegante com todas as versões
- **CHANGELOG.md centralizado** - Arquivo Markdown com histórico completo de mudanças
- **Badge de versão atual** - Mostra versão e data no rodapé do modal

### 🎨 Interface
- Modal com animação de fade-in e backdrop blur
- Organização visual por versão com badges coloridos
- Categorias de mudanças (Adicionado, Corrigido, Melhorado, etc.)
- Design responsivo e scrollável
- Botão de fechar com animação de rotação

### 🔧 Técnico
- Funções `showVersions()` e `closeVersionsModal()` em app.js
- Função `generateChangelogHTML()` para renderizar changelog
- Estilos CSS completos para modal e formatação de versões
- Sistema de legendas com emojis para tipos de mudanças

---

## [2.2.0] - 2026-02-01 14:15

### ✨ Adicionado
- **Reordenação local para TODOS os cards** - Cards salvos e pendentes agora usam reordenação local
- **Badge visual de reordenação** - Badge roxo animado mostrando `posição original → nova`
- **Destaque visual** - Borda e fundo roxo em cards reordenados
- **Botões Salvar/Cancelar** - Aparecem ao reordenar qualquer card

### 🔄 Modificado
- Cards salvos agora requerem "Salvar Alterações" para persistir reordenação (antes salvava imediatamente)
- Reordenações são agrupadas e salvas em batch (mais eficiente)

### 🎯 Melhorado
- UX mais consistente - Todos os tipos de modificação seguem mesmo padrão
- Feedback visual completo ao reorganizar deck
- Possibilidade de cancelar reordenações antes de salvar

---

## [2.1.1] - 2026-02-01 14:10

### 🐛 Debug
- Adicionados logs detalhados para investigar badge de reordenação
- Logs em `reorderPendingCardLocally()` e `createFlashcardElement()`

---

## [2.1.0] - 2026-02-01 14:00

### ✨ Adicionado
- Sistema de rastreamento de posições originais (`reorderedCardsPositions`)
- Badge roxo com ícone 📍 mostrando reordenação
- Animação de pulso no badge de reordenação
- Estilos CSS para cards reordenados (`.reordered`)

### 🔧 Técnico
- Novo estado `appState.reorderedCardsPositions` (Map)
- Limpeza automática de badges após salvar/cancelar

---

## [2.0.1] - 2026-02-01 13:50

### 🐛 Corrigido
- Ordem de execução em `reorderPendingCardLocally()` - `updatePendingCount()` agora é chamado após `renderDeck()`
- Restauração de ordem original em `cancelPendingEdits()` - Agora atualiza `appState.currentDeck.flashcards`

### 📊 Debug
- Logs detalhados em `updatePendingCount()` mostrando estado completo
- Logs em `cancelPendingEdits()` para rastrear restauração

---

## [2.0.0] - 2026-02-01 13:43

### ✨ Adicionado - Sistema de Rastreamento de Reordenação Local
- **Reordenação local de cards pendentes** - Cards com ID `temp_*` são reordenados apenas em memória
- **Botões Salvar/Cancelar** - Aparecem ao reordenar, editar, adicionar ou deletar
- **Cancelamento de reordenações** - Restaura ordem original ao cancelar
- **Salvamento inteligente** - Cards pendentes criados na ordem correta, cards salvos reordenados via API

### 🔧 Técnico
- Novos estados em `appState`: `hasLocalReorder`, `originalFlashcardsOrder`, `reorderedCardIds`
- Função `reorderPendingCardLocally()` para reordenação em memória
- Modificação em `handleDrop()` para detectar cards pendentes vs salvos
- Atualização de `updatePendingCount()` para incluir reordenações
- ETAPA 4 em `savePendingEdits()` para processar reordenações via API
- Restauração de ordem em `cancelPendingEdits()`

### 🎨 Interface
- Toast informativo: "Card reordenado localmente. Salve para persistir."
- Tooltip em cards pendentes: "Card pendente - reordenação local"
- Ícone de pin (📍) em cards pendentes arrastáveis

### ⚠️ Avisos
- Aviso ao fechar navegador com reordenações não salvas
- Aviso ao trocar de deck com reordenações pendentes

---

## [1.0.0] - Data Anterior

### ✨ Funcionalidades Iniciais
- Sistema CRUD completo de flashcards
- Organização por especialidades e decks
- Editor inline de perguntas e respostas
- Sistema de imagens (pergunta e resposta)
- Drag and drop para reordenar cards
- Exportação de decks para PDF
- Sistema de edições pendentes (editar sem salvar imediatamente)
- Rastreamento de cards novos, editados e deletados
- Estatísticas globais de flashcards
- Busca por especialidades e decks
- Regeneração de PDFs modificados

### 🎨 Interface
- Header fixo com estatísticas
- Sidebar com navegação por especialidades
- Área principal com visualização de cards
- Badges de status (Novo, Editado, Deletado, Não Salvo)
- Sistema de toast notifications
- Confirmações antes de ações destrutivas

### 🔧 Backend
- API REST completa
- Armazenamento em arquivos JSON
- Geração de PDFs com modificações destacadas
- Sistema de rastreamento de modificações
- Versionamento automático de PDFs

---

## Legendas

- ✨ **Adicionado** - Novas funcionalidades
- 🔄 **Modificado** - Mudanças em funcionalidades existentes
- 🐛 **Corrigido** - Correção de bugs
- 🎯 **Melhorado** - Melhorias de performance ou UX
- 🔧 **Técnico** - Mudanças técnicas/internas
- 🎨 **Interface** - Mudanças visuais/UI
- ⚠️ **Avisos** - Avisos e proteções adicionadas
- 📊 **Debug** - Ferramentas de debug e logs
- 🗑️ **Removido** - Funcionalidades removidas
- 🔒 **Segurança** - Correções de segurança

---

## Como Ler Este Arquivo

- **[X.Y.Z]** = Número da versão (Semver: MAJOR.MINOR.PATCH)
- **Data** = Data da atualização (AAAA-MM-DD HH:MM)
- **Seções** = Tipo de mudança (Adicionado, Corrigido, etc.)
- **Descrição** = Resumo claro e objetivo da mudança

---

**Última atualização:** 2026-02-01 14:15 (UTC-3)
