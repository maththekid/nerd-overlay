// Script de teste para verificar caminhos e DLLs no executável
const { app, BrowserWindow } = require('electron');
const path = require('path');
const fs = require('fs');

let testWindow = null;

app.whenReady().then(() => {
    // Criar janela de teste
    testWindow = new BrowserWindow({
        width: 800,
        height: 600,
        webPreferences: {
            nodeIntegration: false,
            contextIsolation: true
        }
    });

    const results = [];
    
    results.push('=== TESTE DE CAMINHOS E DLLs ===\n');
    results.push(`Data/Hora: ${new Date().toLocaleString()}\n`);
    results.push(`isPackaged: ${app.isPackaged}`);
    results.push(`getAppPath(): ${app.getAppPath()}`);
    results.push(`process.resourcesPath: ${process.resourcesPath}`);
    results.push(`app.getPath('exe'): ${app.getPath('exe')}`);
    results.push(`__dirname: ${__dirname}\n`);
    
    const resourcesPath = app.isPackaged ? process.resourcesPath : path.join(app.getAppPath(), '..');
    results.push(`resourcesPath calculado: ${resourcesPath}\n`);
    
    const injectorPath = path.join(resourcesPath, 'injector_silent.exe');
    const dllPath = path.join(resourcesPath, 'nerd_overlay.dll');
    
    results.push('=== VERIFICAÇÃO DOS ARQUIVOS ===');
    results.push(`\ninjectorPath: ${injectorPath}`);
    const injectorExists = fs.existsSync(injectorPath);
    results.push(`injector existe? ${injectorExists ? '✅ SIM' : '❌ NÃO'}`);
    
    if (injectorExists) {
        const stats = fs.statSync(injectorPath);
        results.push(`  Tamanho: ${stats.size} bytes`);
        results.push(`  Modificado: ${stats.mtime.toLocaleString()}`);
    }
    
    results.push(`\ndllPath: ${dllPath}`);
    const dllExists = fs.existsSync(dllPath);
    results.push(`dll existe? ${dllExists ? '✅ SIM' : '❌ NÃO'}`);
    
    if (dllExists) {
        const stats = fs.statSync(dllPath);
        results.push(`  Tamanho: ${stats.size} bytes`);
        results.push(`  Modificado: ${stats.mtime.toLocaleString()}`);
    }
    
    // Listar conteúdo da pasta resources
    results.push('\n=== CONTEÚDO DA PASTA RESOURCES ===');
    try {
        const files = fs.readdirSync(resourcesPath);
        results.push(`Total de arquivos/pastas: ${files.length}\n`);
        files.forEach(file => {
            const fullPath = path.join(resourcesPath, file);
            const stats = fs.statSync(fullPath);
            const type = stats.isDirectory() ? '[DIR]' : '[FILE]';
            const size = stats.isDirectory() ? '' : ` (${stats.size} bytes)`;
            results.push(`${type} ${file}${size}`);
        });
    } catch (e) {
        results.push(`❌ Erro ao listar: ${e.message}`);
    }
    
    // Verificar módulo bytenode
    results.push('\n=== VERIFICAÇÃO DO BYTENODE ===');
    try {
        require('bytenode');
        results.push('✅ Módulo bytenode carregado com sucesso');
    } catch (e) {
        results.push(`❌ Erro ao carregar bytenode: ${e.message}`);
    }
    
    // Resultado final
    results.push('\n=== RESULTADO FINAL ===');
    if (injectorExists && dllExists) {
        results.push('✅ TESTE PASSOU - Todos os arquivos necessários foram encontrados!');
    } else {
        results.push('❌ TESTE FALHOU - Arquivos faltando:');
        if (!injectorExists) results.push('  - injector_silent.exe');
        if (!dllExists) results.push('  - nerd_overlay.dll');
    }
    
    const output = results.join('\n');
    console.log(output);
    
    // Salvar em arquivo
    const logPath = path.join(app.getPath('userData'), 'test-dll-paths.txt');
    fs.writeFileSync(logPath, output);
    results.push(`\n📄 Log salvo em: ${logPath}`);
    
    // Mostrar na janela
    testWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(`
        <!DOCTYPE html>
        <html>
        <head>
            <meta charset="UTF-8">
            <title>Teste de DLLs - Nerd Overlay</title>
            <style>
                body {
                    font-family: 'Courier New', monospace;
                    background: #1e1e1e;
                    color: #d4d4d4;
                    padding: 20px;
                    margin: 0;
                }
                pre {
                    background: #252526;
                    padding: 15px;
                    border-radius: 5px;
                    border-left: 3px solid #007acc;
                    overflow-x: auto;
                    white-space: pre-wrap;
                    word-wrap: break-word;
                }
                .success { color: #4ec9b0; }
                .error { color: #f48771; }
                h1 { color: #4ec9b0; }
                button {
                    background: #007acc;
                    color: white;
                    border: none;
                    padding: 10px 20px;
                    border-radius: 3px;
                    cursor: pointer;
                    font-size: 14px;
                    margin-top: 10px;
                }
                button:hover {
                    background: #005a9e;
                }
            </style>
        </head>
        <body>
            <h1>🔍 Teste de DLLs - Nerd Overlay</h1>
            <pre>${output.replace(/✅/g, '<span class="success">✅</span>').replace(/❌/g, '<span class="error">❌</span>')}</pre>
            <button onclick="window.close()">Fechar</button>
        </body>
        </html>
    `)}`);
    
    console.log(`\n📄 Log completo salvo em: ${logPath}`);
    console.log('\n⏱️ Janela fechará automaticamente em 30 segundos ou clique no botão Fechar');
    
    // Fechar após 30 segundos
    setTimeout(() => {
        if (testWindow && !testWindow.isDestroyed()) {
            testWindow.close();
        }
        app.quit();
    }, 30000);
});
