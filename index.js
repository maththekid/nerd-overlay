const fs = require('fs');
const path = require('path');
const logFile = path.join(require('electron').app.getPath('userData'), 'nerd_app_log.txt');

// Recriar o arquivo de log sempre que a aplicação iniciar (limpa logs antigos)
try {
    const timestamp = new Date().toISOString();
    fs.writeFileSync(logFile, `=== NERD OVERLAY LOG ===\n`);
    fs.appendFileSync(logFile, `Iniciado em: ${timestamp}\n`);
    fs.appendFileSync(logFile, `Caminho do log: ${logFile}\n`);
    fs.appendFileSync(logFile, `=========================\n\n`);
} catch (e) {
    // Se falhar ao criar o arquivo, continua sem log
}

console.log = (...args) => fs.appendFileSync(logFile, args.join(' ') + '\n');
console.error = (...args) => fs.appendFileSync(logFile, 'ERROR: ' + args.join(' ') + '\n');
process.on('uncaughtException', (err) => fs.appendFileSync(logFile, 'CRASH: ' + String(err.stack) + '\n'));
process.on('unhandledRejection', (err) => fs.appendFileSync(logFile, 'REJECTION: ' + String(err.stack) + '\n'));
require('bytenode');
require('./src/handleUserId.js');
require('./src/main.js');
