# 🚀 Servidor de Flashcards Medicina

Sistema completo de gerenciamento de flashcards médicos com edição em tempo real.

## 📋 Características

- ✅ **Edição em Tempo Real** - Edite flashcards diretamente no navegador
- ✅ **Sincronização Automática** - Todos os arquivos JSON são atualizados automaticamente
- ✅ **API REST Completa** - CRUD de flashcards, especialidades e decks
- ✅ **Interface Moderna** - UI responsiva e intuitiva
- ✅ **Backup Automático** - Crie backups com um clique
- ✅ **Busca em Tempo Real** - Encontre flashcards rapidamente
- ✅ **Exportação de Dados** - Baixe summary.json atualizado

---

## 🚀 Início Rápido

### 1. Instalar Dependências
```bash
npm install
```

### 2. Iniciar Servidor
```bash
npm start
```

O servidor estará disponível em: **http://localhost:3000**

### 3. Modo Desenvolvimento (com auto-reload)
```bash
npm run dev
```

---

## 📁 Estrutura do Projeto

```
Flashcards/
├── server/
│   ├── server.js              # Servidor Express principal
│   ├── routes/
│   │   └── api.js             # Rotas da API REST
│   ├── controllers/
│   │   └── flashcards.js      # Lógica de negócio
│   └── utils/
│       └── sync.js            # Sincronização de arquivos
│
├── public/
│   ├── index.html             # Interface principal
│   ├── css/
│   │   └── style.css          # Estilos
│   └── js/
│       └── app.js             # Lógica frontend
│
└── flashcards_output/         # Dados (mantém estrutura atual)
    ├── summary.json           # Fonte única de verdade
    └── Medicina/...           # Flashcards individuais
```

---

## 🔌 API Endpoints

### Especialidades
- `GET /api/specialties` - Lista todas especialidades
- `GET /api/specialties/:id` - Detalhes de uma especialidade

### Decks
- `GET /api/decks/:id` - Detalhes de um deck
- `GET /api/decks/:id/flashcards` - Flashcards de um deck

### Flashcards (CRUD)
- `GET /api/flashcards/:id` - Busca um flashcard
- `PUT /api/flashcards/:id` - Atualiza flashcard
- `POST /api/flashcards` - Cria novo flashcard
- `DELETE /api/flashcards/:id` - Deleta flashcard

### Utilidades
- `GET /api/search?q=termo` - Busca em todos flashcards
- `GET /api/export` - Exporta summary.json
- `POST /api/backup` - Cria backup
- `GET /api/stats` - Estatísticas

---

## 💡 Como Usar

### Editar Flashcard
1. Navegue até o deck desejado
2. Clique em "✏️ Editar" no flashcard
3. Modifique a pergunta e/ou resposta
4. Clique em "✓ Salvar"
5. **Pronto!** Todas as alterações são salvas automaticamente

### Criar Backup
- Clique no botão "💾 Backup" no topo da página
- Um backup será criado em `flashcards_output/backups/`

### Exportar Dados
- Clique em "📥 Exportar JSON"
- O arquivo `summary.json` atualizado será baixado

---

## 🔄 Sincronização Automática

Quando você edita um flashcard:

1. ✅ `summary.json` é atualizado
2. ✅ `flashcards.json` individual do deck é sincronizado
3. ✅ Mudanças são visíveis imediatamente
4. ✅ Sem necessidade de rodar scripts manualmente

---

## 📊 Workflow Completo

```
1. Abrir http://localhost:3000
2. Selecionar especialidade/deck
3. Editar flashcards conforme necessário
4. (Opcional) Criar backup
5. (Opcional) Exportar JSON
6. (Opcional) Gerar PDFs: npm run generate-pdfs
```

---

## 🛠️ Scripts Disponíveis

```bash
# Iniciar servidor
npm start

# Modo desenvolvimento (auto-reload)
npm run dev

# Extrair flashcards do Firebase
npm run extract

# Gerar visualizador HTML estático
node generate_interactive_viewer.js

# Gerar PDFs por especialidade
node generate_pdf_by_specialty.js
```

---

## ⚙️ Configuração

### Porta do Servidor
Edite `server/server.js` linha 9:
```javascript
const PORT = process.env.PORT || 3000;
```

### Diretório de Dados
Por padrão: `flashcards_output/`

Para alterar, edite os caminhos em:
- `server/controllers/flashcards.js`
- `server/utils/sync.js`

---

## 🔒 Segurança

**Importante:** Este servidor é para uso LOCAL apenas.

- ✅ Acesso via localhost (127.0.0.1)
- ❌ Não expor para internet sem autenticação
- ✅ Criar backups regularmente

---

## 🐛 Troubleshooting

### Porta 3000 já em uso
```bash
# Windows
netstat -ano | findstr :3000
taskkill /PID <PID> /F

# Linux/Mac
lsof -ti:3000 | xargs kill -9
```

### Erro ao salvar flashcard
- Verifique permissões de escrita em `flashcards_output/`
- Confirme que `summary.json` existe

### Interface não carrega
- Certifique-se que o servidor está rodando
- Verifique o console do navegador (F12) para erros

---

## 📝 Notas

- **Dados são salvos automaticamente** ao editar
- **Backups são criados** em `flashcards_output/backups/`
- **summary.json é a fonte única de verdade**
- **Sincronização é automática** e transparente

---

## 🎯 Próximos Passos

Após editar seus flashcards:

1. **Gerar PDFs atualizados:**
   ```bash
   node generate_pdf_by_specialty.js
   ```

2. **Gerar visualizador estático:**
   ```bash
   node generate_interactive_viewer.js
   ```

3. **Compartilhar:** Envie os PDFs para o NotebookLM

---

## 📞 Suporte

Para problemas ou dúvidas, verifique:
- Logs do servidor (terminal onde rodou `npm start`)
- Console do navegador (F12 > Console)
- Este README

---

**Desenvolvido para facilitar o gerenciamento de flashcards médicos** 🏥📚
