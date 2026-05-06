// ── DOM ──────────────────────────────────────────────────────
const fileInput     = document.getElementById('fileInput');
const dropzone      = document.getElementById('dropzone');
const previewArea   = document.getElementById('previewArea');
const previewImg    = document.getElementById('previewImg');
const scanOverlay   = document.getElementById('scanOverlay');
const scanBeam      = document.getElementById('scanBeam');
const scanPct       = document.getElementById('scanPct');
const doneBadge     = document.getElementById('doneBadge');
const metaName      = document.getElementById('metaName');
const metaSize      = document.getElementById('metaSize');
const runBtn        = document.getElementById('runBtn');
const serverPill    = document.getElementById('serverPill');
const sDot          = document.getElementById('sDot');
const sLabel        = document.getElementById('sLabel');

// Modal
const modalBg        = document.getElementById('modalBg');
const modalScanning  = document.getElementById('modalScanning');
const modalScanImg   = document.getElementById('modalScanImg');
const scanningSteps  = document.getElementById('scanningSteps');
const scanningLabel  = document.getElementById('scanningLabel');
const scanningFill   = document.getElementById('scanningFill');
const modalResult    = document.getElementById('modalResult');
const mrTitle        = document.getElementById('mrTitle');
const mrChip         = document.getElementById('mrChip');
const mrVerdictOverlay = document.getElementById('mrVerdictOverlay');
const mrFileInfo     = document.getElementById('mrFileInfo');
const modalResultImg = document.getElementById('modalResultImg');
const ringArc        = document.getElementById('ringArc');
const ringPct        = document.getElementById('ringPct');
const mrBarFill      = document.getElementById('mrBarFill');
const mrMetrics      = document.getElementById('mrMetrics');
const mrTags         = document.getElementById('mrTags');

// ── PARTICLES ────────────────────────────────────────────────
const canvas = document.getElementById('bgCanvas');
const ctx    = canvas.getContext('2d');
let pts = [];

function resize() { canvas.width = window.innerWidth; canvas.height = window.innerHeight; }
resize();
window.addEventListener('resize', () => { resize(); initPts(); });

function initPts() {
  const n = Math.floor(canvas.width * canvas.height / 16000);
  pts = Array.from({ length: n }, () => ({
    x:  Math.random() * canvas.width,
    y:  Math.random() * canvas.height,
    r:  Math.random() * 1.3 + 0.3,
    dx: (Math.random() - .5) * .22,
    dy: (Math.random() - .5) * .22,
    o:  Math.random() * .35 + .08,
  }));
}
initPts();

(function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  pts.forEach(p => {
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(232,200,74,${p.o})`;
    ctx.fill();
    p.x += p.dx; p.y += p.dy;
    if (p.x < 0 || p.x > canvas.width)  p.dx *= -1;
    if (p.y < 0 || p.y > canvas.height) p.dy *= -1;
  });
  requestAnimationFrame(draw);
})();

// ── TOASTS ───────────────────────────────────────────────────
function toast(icon, title, sub, dur = 3000) {
  const w = document.getElementById('toastWrap');
  const el = document.createElement('div');
  el.className = 'toast';
  el.innerHTML = `<div class="t-icon">${icon}</div><div><div class="t-title">${title}</div><div class="t-sub">${sub}</div></div>`;
  w.appendChild(el);
  setTimeout(() => { el.classList.add('bye'); setTimeout(() => el.remove(), 300); }, dur);
}

// ── SERVER CHECK ─────────────────────────────────────────────
async function checkServer() {
  try {
    await fetch('http://localhost:5000/analyze', { method: 'OPTIONS' });
    serverPill.classList.add('online');
    sLabel.textContent = 'server online';
  } catch {
    serverPill.classList.remove('online');
    sLabel.textContent = 'server offline';
  }
}
checkServer();
setInterval(checkServer, 8000);

// ── DRAG & DROP ──────────────────────────────────────────────
dropzone.addEventListener('dragover',  e => { e.preventDefault(); dropzone.classList.add('over'); });
dropzone.addEventListener('dragleave', () => dropzone.classList.remove('over'));
dropzone.addEventListener('drop', e => {
  e.preventDefault(); dropzone.classList.remove('over');
  const f = e.dataTransfer.files[0];
  if (f && f.type.startsWith('image/')) loadImage(f);
});
fileInput.addEventListener('change', () => {
  if (fileInput.files[0]) loadImage(fileInput.files[0]);
});

// ── LOAD IMAGE ───────────────────────────────────────────────
let currentFile = null;

function loadImage(file) {
  currentFile = file;
  const reader = new FileReader();
  reader.onload = e => {
    previewImg.src     = e.target.result;
    metaName.textContent = file.name;
    metaSize.textContent = (file.size / 1024).toFixed(1) + ' KB';

    dropzone.style.display    = 'none';
    previewArea.style.display = 'block';
    doneBadge.style.display   = 'none';
    scanOverlay.classList.add('active');
    scanBeam.classList.add('running');
    scanPct.textContent = '0%';
    runBtn.disabled = true;

    let pct = 0;
    const t = setInterval(() => {
      pct += Math.random() * 9 + 3;
      if (pct >= 100) {
        pct = 100;
        clearInterval(t);
        setTimeout(() => {
          scanBeam.classList.remove('running');
          scanOverlay.classList.remove('active');
          doneBadge.style.display = 'flex';
          runBtn.disabled = false;
          toast('🖼️', 'Image ready', file.name, 2400);
        }, 250);
      }
      scanPct.textContent = Math.floor(pct) + '%';
    }, 55);
  };
  reader.readAsDataURL(file);
}

// ── MODAL ────────────────────────────────────────────────────
function openModal() {
  modalBg.classList.add('open');
  document.body.style.overflow = 'hidden';
}
function closeModal() {
  modalBg.classList.remove('open');
  document.body.style.overflow = '';
}

// ── PIPELINE STEPS ───────────────────────────────────────────
const STEPS = ['Transformer', 'ELA', 'DCT Analysis', 'Ch. Correlation', 'Hybrid Score'];
const MSGS  = [
  'Running transformer inference…',
  'Computing ELA residuals…',
  'Analysing DCT frequency spectrum…',
  'Extracting channel correlations…',
  'Computing hybrid score…',
];

function buildSteps() {
  scanningSteps.innerHTML = STEPS.map((s, i) =>
    `<div class="s-step" id="ss${i}">${s}</div>`
  ).join('');
}

function setStep(i) {
  STEPS.forEach((_, j) => {
    const el = document.getElementById(`ss${j}`);
    if (!el) return;
    el.classList.remove('active', 'done');
    if (j < i)  el.classList.add('done');
    if (j === i) el.classList.add('active');
  });
  scanningFill.style.width = ((i / (STEPS.length - 1)) * 100) + '%';
  scanningLabel.textContent = MSGS[Math.min(i, MSGS.length - 1)];
}

// ── RUN ANALYSIS ─────────────────────────────────────────────
async function runAnalysis() {
  if (!currentFile) return;
  runBtn.disabled = true;

  // Show modal in scanning state
  modalScanning.style.display = 'flex';
  modalResult.style.display   = 'none';
  modalScanImg.src = previewImg.src;
  buildSteps();
  setStep(0);
  openModal();

  let stepIdx = 0;
  const stepTimer = setInterval(() => {
    stepIdx = Math.min(stepIdx + 1, STEPS.length - 1);
    setStep(stepIdx);
  }, 850);

  try {
    const fd = new FormData();
    fd.append('image', currentFile);
    const res = await fetch('http://localhost:5000/analyze', { method: 'POST', body: fd });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();

    clearInterval(stepTimer);
    setStep(STEPS.length - 1);
    scanningFill.style.width = '100%';
    scanningLabel.textContent = 'Analysis complete!';

    await wait(600);

    renderResult(data);
    modalScanning.style.display = 'none';
    modalResult.style.display   = 'grid';

    toast(
      data.result.includes('AI') ? '🤖' : '✅',
      data.result,
      `Confidence: ${data.confidence.toFixed(1)}%`
    );

  } catch (err) {
    clearInterval(stepTimer);
    closeModal();
    toast('⚠️', 'Connection failed', 'Is the Flask server running on port 5000?', 4500);
    console.error(err);
  } finally {
    runBtn.disabled = false;
  }
}

function wait(ms) { return new Promise(r => setTimeout(r, ms)); }

// ── RENDER RESULT ────────────────────────────────────────────
function renderResult(data) {
  const isAI = data.result.toLowerCase().includes('ai');
  const conf  = data.confidence;
  const a     = data.analysis || {};

  // Left panel
  modalResultImg.src = previewImg.src;
  mrVerdictOverlay.textContent = data.result;
  mrVerdictOverlay.className   = 'mr-verdict-overlay ' + (isAI ? 'ai' : 'real');
  mrFileInfo.innerHTML = `
    ${currentFile.name}<br>
    ${(currentFile.size / 1024).toFixed(1)} KB &nbsp;·&nbsp; ${currentFile.type.split('/')[1].toUpperCase()}`;

  // Right: header
  mrTitle.textContent = data.result;
  mrTitle.className   = 'mr-title ' + (isAI ? 'ai' : 'real');
  mrChip.textContent  = isAI ? 'Synthetic' : 'Authentic';
  mrChip.className    = 'mr-chip ' + (isAI ? 'ai' : 'real');

  // Ring (circumference for r=36 → 226)
  const circ   = 226;
  const offset = circ - (conf / 100) * circ;
  ringArc.style.strokeDashoffset = circ;
  ringArc.style.stroke = isAI ? '#f07070' : '#52d68a';
  requestAnimationFrame(() => requestAnimationFrame(() => {
    ringArc.style.strokeDashoffset = offset;
  }));
  countUp(ringPct, 0, conf, 1200, v => v.toFixed(1) + '%');

  // Bar
  mrBarFill.style.width = '0%';
  mrBarFill.className   = 'mr-bar-fill ' + (isAI ? 'ai' : 'real');
  requestAnimationFrame(() => requestAnimationFrame(() => {
    mrBarFill.style.width = conf + '%';
  }));

  // Metrics
  const metrics = [
    { icon: '🧠', name: 'Model Score',    val: (a.model_confidence ?? '—') + '%',              bar: a.model_confidence || 0,  col: isAI ? '#f07070' : '#52d68a' },
    { icon: '📉', name: 'ELA Residual',   val: a.ela_mean != null ? a.ela_mean.toFixed(1) : '—', bar: Math.min((a.ela_mean||0)/20*100,100), col: '#4ecdc4' },
    { icon: '🌊', name: 'DCT HF Ratio',   val: a.dct_hf_ratio != null ? a.dct_hf_ratio.toFixed(4):'—', bar: Math.min((a.dct_hf_ratio||0)/.25*100,100), col: '#e8c84a' },
    { icon: '🎨', name: 'Channel Corr.',  val: a.channel_corr != null ? a.channel_corr.toFixed(3):'—', bar: (a.channel_corr||0)*100, col: '#f07070' },
    { icon: '📡', name: 'Noise Level',    val: a.noise ?? '—',                                  bar: Math.min((a.noise||0)/120*100,100), col: '#52d68a' },
    { icon: '⚖️', name: 'Forensic Score', val: a.forensic_prob != null ? a.forensic_prob.toFixed(1)+'%':'—', bar: a.forensic_prob||0, col: isAI ? '#f07070' : '#52d68a' },
  ];

  mrMetrics.innerHTML = metrics.map((m, i) => `
    <div class="mc" style="animation-delay:${i*0.06}s">
      <div class="mc-icon">${m.icon}</div>
      <div class="mc-name">${m.name}</div>
      <div class="mc-val">${m.val}</div>
      <div class="mc-bar"><div class="mc-bar-fill" style="width:0%;background:${m.col}" data-w="${m.bar}"></div></div>
    </div>`).join('');

  requestAnimationFrame(() => requestAnimationFrame(() => {
    document.querySelectorAll('.mc-bar-fill').forEach(el => {
      el.style.width = el.dataset.w + '%';
    });
  }));

  // Tags
  mrTags.innerHTML = buildTags(a, isAI).map(([cls, txt]) =>
    `<span class="stag ${cls}">${txt}</span>`
  ).join('');
}

// ── COUNT UP ─────────────────────────────────────────────────
function countUp(el, from, to, dur, fmt) {
  const start = performance.now();
  (function step(now) {
    const t    = Math.min((now - start) / dur, 1);
    const ease = 1 - Math.pow(1 - t, 3);
    el.textContent = fmt(from + (to - from) * ease);
    if (t < 1) requestAnimationFrame(step);
  })(performance.now());
}

// ── SIGNAL TAGS ──────────────────────────────────────────────
function buildTags(a, isAI) {
  const t = [];
  if (a.noise != null)
    t.push(a.noise < 40 ? ['bad','🔇 Smooth texture'] : a.noise < 65 ? ['warn','〰 Moderate noise'] : ['ok','✓ Natural noise']);
  if (a.ela_suspicion != null)
    t.push(a.ela_suspicion > .65 ? ['bad','⚡ Low ELA residual'] : a.ela_suspicion > .35 ? ['warn','⚠ Weak ELA signal'] : ['ok','✓ Normal ELA']);
  if (a.dct_hf_ratio != null)
    t.push(a.dct_hf_ratio < .06 ? ['bad','📉 HF energy deficit'] : a.dct_hf_ratio < .12 ? ['warn','〰 Low HF energy'] : ['ok','✓ Natural frequency']);
  if (a.channel_corr != null)
    t.push(a.channel_corr > .92 ? ['bad','🎨 High channel corr.'] : a.channel_corr > .80 ? ['warn','〰 Elevated ch. corr.'] : ['ok','✓ Normal colour dist.']);
  t.push(isAI ? ['bad','🤖 Synthetic origin likely'] : ['ok','✅ Authentic origin likely']);
  return t;
}