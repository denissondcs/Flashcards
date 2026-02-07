# 🧪 Guia de Teste: Sistema de Reordenação Local

## 🎯 O Que Foi Implementado

O sistema agora rastreia **reordenações locais** como modificações pendentes, permitindo:
- ✅ Salvar reordenações (cards pendentes + salvos)
- ✅ Cancelar e restaurar ordem original
- ✅ Botões "Salvar/Cancelar" aparecem imediatamente após reordenar

---

## 📝 Roteiro de Testes

### ✅ TESTE 1: Reordenar Card Pendente (Básico)

**Passos:**
1. Abra um deck existente
2. Clique em "➕ Adicionar Card"
3. Preencha pergunta e resposta
4. Clique "Adicionar"
5. Arraste o card novo para uma nova posição

**Resultados Esperados:**
- ✅ Toast azul: "Card reordenado localmente. Salve para persistir."
- ✅ Botão "💾 Salvar 1 Alteração" aparece
- ✅ Botão "↩️ Cancelar Tudo" aparece
- ✅ Badge no header do deck: "⚠️ 1 alteração não salva"
- ✅ Console mostra: "✓ Card temp_XXX reordenado localmente: X → Y"

---

### ✅ TESTE 2: Cancelar Reordenação

**Passos:**
1. Faça o TESTE 1
2. Clique em "↩️ Cancelar Tudo"
3. Confirme o diálogo

**Resultados Esperados:**
- ✅ Diálogo mostra: "• 1 adição" e "• 1 reordenação"
- ✅ Card pendente desaparece
- ✅ Ordem original do deck é restaurada
- ✅ Botões "Salvar" e "Cancelar" desaparecem
- ✅ Toast verde: "Todas as alterações foram canceladas"
- ✅ Console mostra: "↩️ Restaurando ordem original..."

---

### ✅ TESTE 3: Salvar Reordenação (Apenas Pendentes)

**Passos:**
1. Deck com 3 cards salvos
2. Adicione 2 cards novos (A e B)
3. Reordene: Card1, A, Card2, B, Card3
4. Clique "💾 Salvar Alterações"
5. Confirme o diálogo

**Resultados Esperados:**
- ✅ Diálogo mostra: "• 2 adições" e "• 1 reordenação"
- ✅ Toast: "Salvando 3 alterações..."
- ✅ Console ETAPA 1: Cards A e B criados
- ✅ Console ETAPA 4: "Nenhuma reordenação local pendente" (cards salvos não mudaram)
- ✅ Cards A e B recebem IDs reais
- ✅ Ordem final persiste: Card1, A, Card2, B, Card3
- ✅ Recarregue a página → ordem mantida

---

### ✅ TESTE 4: Salvar Reordenação (Mix: Pendentes + Salvos)

**Passos:**
1. Deck: Card1(pos 1), Card2(pos 2), Card3(pos 3)
2. Adicione card novo (temp_A)
3. Reordene: temp_A, Card1, Card2, Card3
   - Agora: temp_A(1), Card1(2), Card2(3), Card3(4)
4. Clique "Salvar Alterações"

**Resultados Esperados:**
- ✅ Diálogo: "• 1 adição" e "• 1 reordenação"
- ✅ Console ETAPA 1: temp_A criado (recebe ID real)
- ✅ Console ETAPA 4: "3 card(s) salvo(s) reordenado(s) localmente"
- ✅ Console mostra: "Reordenando card [Card1] para posição 2"
- ✅ Console mostra: "Reordenando card [Card2] para posição 3"
- ✅ Console mostra: "Reordenando card [Card3] para posição 4"
- ✅ Network tab mostra 3 chamadas: `POST /api/flashcards/XXX/reorder`
- ✅ Ordem final: temp_A(agora com ID real), Card1, Card2, Card3

---

### ✅ TESTE 5: Múltiplas Reordenações Seguidas

**Passos:**
1. Crie card pendente (A)
2. Arraste A para posição 2
3. Arraste A para posição 4
4. Arraste A para posição 1
5. Clique "Cancelar Tudo"

**Resultados Esperados:**
- ✅ Cada arraste mostra toast "Card reordenado localmente"
- ✅ Contador permanece "1 alteração" (conta reordenação como 1 só)
- ✅ Ao cancelar, volta à ordem ORIGINAL (antes da primeira reordenação)
- ✅ Console: "💾 Ordem original salva" aparece apenas na primeira vez

---

### ✅ TESTE 6: Aviso ao Trocar de Deck

**Passos:**
1. Faça TESTE 1 (criar card e reordenar)
2. Clique em outro deck na sidebar
3. No diálogo de confirmação, clique "Cancelar"
4. Tente novamente e clique "OK"

**Resultados Esperados (ao clicar "Cancelar"):**
- ✅ Diálogo: "Você tem 2 alteração(ões) não salva(s)"
- ✅ Permanece no deck atual
- ✅ Card pendente ainda visível

**Resultados Esperados (ao clicar "OK"):**
- ✅ Deck muda
- ✅ Card pendente é descartado
- ✅ Reordenação é descartada

---

### ✅ TESTE 7: Aviso ao Fechar Navegador

**Passos:**
1. Faça TESTE 1 (criar card e reordenar)
2. Tente fechar a aba/navegador (Ctrl+W ou clicar no X)

**Resultados Esperados:**
- ✅ Navegador mostra diálogo: "Você tem alterações não salvas"
- ✅ Ao confirmar, aba fecha
- ✅ Ao cancelar, aba permanece aberta

---

### ✅ TESTE 8: Cards Salvos (Comportamento Atual Preservado)

**Passos:**
1. Deck com apenas cards salvos (sem pendentes)
2. Arraste um card salvo para nova posição

**Resultados Esperados:**
- ✅ Toast verde: "Flashcard reordenado com sucesso!"
- ✅ Network tab: `POST /api/flashcards/XXX/reorder` (chamada API imediata)
- ✅ Deck recarrega automaticamente
- ✅ Ordem persiste imediatamente (sem precisar "Salvar")

---

## 🐛 Como Debugar Problemas

### Console do Navegador (F12)
Procure por estes logs:

```javascript
// Ao reordenar pela primeira vez:
"💾 Ordem original salva para possível cancelamento"

// Ao reordenar:
"✓ Card temp_XXX reordenado localmente: 3 → 1"
"  Cards salvos afetados: 2"

// Ao salvar:
"📝 Iniciando salvamento de pendências:"
"🔹 ETAPA 4: Processar reordenações locais"
"  Reordenando card XXX para posição 2"
"  ✓ Card XXX reordenado para posição 2"

// Ao cancelar:
"↩️ Restaurando ordem original antes de recarregar deck..."
"✓ Ordem restaurada: 5 cards"
```

### Network Tab (F12 → Network)
Ao salvar com reordenação de cards salvos, deve ver:
- `POST /api/flashcards` (para criar cards pendentes)
- Múltiplos `POST /api/flashcards/XXX/reorder` (um por card salvo reordenado)

---

## ✅ Checklist Final

Marque cada item após testar:

- [ ] TESTE 1: Botões aparecem ao reordenar
- [ ] TESTE 2: Cancelar restaura ordem original
- [ ] TESTE 3: Salvar cards pendentes na ordem correta
- [ ] TESTE 4: Salvar reordena cards salvos via API
- [ ] TESTE 5: Múltiplas reordenações funcionam
- [ ] TESTE 6: Aviso ao trocar de deck
- [ ] TESTE 7: Aviso ao fechar navegador
- [ ] TESTE 8: Cards salvos continuam funcionando

---

## 🎉 Sucesso!

Se todos os testes passarem, a implementação está completa e funcionando corretamente!
