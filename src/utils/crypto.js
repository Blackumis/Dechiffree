const mod = (n, m) => ((n % m) + m) % m;

const ord = (char) => char.toUpperCase().charCodeAt(0) - 65;

const chr = (n) => String.fromCharCode(mod(n, 26) + 65);

const gcd = (a, b) => (!b ? a : gcd(b, mod(a, b)));

const modInv = (a, m) => {
    a = mod(a, m);
    for (let x = 1; x < m; x++) if ((a * x) % m === 1) return x;
    return null; 
};
const clean = (s) => s.replace(/[^A-Za-z]/g, '').toUpperCase();

export const vigenere = {

    encrypt(text, key) {
        const k = clean(key);
        if (!k) throw new Error('Key must contain at least one letter.');
        let ki = 0;
        return [...text].map(c => {
            if (!/[A-Za-z]/.test(c)) return c;
            const base = c === c.toUpperCase() ? 65 : 97;
            const out = mod(ord(c) + ord(k[ki % k.length]), 26);
            ki++;
            return String.fromCharCode(out + base);
        }).join('');
    },

    decrypt(text, key) {
        const k = clean(key);
        if (!k) throw new Error('Key must contain at least one letter.');
        let ki = 0;
        return [...text].map(c => {
            if (!/[A-Za-z]/.test(c)) return c;
            const base = c === c.toUpperCase() ? 65 : 97;
            const out = mod(ord(c) - ord(k[ki % k.length]), 26);
            ki++;
            return String.fromCharCode(out + base);
        }).join('');
    },
};



export const affineCoPrimes = [1,3,5,7,9,11,15,17,19,21,23,25];

export const affine = {

    encrypt(text, a, b) {
        const A = parseInt(a), B = mod(parseInt(b), 26);
        if (isNaN(A) || isNaN(B)) throw new Error('a and b must be integers.');
        if (gcd(A, 26) !== 1) throw new Error(`'a' (${A}) must be coprime with 26.\nValid values: ${affineCoPrimes.join(', ')}`);
        return [...text].map(c => {
            if (!/[A-Za-z]/.test(c)) return c;
            const base = c === c.toUpperCase() ? 65 : 97;
            return String.fromCharCode(mod(A * ord(c) + B, 26) + base);
        }).join('');
    },

    decrypt(text, a, b) {
        const A = parseInt(a), B = mod(parseInt(b), 26);
        if (isNaN(A) || isNaN(B)) throw new Error('a and b must be integers.');
        if (gcd(A, 26) !== 1) throw new Error(`'a' (${A}) must be coprime with 26.\nValid values: ${affineCoPrimes.join(', ')}`);
        const aInv = modInv(A, 26);
        return [...text].map(c => {
            if (!/[A-Za-z]/.test(c)) return c;
            const base = c === c.toUpperCase() ? 65 : 97;
            return String.fromCharCode(mod(aInv * (ord(c) - B), 26) + base);
        }).join('');
    },
};



export const playfair = {

    buildSquare(key) {
        const seen = new Set();
        const sq = [];
        for (const c of (clean(key).replace(/J/g, 'I') + 'ABCDEFGHIKLMNOPQRSTUVWXYZ')) {
            if (!seen.has(c)) { seen.add(c); sq.push(c); }
        }
        return sq; 
    },


    _subPair(a, b, sq, dir) {
        const iA = sq.indexOf(a), iB = sq.indexOf(b);
        const rA = Math.floor(iA / 5), cA = iA % 5;
        const rB = Math.floor(iB / 5), cB = iB % 5;
        if (rA === rB) {                                   
            return sq[rA * 5 + mod(cA + dir, 5)] + sq[rB * 5 + mod(cB + dir, 5)];
        } else if (cA === cB) {                            
            return sq[mod(rA + dir, 5) * 5 + cA] + sq[mod(rB + dir, 5) * 5 + cB];
        } else {                                           
            return sq[rA * 5 + cB] + sq[rB * 5 + cA];
        }
    },

    _makePairs(text) {
        const s = clean(text).replace(/J/g, 'I');
        const buf = [];
        for (let i = 0; i < s.length; ) {
            const a = s[i];
            const b = s[i + 1];
            if (!b || a === b) {
                buf.push([a, 'X']); i++;
            } else {
                buf.push([a, b]); i += 2;
            }
        }
        return buf;
    },

    encrypt(text, key) {
        if (!key) throw new Error('Key is required.');
        const sq = playfair.buildSquare(key);
        return playfair._makePairs(text)
            .map(([a, b]) => playfair._subPair(a, b, sq, +1))
            .join('').match(/.{1,5}/g).join(' ');
    },


    decrypt(text, key) {
        if (!key) throw new Error('Key is required.');
        const sq = playfair.buildSquare(key);
        const s = clean(text);
        if (s.length % 2 !== 0) throw new Error('Ciphertext length must be even.');
        let result = '';
        for (let i = 0; i < s.length; i += 2) {
            result += playfair._subPair(s[i], s[i + 1], sq, -1);
        }
        return result;
    },
};



export const hill = {

    _parseKey(a, b, c, d) {
        const K = [
            [mod(parseInt(a) || 0, 26), mod(parseInt(b) || 0, 26)],
            [mod(parseInt(c) || 0, 26), mod(parseInt(d) || 0, 26)],
        ];
        const det = mod(K[0][0] * K[1][1] - K[0][1] * K[1][0], 26);
        if (gcd(det, 26) !== 1) {
            throw new Error(
                `Matrix determinant (${det}) is not invertible mod 26.\n` +
                `Try: [[3,3],[2,5]] (det=9), [[1,2],[3,5]] (det=−1≡25)`
            );
        }
        return K;
    },

    _invertKey(K) {
        const det = mod(K[0][0] * K[1][1] - K[0][1] * K[1][0], 26);
        const di = modInv(det, 26);
        return [
            [mod( K[1][1] * di, 26), mod(-K[0][1] * di, 26)],
            [mod(-K[1][0] * di, 26), mod( K[0][0] * di, 26)],
        ];
    },

    _apply(text, M) {
        let s = clean(text);
        if (s.length % 2 !== 0) s += 'X';
        let out = '';
        for (let i = 0; i < s.length; i += 2) {
            const v0 = ord(s[i]), v1 = ord(s[i + 1]);
            out += chr(M[0][0] * v0 + M[0][1] * v1) + chr(M[1][0] * v0 + M[1][1] * v1);
        }
        return out;
    },

    encrypt(text, a, b, c, d) {
        return hill._apply(text, hill._parseKey(a, b, c, d));
    },

    decrypt(text, a, b, c, d) {
        const K = hill._parseKey(a, b, c, d);
        return hill._apply(text, hill._invertKey(K));
    },
};



export const ENIGMA_ROTORS = {
    I:   { wiring: 'EKMFLGDQVZNTOWYHXUSPAIBRCJ', notch: 'Q' }, 
    II:  { wiring: 'AJDKSIRUXBLHWTMCQGZNPYFVOE', notch: 'E' }, 
    III: { wiring: 'BDFHJLCPRTXVZNYEIWGAKMUSQO', notch: 'V' }, 
    IV:  { wiring: 'ESOVPZJAYQUIRHXLNFTGKDCMWB', notch: 'J' },
    V:   { wiring: 'VZBRGITYUPSDNHLXAWMJQOFECK', notch: 'Z' },
};


export const ENIGMA_REFLECTORS = {
    'UKW-B': 'YRUHQSLDPXNGOKMIEBFZCWVJAT',
    'UKW-C': 'FVPJIAOYEDRZXWGCTKUQSBNMHL',
};

export const enigma = {
    /**
     * Passes a signal index through a rotor in the forward direction.
     * Accounts for the rotor's current offset (position) and ring setting.
     *
     * @param {number} sig  - signal (0-25)
     * @param {string} wiring - 26-char rotor wiring string
     * @param {number} pos  - rotor window position (0-25)
     * @param {number} ring - ring setting (0-25, default 0)
     */
    _fwd(sig, wiring, pos, ring = 0) {
        const offset = mod(pos - ring, 26);
        const enter  = mod(sig + offset, 26);
        const exit   = ord(wiring[enter]);
        return mod(exit - offset, 26);
    },

    
    _bwd(sig, wiring, pos, ring = 0) {
        const offset = mod(pos - ring, 26);
        const enter  = mod(sig + offset, 26);
        const exit = wiring.indexOf(chr(enter));
        return mod(exit - offset, 26);
    },

    /**
     * Encrypts (or decrypts — Enigma is reciprocal) a message.
     *
     * @param {string} text      - plaintext / ciphertext (non-alpha stripped)
     * @param {object} settings  - {
     *   rotorL, rotorM, rotorR,     // 'I'–'V'
     *   posL, posM, posR,           // start positions 'A'–'Z'
     *   ringL, ringM, ringR,        // ring settings 'A'–'Z'
     *   reflector,                  // 'UKW-B' | 'UKW-C'
     *   plugboard                   // 'AB CD EF ...' pairs
     * }
     */
    process(text, settings) {
        const {
            rotorL = 'I', rotorM = 'II', rotorR = 'III',
            posL = 'A', posM = 'A', posR = 'A',
            ringL = 'A', ringM = 'A', ringR = 'A',
            reflector = 'UKW-B',
            plugboard = '',
        } = settings;

        if (!ENIGMA_ROTORS[rotorL] || !ENIGMA_ROTORS[rotorM] || !ENIGMA_ROTORS[rotorR])
            throw new Error('Invalid rotor selection.');
        if (!ENIGMA_REFLECTORS[reflector])
            throw new Error('Invalid reflector.');
        if (new Set([rotorL, rotorM, rotorR]).size !== 3)
            throw new Error('Each rotor must be unique.');

        const RL = ENIGMA_ROTORS[rotorL];
        const RM = ENIGMA_ROTORS[rotorM];
        const RR = ENIGMA_ROTORS[rotorR];
        const REF = ENIGMA_REFLECTORS[reflector];

        let pL = ord(posL[0] || 'A');
        let pM = ord(posM[0] || 'A');
        let pR = ord(posR[0] || 'A');
        const rL = ord(ringL[0] || 'A');
        const rM = ord(ringM[0] || 'A');
        const rR = ord(ringR[0] || 'A');

        const plug = {};
        clean(plugboard).match(/.{2}/g)?.forEach(pair => {
            plug[pair[0]] = pair[1]; plug[pair[1]] = pair[0];
        });
        const swp = (c) => plug[c] ?? c;

        let result = '';
        for (const raw of text.toUpperCase()) {
            if (!/[A-Z]/.test(raw)) continue; 

            const midAtNotch   = chr(pM) === RM.notch;
            const rightAtNotch = chr(pR) === RR.notch;

            if (midAtNotch) {
                pL = mod(pL + 1, 26); 
                pM = mod(pM + 1, 26); 
            } else if (rightAtNotch) {
                pM = mod(pM + 1, 26); 
            }
            pR = mod(pR + 1, 26);     

            let sig = ord(swp(raw));

            sig = enigma._fwd(sig, RR.wiring, pR, rR);
            sig = enigma._fwd(sig, RM.wiring, pM, rM);
            sig = enigma._fwd(sig, RL.wiring, pL, rL);
            sig = ord(REF[sig]);
            sig = enigma._bwd(sig, RL.wiring, pL, rL);
            sig = enigma._bwd(sig, RM.wiring, pM, rM);
            sig = enigma._bwd(sig, RR.wiring, pR, rR);

            result += swp(chr(sig));
        }
        return result;
    },
};
