# PDF Automático de Modificações - Documentação

## 📋 Visão Geral

Sistema que gera **automaticamente** um PDF destacando cards modificados após salvar alterações pendentes. Ideal para enviar ao diagramador para atualização de materiais.

## ✨ Funcionalidades Implementadas

### 1. **Geração Automática**
- Após clicar em "💾 Salvar X Alterações", o PDF é gerado automaticamente
- Download inicia automaticamente após salvar com sucesso
- Não requer ação adicional do usuário

### 2. **Estrutura do PDF**

#### **Página 1 - Sumário de Modificações**
```
╔════════════════════════════════════════════╗
║  ⚠️  CARDS MODIFICADOS                    ║
║                                            ║
║  Deck: Cardiologia › Taquiarritmias       ║
║  Data: 31/01/2026 14:30:15                ║
║                                            ║
║  📊 Resumo:                                ║
║  • Total de cards: 45                     ║
║  • Cards modificados: 3                   ║
║                                            ║
║  🔴 Cards Alterados:                       ║
║  • Card #2                                ║
║  • Card #15                               ║
║  • Card #20                               ║
║                                            ║
╚════════════════════════════════════════════╝
```

#### **Páginas Seguintes - Deck Completo**

**Cards Normais:**
- Formatação padrão
- Sem destaque especial

**Cards Modificados:**
- ⚠️ **Fundo amarelo claro** (#fff3cd)
- 🔴 **Borda vermelha grossa** (5px) (#dc3545)
- 📌 **Header vermelho** com texto "⚠️ CARD MODIFICADO"
- 🔢 **Numeração clara** (Flashcard #2, #15, etc.)

### 3. **Nome do Arquivo**

Formato automático com timestamp:
```
[Especialidade]_[Deck]_modificacoes_[Data-Hora].pdf

Exemplos:
Cardiologia_Taquiarritmias_modificacoes_2026-01-31T14-30-15.pdf
Neurologia_AVCs_modificacoes_2026-01-31T15-45-22.pdf
```

## 🔄 Fluxo de Uso

1. ✏️ **Editar** - Usuário edita cards #2, #15, #20
2. 💾 **Salvar** - Clica "Salvar 3 Alterações"
3. ✅ **Persistir** - Sistema salva no servidor
4. 📄 **Gerar PDF** - Sistema gera PDF automaticamente
5. ⬇️ **Download** - PDF baixa automaticamente
6. 🎉 **Notificação** - Toast: "PDF de modificações gerado com sucesso!"

## 🎨 Destaques Visuais

### Para o Diagramador

É **impossível não ver** quais cards foram modificados:

✅ **Sumário completo** na primeira página
✅ **Lista numerada** dos cards alterados
✅ **Fundo amarelo** nos cards modificados (destaque forte)
✅ **Borda vermelha grossa** (5px) ao redor do card
✅ **Header vermelho** com texto branco "⚠️ CARD MODIFICADO"
✅ **Contexto completo** - todos os cards do deck para referência

### Cores Utilizadas

| Elemento | Cor | Código |
|----------|-----|--------|
| Fundo do card modificado | Amarelo claro | #fff3cd |
| Borda do card modificado | Vermelho | #dc3545 |
| Header do card modificado | Vermelho | #dc3545 |
| Texto do header | Branco | #ffffff |
| Box de sumário | Amarelo claro | #fff3cd |
| Borda do sumário | Vermelho | #dc3545|

## 🔧 Arquivos Modificados

### Backend
1. **server/routes/api.js**
   - Adicionada rota: `POST /api/decks/:id/export-modified-pdf`

2. **server/controllers/flashcards.js**
   - Nova função: `exportModifiedPDF()`
   - Nova função: `generateModifiedPDFHTML()`

### Frontend
1. **public/js/app.js**
   - Modificada função: `savePendingEdits()` - chama geração de PDF
   - Nova função: `generateModifiedPDF()`

2. **public/index.html**
   - Atualizado cache: `?v=11`

## 📊 Dados Técnicos

### Endpoint da API

**POST** `/api/decks/:id/export-modified-pdf`

**Body:**
```json
{
  "modifiedCardIds": ["card-id-1", "card-id-2", "card-id-3"]
}
```

**Response:**
- Content-Type: `application/pdf`
- Content-Disposition: `attachment; filename="[nome-arquivo].pdf"`

### Formato de PDF

- **Formato**: A4
- **Margens**: 20mm (topo/baixo), 15mm (esquerda/direita)
- **Background**: Impresso (incluindo cores de destaque)
- **Paginação**: Automática
- **Page Break**: Evita quebra dentro de cards

## 💡 Casos de Uso

### Caso 1: Atualização Pequena
```
Edições: 3 cards modificados
PDF gerado: 1 página sumário + deck completo
Tempo: ~3-5 segundos
Tamanho: Varia com imagens
```

### Caso 2: Atualização Grande
```
Edições: 20 cards modificados
PDF gerado: 1 página sumário + deck completo
Tempo: ~5-10 segundos
Tamanho: Varia com imagens
```

## 🚀 Como Usar

1. **Recarregue a página** (Ctrl+F5)
2. **Abra um deck** qualquer
3. **Edite alguns cards** (ex: cards #2, #5, #10)
4. **Clique em "💾 Salvar 3 Alterações"**
5. **Aguarde** o sistema salvar
6. **PDF será baixado automaticamente**
7. **Abra o PDF** e veja:
   - Primeira página: Sumário com lista de modificações
   - Páginas seguintes: Deck completo com destaques visuais

## 📦 Benefícios

✅ **Automático** - Sem necessidade de ação manual
✅ **Visual** - Impossível não ver quais cards foram modificados
✅ **Completo** - Todos os cards para contexto
✅ **Organizado** - Sumário na primeira página
✅ **Rastreável** - Nome do arquivo com timestamp
✅ **Profissional** - Pronto para enviar ao diagramador

## 🎯 Para o Diagramador

O PDF fornece:
- ✅ Lista clara de todos os cards modificados
- ✅ Numeração exata (Card #2, #15, #20)
- ✅ Destaque visual forte (impossível ignorar)
- ✅ Contexto completo do deck
- ✅ Data e hora da modificação

## ⚡ Performance

- **Geração**: 3-10 segundos (dependendo do tamanho)
- **Download**: Automático após geração
- **Tamanho**: Varia com número de imagens
- **Cache**: Não aplicado (sempre gera novo)

## 🔒 Segurança

- ✅ Requer deck válido carregado
- ✅ Valida IDs dos cards modificados
- ✅ Tratamento de erros completo
- ✅ Logs de ações no servidor

## 📝 Notas

- O PDF é gerado apenas se houver cards modificados
- Erros na geração são notificados via toast
- O PDF não é salvo no servidor (apenas enviado para download)
- Todos os estilos são inline para garantir renderização no PDF

---

## ✅ Status

**Implementação Completa** - Pronta para uso! 🎉
