# 📋 Template para Atualização de Versão

## Como Atualizar a Versão do Sistema

Sempre que fizer modificações no código, atualize a versão seguindo estes passos:

### 1️⃣ Abrir o arquivo `public/js/app.js`

### 2️⃣ Localizar o cabeçalho (linhas 1-15)

### 3️⃣ Atualizar as seguintes constantes:

```javascript
/**
 * Frontend JavaScript - Flashcards Medicina Editor
 * Comunicação com API e gerenciamento de UI
 *
 * ╔══════════════════════════════════════════════════════════════╗
 * ║  VERSÃO: X.Y.Z                                               ║
 * ║  ÚLTIMA ATUALIZAÇÃO: AAAA-MM-DD às HH:MM (UTC-3)             ║
 * ║  MUDANÇAS: Descrição curta das mudanças                      ║
 * ╚══════════════════════════════════════════════════════════════╝
 */

const APP_VERSION = 'X.Y.Z';
const APP_UPDATE_DATE = 'AAAA-MM-DD HH:MM';  // Horário local da máquina
const APP_UPDATE_NOTES = 'Descrição das mudanças';
```

**IMPORTANTE:** O horário é sempre o **horário local da sua máquina** (UTC-3 no Brasil).

---

## 📌 Regras de Versionamento (Semver)

### Formato: `MAJOR.MINOR.PATCH`

**MAJOR (X.0.0)** - Mudanças incompatíveis, quebram funcionalidades anteriores
- Exemplo: Refatoração completa, mudança de arquitetura
- `1.0.0` → `2.0.0`

**MINOR (0.X.0)** - Novas funcionalidades compatíveis com versão anterior
- Exemplo: Nova feature, novo endpoint, nova UI
- `2.0.0` → `2.1.0`

**PATCH (0.0.X)** - Correções de bugs e pequenas melhorias
- Exemplo: Corrigir bug, ajustar estilo, otimização
- `2.1.0` → `2.1.1`

---

## 📝 Exemplos de Atualizações

### Exemplo 1: Correção de Bug (PATCH)
```javascript
const APP_VERSION = '2.0.1';
const APP_UPDATE_DATE = '2026-02-02 09:30';  // Horário local (UTC-3)
const APP_UPDATE_NOTES = 'Corrigido bug no cancelamento de edições';
```

### Exemplo 2: Nova Funcionalidade (MINOR)
```javascript
const APP_VERSION = '2.1.0';
const APP_UPDATE_DATE = '2026-02-03 14:15';  // Horário local (UTC-3)
const APP_UPDATE_NOTES = 'Adicionado sistema de exportação em lote';
```

### Exemplo 3: Mudança Estrutural (MAJOR)
```javascript
const APP_VERSION = '3.0.0';
const APP_UPDATE_DATE = '2026-02-10 16:00';  // Horário local (UTC-3)
const APP_UPDATE_NOTES = 'Migração para TypeScript e nova arquitetura';
```

---

## ✅ Checklist Antes de Atualizar Versão

- [ ] Testei todas as funcionalidades modificadas
- [ ] Verifiquei que não quebrei funcionalidades existentes
- [ ] Atualizei `APP_VERSION` com o número correto
- [ ] Atualizei `APP_UPDATE_DATE` com data/hora atual
- [ ] Atualizei `APP_UPDATE_NOTES` com descrição clara
- [ ] Salvei o arquivo
- [ ] Recarreguei o navegador (Ctrl+Shift+R)
- [ ] Verifiquei o console (F12) para ver log de versão
- [ ] Verifiquei indicador de versão no canto inferior direito

---

## 🔍 Como Verificar se Está na Versão Mais Recente

### Método 1: Console do Navegador (F12)
Ao carregar a página, deve aparecer:
```
╔══════════════════════════════════════════════════════════════╗
║  Flashcards Medicina Editor                                  ║
║  Versão: X.Y.Z                                               ║
║  Atualizado: AAAA-MM-DD HH:MM                                ║
║  Descrição das mudanças                                      ║
╚══════════════════════════════════════════════════════════════╝
```

### Método 2: Indicador Visual na UI
- No canto inferior direito da tela, clique no badge "vX.Y.Z"
- Deve expandir mostrando detalhes da versão

### Método 3: Força Atualização do Cache
Se o navegador estiver mostrando versão antiga:
1. Pressione `Ctrl + Shift + R` (Windows/Linux)
2. Ou `Cmd + Shift + R` (Mac)
3. Ou limpe o cache do navegador

---

## 📚 Histórico de Versões

### v2.0.0 (2026-02-01 15:45)
- Sistema completo de rastreamento de reordenação local
- Salvamento e cancelamento de reordenações
- Botões aparecem ao reordenar cards pendentes

### v1.0.0 (Data anterior)
- Versão inicial do sistema
- CRUD de flashcards
- Sistema de edição pendente
- Drag and drop básico

---

## 💡 Dicas

1. **Sempre atualize a versão** mesmo para pequenas mudanças
2. **Use descrições claras** no APP_UPDATE_NOTES
3. **Mantenha este documento** atualizado com histórico
4. **Force atualização** do cache após cada deploy (Ctrl+Shift+R)
5. **Verifique o console** para confirmar que a versão mudou
