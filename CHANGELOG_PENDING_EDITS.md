# Sistema de Edições Pendentes - Changelog

## 📋 Resumo
Implementado sistema de edições em lote que permite ao usuário editar múltiplos cards antes de salvar tudo de uma vez no servidor.

## ✨ Novas Funcionalidades

### 1. **Edição em Memória**
- Ao editar um card, as alterações são salvas apenas em memória (não no servidor)
- Permite editar múltiplos cards sem persistir no servidor

### 2. **Badges de Estado**
- **🔵 Não Salvo** - Card editado mas ainda não persistido no servidor
- **🟡 Salvo no Servidor** - Card já salvo e persistido

### 3. **Botões de Controle no Header**
- **💾 Salvar X Alterações** - Salva todas as edições pendentes de uma vez
- **↩️ Cancelar Tudo** - Descarta todas as alterações não salvas

### 4. **Contador de Mudanças Pendentes**
- Badge no header mostrando: "⚠️ X alterações não salvas"
- Botões aparecem/desaparecem dinamicamente baseado no número de edições

### 5. **Avisos de Segurança**
- Aviso ao trocar de deck se houver edições pendentes
- Aviso ao fechar o navegador se houver edições não salvas
- Confirmação antes de salvar ou cancelar mudanças

### 6. **Animação Visual**
- Badge "🔵 Não Salvo" tem animação de pulso para chamar atenção

## 🔄 Fluxo de Uso

1. Usuário clica "✏️ Editar" em um card
2. Faz alterações e clica "✓ Salvar" → **salva apenas em memória**
3. Card mostra badge "🔵 Não Salvo" com animação
4. Header mostra: "💾 Salvar 1 Alteração" e "↩️ Cancelar Tudo"
5. Usuário pode:
   - Editar mais cards
   - Clicar "Salvar X Alterações" → envia tudo ao servidor
   - Clicar "Cancelar Tudo" → descarta todas mudanças
6. Ao salvar, badges mudam para "🟡 Salvo no Servidor"

## 🛡️ Proteções Implementadas

1. **Aviso ao trocar deck**: Pergunta se deseja continuar e perder mudanças
2. **Aviso ao sair**: Browser nativo previne fechamento acidental
3. **Confirmação ao salvar**: Confirma antes de persistir no servidor
4. **Confirmação ao cancelar**: Confirma antes de descartar mudanças

## 🎨 Mudanças Visuais

### CSS Adicionado
- `.flashcard.pending` - Card com edições pendentes (azul)
- `.pending-badge` - Badge azul com animação de pulso
- `@keyframes pulse` - Animação para chamar atenção

### JavaScript Adicionado
- `appState.pendingEdits` - Map para armazenar edições pendentes
- `updatePendingCount()` - Atualiza contadores e visibilidade dos botões
- `savePendingEdits()` - Salva todas edições pendentes no servidor
- `cancelPendingEdits()` - Descarta todas edições e recarrega deck
- Event listener `beforeunload` - Aviso ao fechar navegador

## 📦 Arquivos Modificados

1. `public/js/app.js` - Lógica principal
2. `public/css/style.css` - Estilos visuais

## 🔧 Compatibilidade

- ✅ Funciona com sistema de drag-and-drop existente
- ✅ Funciona com sistema de deleção de cards
- ✅ Funciona com exportação de PDF
- ✅ Funciona com deleção de decks/especialidades

## 📊 Benefícios

1. **Performance** - Menos chamadas ao servidor
2. **Segurança** - Evita salvamentos acidentais
3. **UX** - Permite revisar antes de confirmar
4. **Eficiência** - Edita múltiplos cards em sequência
5. **Flexibilidade** - Pode cancelar tudo antes de salvar
