// ============================================
// SERVIDOR DE VALIDACIÓN DE KEYS
// Node.js + Express
// ============================================

const express = require('express');
const cors = require('cors');
const fs = require('fs');
const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// Archivo para guardar keys
const KEYS_FILE = 'keys.json';

// Cargar keys desde archivo
function loadKeys() {
    if (fs.existsSync(KEYS_FILE)) {
        const data = fs.readFileSync(KEYS_FILE, 'utf8');
        return JSON.parse(data);
    }
    return [];
}

// Guardar keys en archivo
function saveKeys(keys) {
    fs.writeFileSync(KEYS_FILE, JSON.stringify(keys, null, 2));
}

// Generar key aleatoria
function generateKey() {
    const timestamp = Date.now();
    const random = Math.random().toString(36).substr(2, 8).toUpperCase();
    return `KEY-${timestamp}-${random}`;
}

// ===== ENDPOINTS =====

// Generar nueva key
app.post('/generate', (req, res) => {
    const keys = loadKeys();
    const duration = req.body.duration || 7; // Días por defecto
    const newKey = generateKey();
    
    const created = new Date();
    const expiry = new Date(created.getTime() + duration * 24 * 60 * 60 * 1000);
    
    const keyData = {
        key: newKey,
        duration: duration,
        createdAt: created.toISOString(),
        expiry: expiry.toISOString(),
        active: true,
        uses: 0
    };
    
    keys.unshift(keyData); // Añadir al inicio
    saveKeys(keys);
    
    console.log('✓ Key generada:', newKey, `(${duration} días)`);
    
    res.json({ 
        success: true,
        key: newKey,
        duration: duration,
        expiry: expiry.toISOString(),
        total_keys: keys.length
    });
});

// Validar key (usado por Roblox)
app.get('/validate', (req, res) => {
    const key = req.query.key;
    
    if (!key) {
        return res.json({ 
            valid: false,
            message: 'No se proporcionó una key'
        });
    }
    
    const keys = loadKeys();
    const keyData = keys.find(k => k.key === key);
    
    if (keyData && keyData.active) {
        // Incrementar contador de usos
        keyData.uses = (keyData.uses || 0) + 1;
        keyData.lastUsed = new Date().toISOString();
        saveKeys(keys);
        
        console.log('✓ Key válida:', key);
        
        return res.json({ 
            valid: true,
            message: 'Key verificada correctamente'
        });
    } else {
        console.log('✗ Key inválida:', key);
        
        return res.json({ 
            valid: false,
            message: 'Key no encontrada o inactiva'
        });
    }
});

// Servir el script principal (con validación de key)
app.get('/script.lua', (req, res) => {
    const key = req.query.key;
    
    if (!key) {
        return res.send(`
            game.Players.LocalPlayer:Kick("❌ KEY REQUERIDA ❌\\n\\nNo se proporcionó una key.\\n\\nGenera una key en: tu-sitio-web.com")
        `);
    }
    
    const keys = loadKeys();
    const keyData = keys.find(k => k.key === key);
    
    if (!keyData || !keyData.active) {
        console.log('✗ Intento de acceso con key inválida:', key);
        return res.send(`
            game.Players.LocalPlayer:Kick("❌ KEY INVÁLIDA ❌\\n\\nLa key proporcionada no es válida.\\n\\nGenera una key válida en: tu-sitio-web.com\\n\\nKey: ${key}")
        `);
    }
    
    // Verificar si la key ha expirado
    const now = new Date();
    const expiry = new Date(keyData.expiry);
    
    if (expiry < now) {
        console.log('✗ Intento de acceso con key expirada:', key);
        return res.send(`
            game.Players.LocalPlayer:Kick("❌ KEY EXPIRADA ❌\\n\\nTu key ha expirado.\\n\\nExpiró el: ${expiry.toLocaleString('es-ES')}\\n\\nGenera una nueva key en: tu-sitio-web.com")
        `);
    }
    
    // Key válida - incrementar usos y servir el script
    keyData.uses = (keyData.uses || 0) + 1;
    keyData.lastUsed = new Date().toISOString();
    saveKeys(keys);
    
    console.log('✓ Script servido para key:', key, `(Usos: ${keyData.uses})`);
    
    // Leer y enviar el script principal
    try {
        const scriptContent = fs.readFileSync('22s_duels_main.lua', 'utf8');
        res.setHeader('Content-Type', 'text/plain');
        res.send(scriptContent);
    } catch (error) {
        console.error('Error al leer el script:', error);
        res.send(`
            game.Players.LocalPlayer:Kick("❌ ERROR DEL SERVIDOR ❌\\n\\nNo se pudo cargar el script.\\n\\nContacta al soporte.")
        `);
    }
});

// Listar todas las keys (admin)
app.get('/list-keys', (req, res) => {
    const keys = loadKeys();
    res.json({ 
        keys: keys,
        total: keys.length,
        active: keys.filter(k => k.active).length
    });
});

// Desactivar una key (admin)
app.delete('/delete/:key', (req, res) => {
    const keyToDelete = req.params.key;
    const keys = loadKeys();
    
    const keyIndex = keys.findIndex(k => k.key === keyToDelete);
    
    if (keyIndex !== -1) {
        keys[keyIndex].active = false;
        saveKeys(keys);
        
        console.log('✓ Key desactivada:', keyToDelete);
        
        res.json({ 
            success: true,
            message: 'Key desactivada correctamente'
        });
    } else {
        res.json({ 
            success: false,
            message: 'Key no encontrada'
        });
    }
});

// Página principal
app.get('/', (req, res) => {
    res.send(`
        <!DOCTYPE html>
        <html>
        <head>
            <title>22S DUELS - Key System</title>
            <style>
                body {
                    font-family: Arial, sans-serif;
                    background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                    color: white;
                    display: flex;
                    justify-content: center;
                    align-items: center;
                    min-height: 100vh;
                    margin: 0;
                }
                .container {
                    background: rgba(0, 0, 0, 0.7);
                    padding: 40px;
                    border-radius: 20px;
                    text-align: center;
                    max-width: 500px;
                }
                h1 {
                    margin-bottom: 10px;
                }
                .subtitle {
                    color: #a0aec0;
                    margin-bottom: 30px;
                }
                button {
                    background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                    color: white;
                    border: none;
                    padding: 15px 40px;
                    font-size: 18px;
                    border-radius: 10px;
                    cursor: pointer;
                    transition: transform 0.2s;
                }
                button:hover {
                    transform: scale(1.05);
                }
                #resultado {
                    margin-top: 30px;
                    padding: 20px;
                    background: rgba(255, 255, 255, 0.1);
                    border-radius: 10px;
                    display: none;
                }
                .key-display {
                    font-size: 24px;
                    color: #48bb78;
                    font-weight: bold;
                    margin: 15px 0;
                    word-break: break-all;
                }
            </style>
        </head>
        <body>
            <div class="container">
                <h1>🔑 22S DUELS</h1>
                <p class="subtitle">Sistema de Keys</p>
                <button onclick="generarKey()">Generar Key</button>
                <div id="resultado">
                    <h2>✓ Key Generada</h2>
                    <div class="key-display" id="keyDisplay"></div>
                    <p>Copia esta key y pégala en el script</p>
                </div>
            </div>

            <script>
                async function generarKey() {
                    try {
                        const response = await fetch('/generate', {
                            method: 'POST'
                        });
                        
                        const data = await response.json();
                        
                        if (data.success) {
                            document.getElementById('keyDisplay').textContent = data.key;
                            document.getElementById('resultado').style.display = 'block';
                        }
                    } catch (error) {
                        alert('Error al generar key: ' + error.message);
                    }
                }
            </script>
        </body>
        </html>
    `);
});

// Iniciar servidor
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log('='.repeat(50));
    console.log('🚀 Servidor de Keys iniciado');
    console.log('='.repeat(50));
    console.log(`📡 Puerto: ${PORT}`);
    console.log(`🌐 URL: http://localhost:${PORT}`);
    console.log('='.repeat(50));
    console.log('Endpoints disponibles:');
    console.log('  POST /generate - Generar nueva key');
    console.log('  GET  /validate?key=XXX - Validar key');
    console.log('  GET  /list-keys - Listar todas las keys');
    console.log('  DELETE /delete/:key - Desactivar key');
    console.log('='.repeat(50));
});
