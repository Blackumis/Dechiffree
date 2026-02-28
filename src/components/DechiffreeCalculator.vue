<script setup>
import { ref, computed, watch } from 'vue';
import {
    vigenere, affine, affineCoPrimes,
    playfair, hill, enigma,
    ENIGMA_ROTORS, ENIGMA_REFLECTORS
} from '../utils/crypto.js';

// ─── Cipher selection ────────────────────────────────────────
const activeCipher = ref('vigenere');
const ciphers = [
    { id: 'vigenere', label: 'Vigenère' },
    { id: 'affine',   label: 'Affine'   },
    { id: 'playfair', label: 'Playfair' },
    { id: 'hill',     label: 'Hill'     },
    { id: 'enigma',   label: 'Enigma'   },
];

// ─── I/O ─────────────────────────────────────────────────────
const inputText  = ref('');
const outputText = ref('');
const errorMsg   = ref('');
const copied     = ref(false);

// ─── Vigenère ────────────────────────────────────────────────
const vigKey = ref('KEY');

// ─── Affine ──────────────────────────────────────────────────
const affA = ref(5);
const affB = ref(8);

// ─── Playfair ────────────────────────────────────────────────
const pfKey = ref('MONARCHY');

const pfSquare = computed(() => {
    try { return playfair.buildSquare(pfKey.value || 'A'); }
    catch { return []; }
});

// ─── Hill ────────────────────────────────────────────────────
const hillK = ref([3, 3, 2, 5]); // default: det=9, valid

const hillDet = computed(() => {
    const [a, b, c, d] = hillK.value.map(Number);
    const det = ((a * d - b * c) % 26 + 26) % 26;
    return det;
});

const hillDetValid = computed(() => {
    const det = hillDet.value;
    if (det === 0) return false;
    for (let x = 1; x < 26; x++) if ((det * x) % 26 === 1) return true;
    return false;
});

// ─── Enigma ──────────────────────────────────────────────────
const rotorNames = Object.keys(ENIGMA_ROTORS);     // ['I','II','III','IV','V']
const reflNames  = Object.keys(ENIGMA_REFLECTORS); // ['UKW-B','UKW-C']

const enigmaSettings = ref({
    rotorL: 'I', rotorM: 'II', rotorR: 'III',
    posL: 'A', posM: 'A', posR: 'A',
    ringL: 'A', ringM: 'A', ringR: 'A',
    reflector: 'UKW-B',
    plugboard: '',
});

// ─── Enigma validation ───────────────────────────────────────
const enigmaRotorsValid = computed(() => {
    const { rotorL, rotorM, rotorR } = enigmaSettings.value;
    return new Set([rotorL, rotorM, rotorR]).size === 3;
});

// ─── Helpers ─────────────────────────────────────────────────
const forceAlpha1 = (field, which) => {
    let v = enigmaSettings.value[field].replace(/[^A-Za-z]/g, '').toUpperCase().slice(0, 1) || 'A';
    enigmaSettings.value[field] = v;
};

// ─── Core run function ───────────────────────────────────────
const run = (mode) => {
    errorMsg.value   = '';
    outputText.value = '';
    try {
        const t = inputText.value;
        if (!t.trim()) { errorMsg.value = 'Input text is empty.'; return; }

        let result = '';
        switch (activeCipher.value) {
            case 'vigenere':
                result = mode === 'enc'
                    ? vigenere.encrypt(t, vigKey.value)
                    : vigenere.decrypt(t, vigKey.value);
                break;
            case 'affine':
                result = mode === 'enc'
                    ? affine.encrypt(t, affA.value, affB.value)
                    : affine.decrypt(t, affA.value, affB.value);
                break;
            case 'playfair':
                result = mode === 'enc'
                    ? playfair.encrypt(t, pfKey.value)
                    : playfair.decrypt(t, pfKey.value);
                break;
            case 'hill': {
                const [a,b,c,d] = hillK.value;
                result = mode === 'enc'
                    ? hill.encrypt(t, a, b, c, d)
                    : hill.decrypt(t, a, b, c, d);
                break;
            }
            case 'enigma':
                // Enigma is reciprocal: same fn for enc + dec
                result = enigma.process(t, enigmaSettings.value);
                break;
        }
        outputText.value = result;
    } catch (e) {
        errorMsg.value = e.message;
    }
};

const swap = () => {
    if (!outputText.value) return;
    inputText.value  = outputText.value;
    outputText.value = '';
    errorMsg.value   = '';
};

const copyOutput = async () => {
    if (!outputText.value) return;
    await navigator.clipboard.writeText(outputText.value);
    copied.value = true;
    setTimeout(() => (copied.value = false), 1500);
};

const clear = () => {
    inputText.value = '';
    outputText.value = '';
    errorMsg.value = '';
};

// Reset output when input changes
watch(inputText, () => { outputText.value = ''; errorMsg.value = ''; });
watch(activeCipher, () => { outputText.value = ''; errorMsg.value = ''; });
</script>

<template>
  <div class="page">
    <div class="card">

      <!-- ───── HEADER ───── -->
      <header class="header">
        <div class="header-inner">
          <span class="logo">DCH</span>
          <div>
            <h1 class="title">DECHIFFREE</h1>
            <p class="subtitle">CRYPTOGRAPHIC CALCULATOR</p>
          </div>
        </div>
      </header>

      <!-- ───── CIPHER TABS ───── -->
      <nav class="tabs">
        <button
          v-for="c in ciphers" :key="c.id"
          class="tab"
          :class="{ 'tab--active': activeCipher === c.id }"
          @click="activeCipher = c.id"
        >{{ c.label }}</button>
      </nav>

      <!-- ───── CIPHER SETTINGS ───── -->
      <div class="settings-panel">

        <!-- VIGENÈRE -->
        <div v-if="activeCipher === 'vigenere'" class="settings-inner">
          <div class="field">
            <label class="lbl">KEY</label>
            <input v-model="vigKey" class="inp" type="text" placeholder="e.g. SECRET" spellcheck="false" />
            <p class="hint">Key repeats cyclically. Non-alpha chars in key are ignored.</p>
          </div>
        </div>

        <!-- AFFINE -->
        <div v-if="activeCipher === 'affine'" class="settings-inner">
          <div class="grid-2">
            <div class="field">
              <label class="lbl">SLOPE &mdash; <em>a</em></label>
              <select v-model.number="affA" class="inp inp--sel">
                <option v-for="v in affineCoPrimes" :key="v" :value="v">{{ v }}</option>
              </select>
              <p class="hint">Must be coprime with 26</p>
            </div>
            <div class="field">
              <label class="lbl">SHIFT &mdash; <em>b</em></label>
              <input v-model.number="affB" class="inp" type="number" min="0" max="25" />
              <p class="hint">E(x) = (ax + b) mod 26</p>
            </div>
          </div>
        </div>

        <!-- PLAYFAIR -->
        <div v-if="activeCipher === 'playfair'" class="settings-inner">
          <div class="field">
            <label class="lbl">KEY PHRASE</label>
            <input v-model="pfKey" class="inp" type="text" placeholder="e.g. MONARCHY" spellcheck="false" />
            <p class="hint">I and J are treated as the same letter.</p>
          </div>
          <!-- 5×5 square preview -->
          <div class="pf-matrix" v-if="pfSquare.length === 25">
            <div class="pf-cell" v-for="(ch, i) in pfSquare" :key="i">{{ ch }}</div>
          </div>
        </div>

        <!-- HILL -->
        <div v-if="activeCipher === 'hill'" class="settings-inner">
          <label class="lbl">KEY MATRIX (2×2)</label>
          <div class="hill-wrap">
            <span class="hill-bracket">[</span>
            <div class="hill-grid">
              <input v-model.number="hillK[0]" class="inp inp--cell" type="number" />
              <input v-model.number="hillK[1]" class="inp inp--cell" type="number" />
              <input v-model.number="hillK[2]" class="inp inp--cell" type="number" />
              <input v-model.number="hillK[3]" class="inp inp--cell" type="number" />
            </div>
            <span class="hill-bracket">]</span>
          </div>
          <p class="hint" :class="{ 'hint--err': !hillDetValid }">
            det ≡ {{ hillDet }} (mod 26) &mdash;
            <span v-if="hillDetValid">✓ Invertible</span>
            <span v-else>✗ Not invertible — try [[3,3],[2,5]] or [[1,2],[3,5]]</span>
          </p>
        </div>

        <!-- ENIGMA -->
        <div v-if="activeCipher === 'enigma'" class="settings-inner">
          <!-- Rotors row -->
          <div class="enigma-section-label">ROTORS &amp; POSITIONS</div>
          <div class="grid-3 gap-sm">
            <div class="field">
              <label class="lbl lbl--sub">LEFT</label>
              <select v-model="enigmaSettings.rotorL" class="inp inp--sel">
                <option v-for="r in rotorNames" :key="r" :value="r">{{ r }}</option>
              </select>
            </div>
            <div class="field">
              <label class="lbl lbl--sub">MIDDLE</label>
              <select v-model="enigmaSettings.rotorM" class="inp inp--sel">
                <option v-for="r in rotorNames" :key="r" :value="r">{{ r }}</option>
              </select>
            </div>
            <div class="field">
              <label class="lbl lbl--sub">RIGHT</label>
              <select v-model="enigmaSettings.rotorR" class="inp inp--sel">
                <option v-for="r in rotorNames" :key="r" :value="r">{{ r }}</option>
              </select>
            </div>
          </div>

          <div class="grid-3 gap-sm mt-sm">
            <div class="field">
              <label class="lbl lbl--sub">START L</label>
              <input v-model="enigmaSettings.posL" class="inp inp--alpha" type="text" maxlength="1" spellcheck="false"
                @input="forceAlpha1('posL')" />
            </div>
            <div class="field">
              <label class="lbl lbl--sub">START M</label>
              <input v-model="enigmaSettings.posM" class="inp inp--alpha" type="text" maxlength="1" spellcheck="false"
                @input="forceAlpha1('posM')" />
            </div>
            <div class="field">
              <label class="lbl lbl--sub">START R</label>
              <input v-model="enigmaSettings.posR" class="inp inp--alpha" type="text" maxlength="1" spellcheck="false"
                @input="forceAlpha1('posR')" />
            </div>
          </div>

          <!-- Ring settings row -->
          <div class="enigma-section-label mt-sm">RING SETTINGS</div>
          <div class="grid-3 gap-sm">
            <div class="field">
              <label class="lbl lbl--sub">RING L</label>
              <input v-model="enigmaSettings.ringL" class="inp inp--alpha" type="text" maxlength="1" spellcheck="false"
                @input="forceAlpha1('ringL')" />
            </div>
            <div class="field">
              <label class="lbl lbl--sub">RING M</label>
              <input v-model="enigmaSettings.ringM" class="inp inp--alpha" type="text" maxlength="1" spellcheck="false"
                @input="forceAlpha1('ringM')" />
            </div>
            <div class="field">
              <label class="lbl lbl--sub">RING R</label>
              <input v-model="enigmaSettings.ringR" class="inp inp--alpha" type="text" maxlength="1" spellcheck="false"
                @input="forceAlpha1('ringR')" />
            </div>
          </div>

          <!-- Reflector + Plugboard -->
          <div class="grid-2 gap-sm mt-sm">
            <div class="field">
              <label class="lbl lbl--sub">REFLECTOR</label>
              <select v-model="enigmaSettings.reflector" class="inp inp--sel">
                <option v-for="r in reflNames" :key="r" :value="r">{{ r }}</option>
              </select>
            </div>
            <div class="field">
              <label class="lbl lbl--sub">PLUGBOARD</label>
              <input v-model="enigmaSettings.plugboard" class="inp" type="text" placeholder="AB CD EF …" spellcheck="false" />
            </div>
          </div>
          <!-- Validation + Example -->
          <p v-if="!enigmaRotorsValid" class="hint hint--err">⚠ Each rotor (L/M/R) must be unique!</p>
          <p class="hint">Enigma is <strong>reciprocal</strong> — same settings encrypt &amp; decrypt.</p>
          <details class="enigma-example">
            <summary>Example Settings</summary>
            <pre class="enigma-example-pre">Rotors:    I   II   III
Positions: A   A    A
Rings:     A   A    A
Reflector: UKW-B
Plugboard: (empty)

Input:  HELLOWORLD
Output: ILBDAAMTAZ

To decrypt: keep same settings,
input ILBDAAMTAZ → HELLOWORLD</pre>
          </details>
        </div>
      </div>

      <!-- ───── INPUT ───── -->
      <div class="io-section">
        <div class="io-header">
          <label class="lbl">INPUT</label>
          <button class="icon-btn" @click="clear" title="Clear all">✕ CLEAR</button>
        </div>
        <textarea
          v-model="inputText"
          class="inp inp--area"
          rows="4"
          placeholder="Type or paste your text here..."
          spellcheck="false"
        ></textarea>
      </div>

      <!-- ───── ACTION BUTTONS ───── -->
      <div class="action-row">
        <button class="btn btn--enc" @click="run('enc')">
          <span class="btn-icon">⬡</span> ENCRYPT
        </button>
        <button class="btn btn--dec" @click="run('dec')">
          <span class="btn-icon">⬡</span> DECRYPT
        </button>
      </div>

      <!-- ───── ERROR ───── -->
      <div v-if="errorMsg" class="error-box">
        <span class="error-icon">!</span>
        <pre class="error-text">{{ errorMsg }}</pre>
      </div>

      <!-- ───── OUTPUT ───── -->
      <div class="io-section">
        <div class="io-header">
          <label class="lbl">RESULT</label>
          <div class="output-actions">
            <button class="icon-btn" @click="swap" title="Use result as new input">⇅ SWAP</button>
            <button class="icon-btn" :class="{ 'icon-btn--copied': copied }" @click="copyOutput" title="Copy to clipboard">
              {{ copied ? '✓ COPIED' : '⧉ COPY' }}
            </button>
          </div>
        </div>
        <textarea
          v-model="outputText"
          class="inp inp--area inp--output"
          rows="4"
          readonly
          placeholder="Result will appear here..."
          spellcheck="false"
        ></textarea>
      </div>

    </div>
  </div>
</template>

<style scoped>
@import url('https://fonts.googleapis.com/css2?family=Space+Mono:ital,wght@0,400;0,700;1,400&display=swap');

/* ── Reset / Base ────────────────────────────────────────── */
*, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

.page {
  min-height: 100vh;
  background: #f0f0f0;
  display: flex;
  justify-content: center;
  align-items: flex-start;
  padding: 40px 20px 60px;
  font-family: 'Space Mono', monospace;
}

/* ── Card ────────────────────────────────────────────────── */
.card {
  width: 100%;
  max-width: 640px;
  background: #fff;
  border: 4px solid #000;
  box-shadow: 10px 10px 0 #000;
}

/* ── Header ──────────────────────────────────────────────── */
.header {
  border-bottom: 4px solid #000;
  padding: 24px 32px;
}
.header-inner {
  display: flex;
  align-items: center;
  gap: 20px;
}
.logo {
  font-size: 2.2rem;
  font-weight: 700;
  background: #000;
  color: #fff;
  padding: 8px 12px;
  line-height: 1;
  flex-shrink: 0;
}
.title {
  font-size: 2rem;
  font-weight: 700;
  line-height: 1;
  letter-spacing: 0.05em;
}
.subtitle {
  font-size: 0.7rem;
  font-weight: 400;
  letter-spacing: 0.12em;
  color: #555;
  margin-top: 4px;
}

/* ── Tabs ────────────────────────────────────────────────── */
.tabs {
  display: flex;
  border-bottom: 4px solid #000;
  overflow-x: auto;
}
.tab {
  flex: 1;
  min-width: 90px;
  padding: 12px 8px;
  background: #fff;
  border: none;
  border-right: 3px solid #000;
  font-family: 'Space Mono', monospace;
  font-size: 0.75rem;
  font-weight: 700;
  text-transform: uppercase;
  cursor: pointer;
  letter-spacing: 0.05em;
  transition: background 0.1s;
}
.tab:last-child { border-right: none; }
.tab:hover { background: #e8e8e8; }
.tab--active {
  background: #000;
  color: #fff;
}

/* ── Settings Panel ──────────────────────────────────────── */
.settings-panel {
  border-bottom: 4px solid #000;
  padding: 24px 32px;
  background: #fafafa;
}
.settings-inner { display: flex; flex-direction: column; gap: 14px; }

/* ── Fields ──────────────────────────────────────────────── */
.field { display: flex; flex-direction: column; gap: 6px; }
.lbl {
  font-size: 0.7rem;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
}
.lbl--sub { font-size: 0.65rem; color: #444; }

/* ── Inputs ──────────────────────────────────────────────── */
.inp {
  width: 100%;
  padding: 10px 12px;
  border: 3px solid #000;
  background: #fff;
  font-family: 'Space Mono', monospace;
  font-size: 0.95rem;
  color: #000;
  outline: none;
  transition: box-shadow 0.1s, transform 0.1s, background 0.1s;
}
.inp:focus {
  background: #efefef;
  box-shadow: 4px 4px 0 #000;
  transform: translate(-2px, -2px);
}
.inp--sel {
  appearance: none;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='3'%3E%3Cpolyline points='6 9 12 15 18 9'/%3E%3C/svg%3E");
  background-repeat: no-repeat;
  background-position: right 10px center;
  background-size: 1em;
  cursor: pointer;
  padding-right: 32px;
}
.inp--area {
  resize: vertical;
  min-height: 100px;
  line-height: 1.6;
}
.inp--output { background: #f4f4f4; cursor: default; }
.inp--cell {
  padding: 10px 6px;
  text-align: center;
  font-size: 1.1rem;
  font-weight: 700;
}
.inp--alpha {
  text-align: center;
  font-size: 1.15rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.1em;
}

/* ── Hint / note ─────────────────────────────────────────── */
.hint {
  font-size: 0.68rem;
  color: #666;
  line-height: 1.5;
}
.hint--err { color: #c00; font-weight: 700; }

/* ── Playfair 5×5 matrix ─────────────────────────────────── */
.pf-matrix {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 4px;
  margin-top: 4px;
}
.pf-cell {
  aspect-ratio: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 2px solid #000;
  font-weight: 700;
  font-size: 0.9rem;
  background: #fff;
}

/* ── Hill 2×2 matrix ─────────────────────────────────────── */
.hill-wrap {
  display: flex;
  align-items: center;
  gap: 6px;
}
.hill-bracket {
  font-size: 3.5rem;
  font-weight: 200;
  line-height: 1;
  color: #000;
  margin-top: -4px;
}
.hill-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  flex: 1;
}

/* ── Enigma sections ─────────────────────────────────────── */
.enigma-section-label {
  font-size: 0.68rem;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  padding: 4px 8px;
  background: #000;
  color: #fff;
  display: inline-block;
}

/* ── Grid helpers ────────────────────────────────────────── */
.grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
.grid-3 { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 10px; }
.gap-sm  { gap: 10px; }
.mt-sm   { margin-top: 10px; }

/* ── I/O Sections ────────────────────────────────────────── */
.io-section { padding: 24px 32px; border-bottom: 4px solid #000; }
.io-section:last-child { border-bottom: none; }
.io-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 10px;
}

/* ── Action Row ──────────────────────────────────────────── */
.action-row {
  display: flex;
  border-bottom: 4px solid #000;
}
.btn {
  flex: 1;
  padding: 18px;
  border: none;
  border-right: 3px solid #000;
  font-family: 'Space Mono', monospace;
  font-size: 1rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  transition: background 0.1s, transform 0.1s, box-shadow 0.1s;
}
.btn:last-child { border-right: none; }
.btn--enc {
  background: #000;
  color: #fff;
}
.btn--dec {
  background: #fff;
  color: #000;
}
.btn:hover { opacity: 0.85; }
.btn:active { transform: translate(2px, 2px); }
.btn-icon { font-size: 1.2rem; }

/* ── Icon buttons ────────────────────────────────────────── */
.icon-btn {
  background: none;
  border: 2px solid #000;
  font-family: 'Space Mono', monospace;
  font-size: 0.7rem;
  font-weight: 700;
  padding: 4px 10px;
  cursor: pointer;
  letter-spacing: 0.05em;
  transition: background 0.1s, color 0.1s;
}
.icon-btn:hover { background: #000; color: #fff; }
.icon-btn--copied { background: #000; color: #fff; }
.output-actions { display: flex; gap: 8px; }

/* ── Error box ───────────────────────────────────────────── */
.error-box {
  display: flex;
  gap: 14px;
  align-items: flex-start;
  background: #fff;
  border-top: 4px solid #c00;
  border-bottom: 4px solid #c00;
  padding: 16px 32px;
}
.error-icon {
  font-size: 1.4rem;
  font-weight: 700;
  color: #c00;
  flex-shrink: 0;
  width: 28px;
  height: 28px;
  border: 3px solid #c00;
  display: flex;
  align-items: center;
  justify-content: center;
  line-height: 1;
}
.error-text {
  font-family: 'Space Mono', monospace;
  font-size: 0.78rem;
  color: #c00;
  white-space: pre-wrap;
  line-height: 1.6;
}

/* ── Enigma Example ──────────────────────────────────────── */
.enigma-example {
  margin-top: 10px;
  font-size: 0.78rem;
  border: 2px solid #000;
  background: #fafafa;
}
.enigma-example summary {
  cursor: pointer;
  padding: 8px 12px;
  font-weight: 700;
  background: #eee;
  border-bottom: 2px solid #000;
}
.enigma-example[open] summary {
  border-bottom: 2px solid #000;
}
.enigma-example-pre {
  margin: 0;
  padding: 12px 14px;
  font-size: 0.72rem;
  line-height: 1.7;
  white-space: pre-wrap;
  background: #fafafa;
}

/* ── Responsive ──────────────────────────────────────────── */
@media (max-width: 480px) {
  .card { box-shadow: 6px 6px 0 #000; }
  .header, .settings-panel, .io-section { padding: 18px 20px; }
  .title { font-size: 1.5rem; }
  .logo { font-size: 1.6rem; }
  .tabs { flex-wrap: wrap; }
  .tab { min-width: 60px; font-size: 0.65rem; }
  .grid-2, .grid-3 { grid-template-columns: 1fr 1fr; }
  .grid-3 { grid-template-columns: 1fr 1fr; }
}
</style>
