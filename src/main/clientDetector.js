const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

/**
 * Tipos de clientes suportados
 */
const ClientType = {
    FORGE: 'forge',
    LUNAR: 'lunar',
    BADLION: 'badlion',
    UNKNOWN: 'unknown'
};

/**
 * Nomes amigáveis dos clientes
 */
const ClientNames = {
    [ClientType.FORGE]: 'Forge',
    [ClientType.LUNAR]: 'Lunar Client',
    [ClientType.BADLION]: 'Badlion Client',
    [ClientType.UNKNOWN]: 'Minecraft'
};

/**
 * Detecta o tipo de cliente Minecraft baseado no PID do processo
 * @param {number} pid - PID do processo javaw.exe
 * @returns {string} Tipo do cliente detectado
 */
function detectClientType(pid) {
    if (!pid) {
        console.log('[CLIENT DETECTOR] PID inválido ou não fornecido');
        return ClientType.UNKNOWN;
    }
    
    console.log('[CLIENT DETECTOR] Analisando processo PID:', pid);
    
    // Método 1: Tentar com WMIC
    try {
        const output = execSync(
            `wmic process where "ProcessId=${pid}" get CommandLine /format:list`,
            { encoding: 'utf8', timeout: 3000, windowsHide: true }
        ).toString();
        
        const commandLine = output.toLowerCase();
        console.log('[CLIENT DETECTOR] Linha de comando obtida (primeiros 200 chars):', commandLine.substring(0, 200));
        
        // Detectar Lunar Client
        if (commandLine.includes('lunarclient') || 
            commandLine.includes('.lunarclient') ||
            commandLine.includes('lunar-prod') ||
            commandLine.includes('lunar-assets')) {
            console.log('[CLIENT DETECTOR] ✓ Detectado: Lunar Client');
            return ClientType.LUNAR;
        }
        
        // Detectar Badlion Client
        if (commandLine.includes('badlion') || 
            commandLine.includes('blclient') ||
            commandLine.includes('badlionclient')) {
            console.log('[CLIENT DETECTOR] ✓ Detectado: Badlion Client');
            return ClientType.BADLION;
        }
        
        // Detectar Forge
        if (commandLine.includes('forge') || 
            commandLine.includes('fml') ||
            commandLine.includes('minecraftforge')) {
            console.log('[CLIENT DETECTOR] ✓ Detectado: Forge');
            return ClientType.FORGE;
        }
        
        // Se tem .minecraft mas não é nenhum cliente específico, assume Forge
        if (commandLine.includes('.minecraft')) {
            console.log('[CLIENT DETECTOR] ✓ Detectado: Minecraft (assumindo Forge)');
            return ClientType.FORGE;
        }
        
        console.log('[CLIENT DETECTOR] ⚠️ Cliente não identificado via WMIC');
        
    } catch (e) {
        console.error('[CLIENT DETECTOR] ⚠️ Erro ao usar WMIC:', e.message);
    }
    
    // Método 2: Tentar com PowerShell
    try {
        console.log('[CLIENT DETECTOR] Tentando PowerShell para obter linha de comando...');
        const psCommand = `(Get-Process -Id ${pid} -ErrorAction SilentlyContinue).CommandLine`;
        const output = execSync(`powershell -NoProfile -Command "${psCommand}"`, {
            encoding: 'utf8',
            timeout: 3000,
            windowsHide: true
        }).toString();
        
        const commandLine = output.toLowerCase();
        console.log('[CLIENT DETECTOR] PowerShell - Linha de comando obtida (primeiros 200 chars):', commandLine.substring(0, 200));
        
        // Detectar Lunar Client
        if (commandLine.includes('lunarclient') || 
            commandLine.includes('.lunarclient') ||
            commandLine.includes('lunar-prod') ||
            commandLine.includes('lunar-assets')) {
            console.log('[CLIENT DETECTOR] ✓ Detectado via PowerShell: Lunar Client');
            return ClientType.LUNAR;
        }
        
        // Detectar Badlion Client
        if (commandLine.includes('badlion') || 
            commandLine.includes('blclient') ||
            commandLine.includes('badlionclient')) {
            console.log('[CLIENT DETECTOR] ✓ Detectado via PowerShell: Badlion Client');
            return ClientType.BADLION;
        }
        
        // Detectar Forge
        if (commandLine.includes('forge') || 
            commandLine.includes('fml') ||
            commandLine.includes('minecraftforge')) {
            console.log('[CLIENT DETECTOR] ✓ Detectado via PowerShell: Forge');
            return ClientType.FORGE;
        }
        
        // Se tem .minecraft mas não é nenhum cliente específico, assume Forge
        if (commandLine.includes('.minecraft')) {
            console.log('[CLIENT DETECTOR] ✓ Detectado via PowerShell: Minecraft (assumindo Forge)');
            return ClientType.FORGE;
        }
        
        console.log('[CLIENT DETECTOR] ⚠️ Cliente não identificado via PowerShell');
        
    } catch (e) {
        console.error('[CLIENT DETECTOR] ⚠️ Erro ao usar PowerShell:', e.message);
    }
    
    console.log('[CLIENT DETECTOR] ⚠️ Não foi possível detectar o tipo de cliente - retornando UNKNOWN');
    return ClientType.UNKNOWN;
}

/**
 * Retorna o caminho do arquivo de log baseado no tipo de cliente
 * @param {string} clientType - Tipo do cliente
 * @returns {string} Caminho completo do arquivo de log
 */
function getLogPath(clientType) {
    const userProfile = process.env.USERPROFILE || process.env.HOME;
    const appData = process.env.APPDATA;
    const minecraftDir = path.join(appData, '.minecraft');
    
    switch (clientType) {
        case ClientType.FORGE:
            return path.join(minecraftDir, 'logs', 'latest.log');
            
        case ClientType.BADLION:
            // Badlion usa um subdiretório específico
            return path.join(minecraftDir, 'logs', 'blclient', 'minecraft', 'latest.log');
            
        case ClientType.LUNAR:
            return path.join(userProfile, '.lunarclient', 'profiles', 'lunar', '1.8', 'logs', 'latest.log');
            
        default:
            // Fallback para o caminho padrão (Forge)
            return path.join(minecraftDir, 'logs', 'latest.log');
    }
}

/**
 * Tenta encontrar o arquivo de log verificando múltiplos caminhos possíveis
 * @param {string} clientType - Tipo do cliente detectado
 * @returns {string|null} Caminho do log encontrado ou null
 */
function findLogFile(clientType) {
    const primaryPath = getLogPath(clientType);
    
    console.log('[CLIENT DETECTOR] Verificando caminho primário:', primaryPath);
    
    if (fs.existsSync(primaryPath)) {
        console.log('[CLIENT DETECTOR] ✓ Arquivo de log encontrado:', primaryPath);
        return primaryPath;
    }
    
    // Para Lunar, tentar caminhos alternativos (diferentes versões e estruturas)
    if (clientType === ClientType.LUNAR) {
        const userProfile = process.env.USERPROFILE || process.env.HOME;
        const alternatePaths = [
            // Estrutura profiles (mais recente)
            path.join(userProfile, '.lunarclient', 'profiles', 'lunar', '1.8', 'logs', 'latest.log'),
            path.join(userProfile, '.lunarclient', 'profiles', 'lunar', '1.7', 'logs', 'latest.log'),
            path.join(userProfile, '.lunarclient', 'profiles', 'lunar', '1.16', 'logs', 'latest.log'),
            path.join(userProfile, '.lunarclient', 'profiles', 'lunar', '1.17', 'logs', 'latest.log'),
            path.join(userProfile, '.lunarclient', 'profiles', 'lunar', '1.18', 'logs', 'latest.log'),
            path.join(userProfile, '.lunarclient', 'profiles', 'lunar', '1.19', 'logs', 'latest.log'),
            path.join(userProfile, '.lunarclient', 'profiles', 'lunar', '1.20', 'logs', 'latest.log'),
            // Estrutura offline (legado)
            path.join(userProfile, '.lunarclient', 'offline', 'lunar', '1.8', 'logs', 'latest.log'),
            path.join(userProfile, '.lunarclient', 'offline', 'lunar', '1.7', 'logs', 'latest.log'),
            path.join(userProfile, '.lunarclient', 'offline', 'lunar', '1.16', 'logs', 'latest.log'),
            path.join(userProfile, '.lunarclient', 'offline', 'lunar', '1.17', 'logs', 'latest.log'),
            path.join(userProfile, '.lunarclient', 'offline', 'lunar', '1.18', 'logs', 'latest.log'),
            path.join(userProfile, '.lunarclient', 'offline', 'lunar', '1.19', 'logs', 'latest.log'),
            path.join(userProfile, '.lunarclient', 'offline', 'lunar', '1.20', 'logs', 'latest.log'),
        ];
        
        for (const altPath of alternatePaths) {
            console.log('[CLIENT DETECTOR] Tentando caminho alternativo:', altPath);
            if (fs.existsSync(altPath)) {
                console.log('[CLIENT DETECTOR] ✓ Arquivo de log encontrado:', altPath);
                return altPath;
            }
        }
    }
    
    console.log('[CLIENT DETECTOR] ✗ Arquivo de log não encontrado');
    return null;
}

/**
 * Detecta o cliente e retorna informações completas
 * @param {number} pid - PID do processo
 * @returns {object} Informações do cliente detectado
 */
function detectClient(pid) {
    const clientType = detectClientType(pid);
    const clientName = ClientNames[clientType] || 'Minecraft';
    const logPath = findLogFile(clientType);
    
    const result = {
        type: clientType,
        name: clientName,
        logPath: logPath,
        detected: clientType !== ClientType.UNKNOWN,
        logFound: logPath !== null
    };
    
    console.log('[CLIENT DETECTOR] Resultado da detecção:', result);
    
    return result;
}

module.exports = {
    ClientType,
    ClientNames,
    detectClientType,
    getLogPath,
    findLogFile,
    detectClient
};
