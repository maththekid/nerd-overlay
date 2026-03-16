const { execSync } = require('child_process');

let lastWindowState = null;
let detectionInterval = null;

/**
 * Detecta o estado da janela do Minecraft (fullscreen, borderless, windowed)
 * @param {number} pid - PID do processo do Minecraft
 * @returns {string} 'fullscreen', 'borderless', 'windowed', ou 'unknown'
 */
function detectMinecraftWindowState(pid) {
    if (!pid) return 'unknown';
    
    try {
        // Usar PowerShell para obter informações da janela
        const script = `
            Add-Type @"
                using System;
                using System.Runtime.InteropServices;
                public class Win32 {
                    [DllImport("user32.dll")]
                    public static extern IntPtr GetForegroundWindow();
                    
                    [DllImport("user32.dll")]
                    public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint lpdwProcessId);
                    
                    [DllImport("user32.dll")]
                    [return: MarshalAs(UnmanagedType.Bool)]
                    public static extern bool GetWindowRect(IntPtr hWnd, out RECT lpRect);
                    
                    [DllImport("user32.dll")]
                    public static extern int GetWindowLong(IntPtr hWnd, int nIndex);
                    
                    [StructLayout(LayoutKind.Sequential)]
                    public struct RECT {
                        public int Left;
                        public int Top;
                        public int Right;
                        public int Bottom;
                    }
                }
"@
            
            $process = Get-Process -Id ${pid} -ErrorAction SilentlyContinue
            if (-not $process) {
                Write-Output "process_not_found"
                exit
            }
            
            $hwnd = $process.MainWindowHandle
            if ($hwnd -eq 0) {
                Write-Output "no_window"
                exit
            }
            
            # Obter dimensões da janela
            $rect = New-Object Win32+RECT
            [Win32]::GetWindowRect($hwnd, [ref]$rect) | Out-Null
            
            $width = $rect.Right - $rect.Left
            $height = $rect.Bottom - $rect.Top
            
            # Obter estilo da janela
            $GWL_STYLE = -16
            $WS_CAPTION = 0x00C00000
            $WS_BORDER = 0x00800000
            
            $style = [Win32]::GetWindowLong($hwnd, $GWL_STYLE)
            $hasBorder = ($style -band $WS_BORDER) -ne 0
            $hasCaption = ($style -band $WS_CAPTION) -ne 0
            
            # Obter dimensões da tela
            Add-Type -AssemblyName System.Windows.Forms
            $screen = [System.Windows.Forms.Screen]::PrimaryScreen
            $screenWidth = $screen.Bounds.Width
            $screenHeight = $screen.Bounds.Height
            
            # Verificar se a janela está em foco
            $foregroundWindow = [Win32]::GetForegroundWindow()
            $isFocused = $hwnd -eq $foregroundWindow
            
            # Determinar o estado
            $isFullSize = ($width -ge $screenWidth - 10) -and ($height -ge $screenHeight - 10)
            
            if ($isFullSize -and -not $hasBorder -and -not $hasCaption) {
                Write-Output "fullscreen"
            } elseif ($isFullSize -and -not $hasCaption) {
                Write-Output "borderless"
            } else {
                Write-Output "windowed"
            }
            
            # Adicionar informação de foco
            if ($isFocused) {
                Write-Output "focused"
            } else {
                Write-Output "unfocused"
            }
        `;
        
        const result = execSync(`powershell -NoProfile -ExecutionPolicy Bypass -Command "${script.replace(/"/g, '\\"')}"`, {
            encoding: 'utf8',
            timeout: 5000, // Aumentado de 2000 para 5000ms
            windowsHide: true,
            maxBuffer: 1024 * 1024 // 1MB buffer
        }).toString().trim();
        
        const lines = result.split('\n').map(l => l.trim());
        
        if (lines[0] === 'process_not_found' || lines[0] === 'no_window') {
            return 'unknown';
        }
        
        const state = lines[0];
        const focused = lines[1] === 'focused';
        
        return { state, focused };
        
    } catch (e) {
        // Não logar erro se for timeout - é esperado em sistemas lentos
        if (e.code !== 'ETIMEDOUT') {
            console.error('[WINDOW DETECTOR] Erro ao detectar estado da janela:', e.message);
        }
        return 'unknown';
    }
}

/**
 * Inicia monitoramento contínuo do estado da janela
 * @param {number} pid - PID do processo do Minecraft
 * @param {function} callback - Função chamada quando o estado muda
 * @param {number} interval - Intervalo de verificação em ms (padrão: 3000)
 */
function startWindowStateMonitoring(pid, callback, interval = 3000) {
    if (detectionInterval) {
        stopWindowStateMonitoring();
    }
    
    console.log('[WINDOW DETECTOR] Iniciando monitoramento do estado da janela');
    
    // Verificação inicial
    const initialState = detectMinecraftWindowState(pid);
    lastWindowState = initialState;
    callback(initialState);
    
    // Monitoramento contínuo
    detectionInterval = setInterval(() => {
        const currentState = detectMinecraftWindowState(pid);
        
        // Ignorar se retornou 'unknown' (erro de timeout)
        if (currentState === 'unknown') {
            return;
        }
        
        // Verificar se houve mudança
        if (JSON.stringify(currentState) !== JSON.stringify(lastWindowState)) {
            console.log('[WINDOW DETECTOR] Estado da janela mudou:', lastWindowState, '->', currentState);
            lastWindowState = currentState;
            callback(currentState);
        }
    }, interval);
}

/**
 * Para o monitoramento do estado da janela
 */
function stopWindowStateMonitoring() {
    if (detectionInterval) {
        clearInterval(detectionInterval);
        detectionInterval = null;
        lastWindowState = null;
        console.log('[WINDOW DETECTOR] Monitoramento parado');
    }
}

module.exports = {
    detectMinecraftWindowState,
    startWindowStateMonitoring,
    stopWindowStateMonitoring
};
