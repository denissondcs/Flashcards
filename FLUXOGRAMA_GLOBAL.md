# Resumo do Fluxo do Projeto

Este projeto e um editor/gerador de flashcards com tres blocos principais:

1. Frontend (`public/js/app.js`): carrega especialidades/decks, permite editar cards, salvar localmente, finalizar alteracoes e disparar exportacoes.
2. API Node/Express (`server/server.js`, `server/routes/api.js`, `server/controllers/flashcards.js`): executa CRUD, upload de imagens, rastreia modificacoes e gera PDFs.
3. Persistencia em JSON + arquivos (`flashcards_output/`): `summary.json` como fonte central, arquivos por deck sincronizados, imagens por especialidade/deck e PDFs em `output/`.

## Fluxograma Global (Mermaid)

```mermaid
flowchart TD
    A[Usuario no navegador] --> B[Frontend app.js]

    B --> C[Carregar especialidades e decks]
    C --> D[GET /api/specialties e /api/specialties/:id]
    D --> E[Controller flashcards.js]
    E --> F[(flashcards_output/summary.json)]

    B --> G[Selecionar deck]
    G --> H[GET /api/decks/:id/flashcards]
    H --> E
    E --> I[Mapeia paths de imagem]
    I --> B

    B --> J[Editar/Add/Deletar/Reordenar local]
    J --> K[Estado local: pending/staged]

    K --> L[Salvar localmente]
    L --> M[Permanece no browser ate finalizar ou cancelar]

    K --> N[Finalizar alteracoes]
    N --> O[POST/PUT/DELETE /api/flashcards...]
    O --> E
    E --> F
    E --> P[Sync para arquivo por deck]
    P --> Q[(flashcards_output/Medicina/.../flashcards.json)]

    N --> R[POST /api/decks/:id/track-modifications]
    R --> E
    E --> F

    N --> S[POST /api/decks/:id/export-modified-pdf]
    B --> T[Regenerar ultimo PDF]
    T --> S

    S --> E
    E --> U[generateModifiedPDFHTML + Puppeteer]
    U --> V[(output/*.pdf)]
    U --> W[Download no navegador]

    B --> X[Exportar PDF do deck]
    X --> Y[POST /api/decks/:id/export-pdf]
    Y --> E
    E --> Z[generatePDFHTML + Puppeteer]
    Z --> V
    Z --> W

    B --> AA[Upload/Delete de imagem]
    AA --> AB[POST/DELETE /api/flashcards/:id/upload-image|delete-image]
    AB --> E
    E --> AC[(flashcards_output/Medicina/<especialidade>/<deck>/*.{png,jpg,jpeg,gif})]
    E --> F

    B --> AD[Backup/Export JSON/ZIP]
    AD --> E
    E --> AE[(flashcards_output/backups)]
    E --> AF[(downloads json/zip/pdf)]
```

## Fluxo de consistencia de dados

- Fonte principal: `summary.json`.
- A cada alteracao de card, o backend salva no `summary.json` e sincroniza o arquivo `flashcards.json` do deck correspondente.
- Para exportacao de PDF, o backend rele o `summary.json`, normaliza campos de imagem e gera HTML/PDF (evitando quebrar quando campos vierem em formatos legados).
- O botao "Regenerar ultimo PDF" usa os IDs rastreados em `lastModifiedCards`, `newCards` e `deletedCards` salvos no deck.