/**
 * Sistema de Logging de Atividades
 * Versão: 31/01/2026 01:45
 */

const fs = require('fs').promises;
const fsSync = require('fs');
const path = require('path');

const LOGS_DIR = path.join(__dirname, '../../flashcards_output/logs');
const LOG_FILE = path.join(LOGS_DIR, 'activity_log.json');
const MAX_LOGS = 1000; // Mantém últimos 1000 logs

/**
 * Garante que o diretório de logs existe
 */
function ensureLogsDir() {
    if (!fsSync.existsSync(LOGS_DIR)) {
        fsSync.mkdirSync(LOGS_DIR, { recursive: true });
    }
}

/**
 * Carrega logs existentes
 */
async function loadLogs() {
    ensureLogsDir();

    if (!fsSync.existsSync(LOG_FILE)) {
        return [];
    }

    try {
        const data = await fs.readFile(LOG_FILE, 'utf-8');
        return JSON.parse(data);
    } catch (error) {
        console.error('Erro ao carregar logs:', error);
        return [];
    }
}

/**
 * Salva logs
 */
async function saveLogs(logs) {
    ensureLogsDir();

    // Mantém apenas os últimos MAX_LOGS registros
    const trimmedLogs = logs.slice(-MAX_LOGS);

    await fs.writeFile(LOG_FILE, JSON.stringify(trimmedLogs, null, 2), 'utf-8');
}

/**
 * Registra uma ação
 * @param {string} action - Tipo de ação (card_created, card_edited, etc.)
 * @param {object} details - Detalhes da ação
 */
async function log(action, details) {
    try {
        const logs = await loadLogs();

        const entry = {
            id: `log_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
            timestamp: new Date().toISOString(),
            action,
            details,
            date: new Date().toLocaleString('pt-BR', {
                day: '2-digit',
                month: '2-digit',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit'
            })
        };

        logs.push(entry);
        await saveLogs(logs);

        return entry;
    } catch (error) {
        console.error('Erro ao registrar log:', error);
    }
}

/**
 * Obtém todos os logs
 */
async function getLogs(limit = 100) {
    const logs = await loadLogs();
    return logs.slice(-limit).reverse(); // Últimos N logs, mais recentes primeiro
}

/**
 * Limpa logs antigos
 */
async function clearOldLogs() {
    await saveLogs([]);
}

module.exports = {
    log,
    getLogs,
    clearOldLogs
};
