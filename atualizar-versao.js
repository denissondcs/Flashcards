#!/usr/bin/env node

/**
 * Script para Atualizar Versão do Sistema
 *
 * Uso:
 *   node atualizar-versao.js patch "Corrigido bug X"
 *   node atualizar-versao.js minor "Nova funcionalidade Y"
 *   node atualizar-versao.js major "Mudança estrutural Z"
 */

const fs = require('fs');
const path = require('path');

// Argumentos da linha de comando
const args = process.argv.slice(2);
const tipoAtualizacao = args[0]; // patch, minor, major
const descricaoMudancas = args[1] || 'Atualização';

if (!tipoAtualizacao || !['patch', 'minor', 'major'].includes(tipoAtualizacao)) {
    console.error('❌ Erro: Tipo de atualização inválido');
    console.log('\nUso:');
    console.log('  node atualizar-versao.js patch "Descrição"');
    console.log('  node atualizar-versao.js minor "Descrição"');
    console.log('  node atualizar-versao.js major "Descrição"');
    process.exit(1);
}

// Caminho do arquivo
const appJsPath = path.join(__dirname, 'public', 'js', 'app.js');

// Lê o arquivo
let conteudo = fs.readFileSync(appJsPath, 'utf8');

// Extrai versão atual
const versaoAtualMatch = conteudo.match(/const APP_VERSION = '(\d+)\.(\d+)\.(\d+)'/);
if (!versaoAtualMatch) {
    console.error('❌ Erro: Não foi possível encontrar a versão atual');
    process.exit(1);
}

let [, major, minor, patch] = versaoAtualMatch.map(Number);

// Incrementa versão baseado no tipo
switch (tipoAtualizacao) {
    case 'major':
        major++;
        minor = 0;
        patch = 0;
        break;
    case 'minor':
        minor++;
        patch = 0;
        break;
    case 'patch':
        patch++;
        break;
}

const novaVersao = `${major}.${minor}.${patch}`;

// Data e hora atual (horário local da máquina - UTC-3 no Brasil)
const agora = new Date();
const ano = agora.getFullYear();
const mes = String(agora.getMonth() + 1).padStart(2, '0');
const dia = String(agora.getDate()).padStart(2, '0');
const hora = String(agora.getHours()).padStart(2, '0');
const minuto = String(agora.getMinutes()).padStart(2, '0');
const dataHora = `${ano}-${mes}-${dia} ${hora}:${minuto}`;

console.log(`\n⏰ Horário local da máquina: ${dataHora} (UTC${agora.getTimezoneOffset() / -60 >= 0 ? '+' : ''}${agora.getTimezoneOffset() / -60})`);

// Calcula timezone para exibir
const timezoneOffset = agora.getTimezoneOffset() / -60;
const timezoneStr = `UTC${timezoneOffset >= 0 ? '+' : ''}${timezoneOffset}`;
const dataHoraComTz = `${dataHora} (${timezoneStr})`;

// Atualiza o cabeçalho
const novoConteudo = conteudo
    .replace(
        /║  VERSÃO: .*?║/,
        `║  VERSÃO: ${novaVersao.padEnd(51)} ║`
    )
    .replace(
        /║  ÚLTIMA ATUALIZAÇÃO: .*?║/,
        `║  ÚLTIMA ATUALIZAÇÃO: ${dataHoraComTz.padEnd(36).substring(0, 36)} ║`
    )
    .replace(
        /║  MUDANÇAS: .*?║/,
        `║  MUDANÇAS: ${descricaoMudancas.slice(0, 51).padEnd(51)} ║`
    )
    .replace(
        /const APP_VERSION = '.*?';/,
        `const APP_VERSION = '${novaVersao}';`
    )
    .replace(
        /const APP_UPDATE_DATE = '.*?';/,
        `const APP_UPDATE_DATE = '${dataHora}';`
    )
    .replace(
        /const APP_UPDATE_NOTES = '.*?';/,
        `const APP_UPDATE_NOTES = '${descricaoMudancas}';`
    );

// Salva o arquivo
fs.writeFileSync(appJsPath, novoConteudo, 'utf8');

console.log('\n✅ Versão atualizada com sucesso!\n');
console.log(`   Versão anterior: ${versaoAtualMatch[0].match(/\d+\.\d+\.\d+/)[0]}`);
console.log(`   Nova versão:     ${novaVersao}`);
console.log(`   Data/Hora:       ${dataHora}`);
console.log(`   Mudanças:        ${descricaoMudancas}`);
console.log('\n💡 Não esqueça de:');
console.log('   1. Recarregar o navegador (Ctrl+Shift+R)');
console.log('   2. Verificar o console (F12) para confirmar versão');
console.log('   3. Verificar indicador visual no canto inferior direito\n');
