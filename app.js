// app.js - frontend dengan koneksi ke backend express untuk rate limit & keamanan

const API_BASE = '/api';
let currentOutput = '';
let historyStack = [];

// DOM elements
const codeInput = document.getElementById('codeInput');
const encryptBtn = document.getElementById('encryptBtn');
const decryptBtn = document.getElementById('decryptBtn');
const copyOutputBtn = document.getElementById('copyOutputBtn');
const downloadOutputBtn = document.getElementById('downloadOutputBtn');
const langSelect = document.getElementById('langSelect');
const fileUpload = document.getElementById('fileUpload');
const dropZone = document.getElementById('dropZone');
const highlightOutput = document.getElementById('highlightOutput');
const consoleDiv = document.getElementById('consoleLog');
const charCountSpan = document.getElementById('charCount');
const clearHistoryBtn = document.getElementById('clearHistoryBtn');
const themeToggle = document.getElementById('themeToggle');
const notification = document.getElementById('notification');
const clearConsoleBtn = document.getElementById('clearConsole');

// Helper console log
function addConsoleMsg(msg, type = 'info') {
    const div = document.createElement('div');
    div.innerHTML = `> ${new Date().toLocaleTimeString()} - ${msg}`;
    div.className = type === 'error' ? 'text-red-400' : 'text-cyan-300';
    consoleDiv.appendChild(div);
    consoleDiv.scrollTop = consoleDiv.scrollHeight;
}

function showNotif(msg, isError = false) {
    notification.innerText = msg;
    notification.classList.remove('translate-x-full', 'opacity-0');
    notification.classList.add('translate-x-0', 'opacity-100');
    notification.style.background = isError ? 'rgba(200,0,0,0.8)' : 'rgba(0,200,200,0.8)';
    setTimeout(() => {
        notification.classList.add('translate-x-full', 'opacity-0');
    }, 3000);
}

// Update char count
function updateCharCount() {
    charCountSpan.innerText = codeInput.value.length + ' karakter';
}
codeInput.addEventListener('input', updateCharCount);

// Obfuscation sederhana + multi-layer (client side fallback, tapi kita panggil backend untuk obfuscate super)
async function processCode(action) {
    const code = codeInput.value;
    if (!code.trim()) {
        showNotif('Masukkan kode terlebih dahulu!', true);
        return;
    }
    // Loading indicator
    const originalText = encryptBtn.innerText;
    encryptBtn.disabled = true;
    decryptBtn.disabled = true;
    encryptBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Processing';
    
    try {
        let endpoint = action === 'encrypt' ? '/obfuscate' : '/deobfuscate';
        const response = await fetch(API_BASE + endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ 
                code: code, 
                language: langSelect.value,
                options: { multiLayer: true, renameVars: true, base64: true, xor: true }
            })
        });
        if (!response.ok) throw new Error('Server error');
        const data = await response.json();
        if (data.success) {
            currentOutput = data.result;
            highlightOutput.innerText = currentOutput;
            hljs.highlightElement(highlightOutput);
            // add history
            historyStack.unshift({ type: action, input: code.substring(0,80), output: currentOutput.substring(0,80), timestamp: Date.now() });
            if (historyStack.length > 10) historyStack.pop();
            addConsoleMsg(`${action === 'encrypt' ? 'Obfuskasi' : 'Deobfuskasi'} berhasil. Panjang output: ${currentOutput.length} karakter`);
            showNotif('Proses sukses!');
        } else {
            throw new Error(data.error || 'Gagal proses');
        }
    } catch (err) {
        addConsoleMsg(`Error: ${err.message}`, 'error');
        showNotif(`Gagal: ${err.message}`, true);
        // Fallback client-side simple
        if (action === 'encrypt') {
            let fallback = btoa(unescape(encodeURIComponent(code))); // base64 sederhana
            currentOutput = `// Simple Obf (base64):\n${fallback}`;
        } else {
            currentOutput = code; // dummy
        }
        highlightOutput.innerText = currentOutput;
    } finally {
        encryptBtn.disabled = false;
        decryptBtn.disabled = false;
        encryptBtn.innerHTML = originalText;
        decryptBtn.innerHTML = '<i class="fas fa-unlock-alt"></i> Decrypt/Deobfuscate';
    }
}

encryptBtn.addEventListener('click', () => processCode('encrypt'));
decryptBtn.addEventListener('click', () => processCode('decrypt'));

copyOutputBtn.addEventListener('click', () => {
    if (!currentOutput) { showNotif('Tidak ada output', true); return; }
    navigator.clipboard.writeText(currentOutput);
    showNotif('Output disalin ke clipboard!');
    addConsoleMsg('Output dicopy.');
});

downloadOutputBtn.addEventListener('click', () => {
    if (!currentOutput) return;
    const blob = new Blob([currentOutput], {type: 'text/plain'});
    const a = document.createElement('a');
    const url = URL.createObjectURL(blob);
    a.href = url;
    a.download = `shielded_code_${Date.now()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    addConsoleMsg('File didownload.');
});

// Drag & Drop
dropZone.addEventListener('dragover', (e) => { e.preventDefault(); dropZone.classList.add('border-cyan-300'); });
dropZone.addEventListener('dragleave', () => dropZone.classList.remove('border-cyan-300'));
dropZone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropZone.classList.remove('border-cyan-300');
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
});
fileUpload.addEventListener('change', (e) => { if(e.target.files[0]) handleFile(e.target.files[0]); });

function handleFile(file) {
    const reader = new FileReader();
    reader.onload = (ev) => {
        codeInput.value = ev.target.result;
        updateCharCount();
        addConsoleMsg(`File ${file.name} dimuat.`);
        showNotif(`File ${file.name} berhasil diunggah`);
        // auto detect language by extension
        const ext = file.name.split('.').pop();
        const langMap = {js:'javascript', py:'python', php:'php', html:'html', css:'css', json:'json', java:'java', cpp:'cpp'};
        if (langMap[ext]) langSelect.value = langMap[ext];
    };
    reader.readAsText(file);
}

// Real-time syntax highlighting on input (debounced)
let debounceTimer;
codeInput.addEventListener('input', () => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
        const code = codeInput.value;
        if (code.trim() !== '') {
            // hanya tampilkan preview tidak merusak logika
            hljs.highlightElement(highlightOutput);
        }
    }, 600);
});

// History
clearHistoryBtn.addEventListener('click', () => { historyStack = []; addConsoleMsg('History dibersihkan'); showNotif('History direset'); });

// Theme switcher
let dark = true;
themeToggle.addEventListener('click', () => {
    dark = !dark;
    if (dark) {
        document.body.style.background = "radial-gradient(circle at 20% 30%, #0a0f1e, #03060c)";
        themeToggle.innerHTML = '<i class="fas fa-moon"></i> Mode';
    } else {
        document.body.style.background = "#eef2ff";
        document.body.classList.add('text-gray-800');
        themeToggle.innerHTML = '<i class="fas fa-sun"></i> Light';
    }
});

clearConsoleBtn.addEventListener('click', () => { consoleDiv.innerHTML = '<div>> Console cleared.</div>'; });

// Particle background canvas sederhana
const canvas = document.getElementById('particlesCanvas');
const ctx = canvas.getContext('2d');
let particles = [];
function resizeCanvas() { canvas.width = window.innerWidth; canvas.height = window.innerHeight; }
window.addEventListener('resize', resizeCanvas);
resizeCanvas();
for(let i=0;i<60;i++) particles.push({x:Math.random()*canvas.width, y:Math.random()*canvas.height, r:Math.random()*2+1, dx:(Math.random()-0.5)*0.5, dy:(Math.random()-0.5)*0.5});
function drawParticles() {
    if(!ctx) return;
    ctx.clearRect(0,0,canvas.width,canvas.height);
    ctx.fillStyle = '#0ff';
    for(let p of particles) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI*2);
        ctx.fillStyle = `rgba(0, 255, 255, ${Math.random() * 0.4 + 0.2})`;
        ctx.fill();
        p.x += p.dx; p.y += p.dy;
        if(p.x<0||p.x>canvas.width) p.dx*=-1;
        if(p.y<0||p.y>canvas.height) p.dy*=-1;
    }
    requestAnimationFrame(drawParticles);
}
drawParticles();
updateCharCount();
addConsoleMsg("UI siap. Backend harus dijalankan dengan node server.js");