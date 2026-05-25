const express = require('express');
const rateLimit = require('express-rate-limit');
const crypto = require('crypto');
const app = express();
const port = process.env.PORT || 3000;

// Middleware
app.use(express.json({ limit: '2mb' }));
app.use(express.static('public')); // tempatkan index.html, style.css, app.js di folder public

// Rate limiter
const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 30,
    message: { success: false, error: 'Terlalu banyak permintaan, coba lagi nanti.' }
});
app.use('/api/', limiter);

// Fungsi obfuscate sederhana namun kuat (multi-layer)
function obfuscateCode(code, options = {}) {
    let result = code;
    // 1. Minify sederhana
    result = result.replace(/\s+/g, ' ').trim();
    // 2. base64 encoding sebagian string
    if (options.base64) {
        result = result.replace(/['"](.*?)['"]/g, (match) => {
            let encoded = Buffer.from(match.slice(1,-1)).toString('base64');
            return `atob("${encoded}")`;
        });
    }
    // 3. rename variabel sederhana (demo)
    let varCounter = 0;
    result = result.replace(/\b(let|var|const)\s+([a-zA-Z_][a-zA-Z0-9_]*)/g, (_, keyword, varName) => {
        return `${keyword} _v${varCounter++}`;
    });
    // 4. XOR encode nilai numerik
    if (options.xor) {
        result = result.replace(/\b(\d+)\b/g, (num) => `( ${num} ^ 0x55 )`);
    }
    // 5. multi-layer wrap dengan eval
    let final = `(function(){ ${result} })();`;
    return final;
}

function deobfuscateCode(code) {
    // sederhana: coba eval aman? Tidak, kita hanya beautify dan decode base64 yang tampak
    let decoded = code;
    // reverse base64 atob calls
    decoded = decoded.replace(/atob\("([A-Za-z0-9+/=]+)"\)/g, (_, b64) => {
        try {
            let original = Buffer.from(b64, 'base64').toString('utf8');
            return `'${original}'`;
        } catch(e) { return _; }
    });
    // beautify sederhana tambah newline
    decoded = decoded.replace(/;/g, ';\n').replace(/{/g, '{\n').replace(/}/g, '\n}');
    return decoded;
}

// Endpoint obfuscate
app.post('/api/obfuscate', (req, res) => {
    let { code, language, options } = req.body;
    if (!code || typeof code !== 'string') {
        return res.status(400).json({ success: false, error: 'Kode tidak valid' });
    }
    if (code.length > 500000) return res.status(413).json({ success: false, error: 'Kode terlalu besar' });
    try {
        const opts = { multiLayer: true, renameVars: true, base64: true, xor: true, ...options };
        let obfuscated = obfuscateCode(code, opts);
        res.json({ success: true, result: obfuscated, language });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

app.post('/api/deobfuscate', (req, res) => {
    let { code, language } = req.body;
    if (!code) return res.status(400).json({ success: false, error: 'Kode kosong' });
    try {
        let pretty = deobfuscateCode(code);
        res.json({ success: true, result: pretty });
    } catch(err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

app.listen(port, () => {
    console.log(`CodeShield Studio backend berjalan di http://localhost:${port}`);
});