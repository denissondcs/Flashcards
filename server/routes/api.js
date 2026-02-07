/**
 * Rotas da API REST para gerenciamento de flashcards
 */

const express = require('express');
const router = express.Router();
const multer = require('multer');
const flashcardsController = require('../controllers/flashcards');

// Configuração do Multer
const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: 5 * 1024 * 1024 // 5MB
    },
    fileFilter: (req, file, cb) => {
        const allowedTypes = ['image/png', 'image/jpeg', 'image/jpg', 'image/gif'];
        if (allowedTypes.includes(file.mimetype)) {
            cb(null, true);
        } else {
            cb(new Error('Tipo de arquivo não permitido'));
        }
    }
});

// ============ ESPECIALIDADES ============
// GET /api/specialties - Lista todas as especialidades
router.get('/specialties', flashcardsController.getSpecialties);

// GET /api/specialties/:id - Detalhes de uma especialidade
router.get('/specialties/:id', flashcardsController.getSpecialty);

// DELETE /api/specialties/:id - Deleta uma especialidade
router.delete('/specialties/:id', flashcardsController.deleteSpecialty);

// POST /api/specialties/:id/export-pdf - Exporta especialidade como PDF (sem imagens)
router.post('/specialties/:id/export-pdf', flashcardsController.exportSpecialtyPDF);

// ============ DECKS ============
// GET /api/decks/:id - Detalhes de um deck
router.get('/decks/:id', flashcardsController.getDeck);

// GET /api/decks/:id/flashcards - Todos flashcards de um deck
router.get('/decks/:id/flashcards', flashcardsController.getDeckFlashcards);

// POST /api/decks/:id/export-pdf - Exporta deck como PDF
router.post('/decks/:id/export-pdf', flashcardsController.exportDeckPDF);

// POST /api/decks/:id/export-modified-pdf - Exporta deck com cards modificados destacados
router.post('/decks/:id/export-modified-pdf', flashcardsController.exportModifiedPDF);

// POST /api/decks/:id/track-modifications - Armazena IDs dos cards modificados na última edição
router.post('/decks/:id/track-modifications', flashcardsController.trackModifications);

// POST /api/decks/:id/clear-modifications - Limpa todas as modificações rastreadas
router.post('/decks/:id/clear-modifications', flashcardsController.clearModifications);

// PATCH /api/decks/:id/updates - Atualiza status e diretrizes do deck
router.patch('/decks/:id/updates', flashcardsController.updateDeckUpdates);

// DELETE /api/decks/:id - Deleta um deck
router.delete('/decks/:id', flashcardsController.deleteDeck);

// ============ FLASHCARDS (CRUD) ============
// GET /api/flashcards/:id - Busca um flashcard específico
router.get('/flashcards/:id', flashcardsController.getFlashcard);

// PUT /api/flashcards/:id - Atualiza um flashcard
router.put('/flashcards/:id', flashcardsController.updateFlashcard);

// POST /api/flashcards - Cria um novo flashcard
router.post('/flashcards', flashcardsController.createFlashcard);

// DELETE /api/flashcards/:id - Deleta um flashcard
router.delete('/flashcards/:id', flashcardsController.deleteFlashcard);

// POST /api/flashcards/:id/reorder - Reordena um flashcard para uma nova posição
router.post('/flashcards/:id/reorder', flashcardsController.reorderFlashcard);

// POST /api/flashcards/:id/upload-image - Faz upload de uma imagem
router.post('/flashcards/:id/upload-image', upload.single('image'), flashcardsController.uploadImage);

// DELETE /api/flashcards/:id/delete-image - Deleta uma imagem
router.delete('/flashcards/:id/delete-image', flashcardsController.deleteImage);

// ============ BUSCA ============
// GET /api/search?q=termo - Busca em todos os flashcards
router.get('/search', flashcardsController.search);

// ============ UTILIDADES ============
// POST /api/export-all-specialties-zip - Exporta todas especialidades em ZIP
router.post('/export-all-specialties-zip', flashcardsController.exportAllSpecialtiesZip);

// GET /api/export - Exporta summary.json
router.get('/export', flashcardsController.exportJSON);

// POST /api/backup - Cria backup
router.post('/backup', flashcardsController.createBackup);

// GET /api/stats - Estatísticas
router.get('/stats', flashcardsController.getStats);

// GET /api/updates - Painel de atualizações
router.get('/updates', flashcardsController.getUpdatesOverview);

// GET /api/logs - Logs de atividades
router.get('/logs', flashcardsController.getLogs);

module.exports = router;
