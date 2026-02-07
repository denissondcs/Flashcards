/**
 * Servidor Node.js para Flashcards Medicina
 * Permite edição em tempo real com sincronização automática
 */

const express = require('express');
const path = require('path');
const cors = require('cors');
const multer = require('multer');
const apiRoutes = require('./routes/api');

const app = express();
const PORT = process.env.PORT || 3000;

// Configuração do Multer para upload de imagens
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
            cb(new Error('Tipo de arquivo não permitido. Use PNG, JPG ou GIF.'));
        }
    }
});

// Middlewares
app.use(cors());
app.use(express.json({ limit: '50mb' })); // Suporta dados grandes
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Disponibiliza upload para as rotas
app.set('upload', upload);

// Servir arquivos estáticos
app.use(express.static(path.join(__dirname, '../public')));

// Servir imagens dos flashcards
app.use('/images', express.static(path.join(__dirname, '../flashcards_output')));

// Rotas da API
app.use('/api', apiRoutes);

// Rota principal - serve a aplicação
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, '../public/index.html'));
});

// Tratamento de erros
app.use((err, req, res, next) => {
    console.error('Erro no servidor:', err);
    res.status(500).json({
        success: false,
        error: err.message || 'Erro interno do servidor'
    });
});

// Inicia o servidor
app.listen(PORT, () => {
    console.log('='.repeat(70));
    console.log('🚀 Servidor de Flashcards Medicina');
    console.log('='.repeat(70));
    console.log(`\n✓ Servidor rodando em: http://localhost:${PORT}`);
    console.log(`✓ API disponível em: http://localhost:${PORT}/api`);
    console.log('\nPara parar o servidor: Ctrl + C\n');
    console.log('='.repeat(70));
});

module.exports = app;
