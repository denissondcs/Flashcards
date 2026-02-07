# Flashcards Project

## How to Update Flashcards

### Step 1: Edit the flashcard you want to change

Navigate to the specific deck folder and edit the `flashcards.json` file:

```
flashcards_output/Medicina/1_Cardiologia/Taquiarritmias/flashcards.json
```

Each flashcard has this structure:
```json
{
  "id": "cAhhHnoNhytWDuXcsUkW",
  "ordem": 1,
  "pergunta": "Question text",
  "resposta": "Answer text",
  "perguntaHtml": "Question HTML",
  "respostaHtml": "Answer HTML",
  "imagensPergunta": [],
  "imagensResposta": [],
  "imagensLocaisPergunta": [],
  "imagensLocaisResposta": []
}
```

### Step 2: Rebuild the summary.json

After editing individual files, run:

```bash
node rebuild_summary.js
```

This will automatically:
- Scan all your flashcards.json files
- Rebuild the complete summary.json
- Preserve all existing IDs
- Update card counts

### Step 3: Generate HTML to view

After rebuilding, you can generate the HTML to see the big picture:

```bash
node generate_html_complete.js
```

## Project Structure

```
flashcards_output/
├── summary.json                    # Complete consolidated file
└── Medicina/
    └── 1_Cardiologia/             # Subject (number = order)
        └── Taquiarritmias/        # Deck name
            ├── flashcards.json    # Cards for this deck (EDIT THIS)
            └── [image files]      # Downloaded images
```

## Scripts

- `extract_all_flashcards.js` - Extract flashcards from source website
- `rebuild_summary.js` - Rebuild summary.json from individual files
- `generate_html_complete.js` - Generate HTML from summary.json
- `generate_pdf.js` - Generate PDF from summary.json

## Workflow Summary

1. **Edit**: Modify individual `flashcards.json` files (small, easy to find)
2. **Rebuild**: Run `node rebuild_summary.js` (syncs everything)
3. **View**: Generate HTML to see your updated flashcards

## Statistics

- Disciplines: 1 (Medicina)
- Subjects: 21
- Decks: 388
- Total Flashcards: 12,235
