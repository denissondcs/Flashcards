# 📝 Como Atualizar o Changelog

Guia rápido para adicionar novas versões ao sistema de controle de versões.

---

## 🔄 Processo Completo de Atualização

Ao fazer mudanças no código, siga estes passos:

### 1️⃣ Atualizar Cabeçalho do Código (`app.js`)

**Arquivo:** `public/js/app.js` (linhas 1-15)

```javascript
/**
 * ╔══════════════════════════════════════════════════════════════╗
 * ║  VERSÃO: X.Y.Z                                               ║
 * ║  ÚLTIMA ATUALIZAÇÃO: 2026-MM-DD às HH:MM (UTC-3)             ║
 * ║  MUDANÇAS: Descrição curta das mudanças                      ║
 * ╚══════════════════════════════════════════════════════════════╝
 */

const APP_VERSION = 'X.Y.Z';
const APP_UPDATE_DATE = '2026-MM-DD HH:MM';
const APP_UPDATE_NOTES = 'Descrição curta';
```

---

### 2️⃣ Atualizar CHANGELOG.md

**Arquivo:** `CHANGELOG.md`

**Adicione nova seção NO TOPO** (logo após o cabeçalho):

```markdown
## [X.Y.Z] - 2026-MM-DD HH:MM

### ✨ Adicionado
- Nova funcionalidade 1
- Nova funcionalidade 2

### 🐛 Corrigido
- Correção de bug 1
- Correção de bug 2

### 🔄 Modificado
- Mudança em funcionalidade existente

### 🎯 Melhorado
- Melhoria de performance
- Melhoria de UX

---
```

**Categorias disponíveis:**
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

### 3️⃣ Atualizar Modal de Versões (`app.js`)

**Arquivo:** `public/js/app.js`

**Localizar função:** `generateChangelogHTML()` (cerca da linha 1500)

**Adicionar nova seção NO TOPO** do HTML retornado:

```javascript
function generateChangelogHTML() {
    return `
        <!-- NOVA VERSÃO AQUI -->
        <div class="version-section">
            <div class="version-title">
                <span class="version-badge">vX.Y.Z</span>
                <span class="version-date">2026-MM-DD HH:MM</span>
            </div>
            <div class="version-changes">
                <div class="change-category">
                    <div class="change-category-title">✨ Adicionado</div>
                    <ul class="change-list">
                        <li><strong>Nome da funcionalidade</strong> - Descrição detalhada</li>
                        <li>Outra funcionalidade</li>
                    </ul>
                </div>
                <div class="change-category">
                    <div class="change-category-title">🐛 Corrigido</div>
                    <ul class="change-list">
                        <li>Correção em <code>nomeFuncao()</code></li>
                    </ul>
                </div>
            </div>
        </div>

        <!-- Versões anteriores continuam abaixo -->
        ...
```

---

## 📋 Template de Nova Versão

### Para CHANGELOG.md

```markdown
## [X.Y.Z] - 2026-MM-DD HH:MM

### ✨ Adicionado
- **Funcionalidade principal** - Descrição detalhada do que foi adicionado
- Funcionalidade secundária

### 🐛 Corrigido
- Correção de bug específico em `nomeFuncao()`
- Outro bug corrigido

### 🎯 Melhorado
- Melhoria de performance em operação X
- UX mais intuitiva em tela Y

### 🔧 Técnico
- Refatoração de código
- Otimização de algoritmo

---
```

### Para generateChangelogHTML()

```javascript
<div class="version-section">
    <div class="version-title">
        <span class="version-badge">vX.Y.Z</span>
        <span class="version-date">2026-MM-DD HH:MM</span>
    </div>
    <div class="version-changes">
        <div class="change-category">
            <div class="change-category-title">✨ Adicionado</div>
            <ul class="change-list">
                <li><strong>Nome</strong> - Descrição</li>
            </ul>
        </div>
    </div>
</div>
```

---

## 🔢 Versionamento Semântico

### Formato: `MAJOR.MINOR.PATCH`

**Quando incrementar:**

| Tipo | Quando | Exemplo |
|------|--------|---------|
| **MAJOR** (X.0.0) | Mudanças incompatíveis, quebra funcionalidades | 2.3.0 → 3.0.0 |
| **MINOR** (0.X.0) | Novas funcionalidades compatíveis | 2.3.0 → 2.4.0 |
| **PATCH** (0.0.X) | Correções de bugs, pequenos ajustes | 2.3.0 → 2.3.1 |

**Exemplos:**
- Novo botão no navbar → **MINOR** (2.3.0 → 2.4.0)
- Corrigir cor do botão → **PATCH** (2.3.0 → 2.3.1)
- Migrar para React → **MAJOR** (2.3.0 → 3.0.0)

---

## ✅ Checklist de Atualização

Ao adicionar nova versão, verifique:

- [ ] Cabeçalho do `app.js` atualizado (versão, data, descrição)
- [ ] Constantes `APP_VERSION`, `APP_UPDATE_DATE`, `APP_UPDATE_NOTES` atualizadas
- [ ] Nova seção adicionada no `CHANGELOG.md` (NO TOPO)
- [ ] Nova seção adicionada em `generateChangelogHTML()` (NO TOPO)
- [ ] Categorias apropriadas usadas (✨, 🐛, 🔄, etc.)
- [ ] Descrições claras e objetivas
- [ ] Data e horário corretos (UTC-3)
- [ ] Número de versão segue Semver

---

## 🧪 Como Testar

Após atualizar:

1. **Recarregue navegador:** `Ctrl + Shift + R`

2. **Verifique console (F12):**
```
╔══════════════════════════════════════════════════════════════╗
║  Versão: X.Y.Z                                               ║
║  ...                                                         ║
╚══════════════════════════════════════════════════════════════╝
```

3. **Clique botão "🔖 Versões" no navbar**

4. **Verifique modal:**
   - Nova versão aparece no topo
   - Badge mostra versão correta
   - Data está correta
   - Descrições estão completas

5. **Verifique badge inferior direito:**
   - Clique para expandir
   - Versão atualizada

---

## 📚 Exemplos Reais

### Exemplo 1: Adicionar Nova Feature (MINOR)

**Mudança:** Adicionar filtro de busca avançada

**Versionamento:** 2.3.0 → **2.4.0**

**CHANGELOG.md:**
```markdown
## [2.4.0] - 2026-02-05 10:30

### ✨ Adicionado
- **Filtro de busca avançada** - Permite filtrar cards por múltiplos critérios
- Opções de filtro: por data, autor, status
- Interface dropdown elegante no header

### 🎨 Interface
- Novo ícone de filtro no campo de busca
- Modal de filtros avançados com checkboxes

---
```

**generateChangelogHTML():**
```javascript
<div class="version-section">
    <div class="version-title">
        <span class="version-badge">v2.4.0</span>
        <span class="version-date">2026-02-05 10:30</span>
    </div>
    <div class="version-changes">
        <div class="change-category">
            <div class="change-category-title">✨ Adicionado</div>
            <ul class="change-list">
                <li><strong>Filtro de busca avançada</strong> - Permite filtrar cards por múltiplos critérios</li>
                <li>Opções de filtro: por data, autor, status</li>
            </ul>
        </div>
    </div>
</div>
```

---

### Exemplo 2: Corrigir Bug (PATCH)

**Mudança:** Corrigir erro ao salvar card com imagem grande

**Versionamento:** 2.3.0 → **2.3.1**

**CHANGELOG.md:**
```markdown
## [2.3.1] - 2026-02-02 16:45

### 🐛 Corrigido
- Erro ao salvar cards com imagens maiores que 5MB
- Validação de tamanho de arquivo em <code>uploadImage()</code>
- Mensagem de erro mais clara para usuário

---
```

---

## 💡 Dicas

1. **Seja descritivo** - "Corrigido bug de login" é vago, "Corrigido erro 401 ao fazer login com email inválido" é claro

2. **Use código markdown** - Envolva nomes de funções em \`code\` para destacar

3. **Agrupe mudanças relacionadas** - Se adicionou 5 features relacionadas, agrupe em uma categoria

4. **Mantenha ordem cronológica** - Versão mais nova sempre no topo

5. **Atualize mesmo para pequenas mudanças** - Melhor ter changelog detalhado que incompleto

---

**Última atualização deste guia:** 2026-02-01 14:20 (UTC-3)
