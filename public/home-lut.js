import { strToArray } from './home-utils.js'

export class GFpm {
    constructor(q, m, polyStr) {
        this.q = q;          // field size (p^m or p)
        this.m = m;          // extension degree
        this.p = Math.round(Math.pow(q, 1 / m));
        this.prim = strToArray(polyStr);
        if (m === 1) {
            this.prim = [1];   // trivial polynomial
        }
    }

    // add in GF(p^m): coeff-wise mod p
    add(a, b) {
        const ca = intToCoeffs(a, this.p, this.m);
        const cb = intToCoeffs(b, this.p, this.m);
        const cc = new Array(this.m).fill(0);
        for (let i = 0; i < this.m; i++) {
            cc[i] = (ca[i] + cb[i]) % this.p;
        }
        return coeffsToInt(cc, this.p);
    }

    sub(a, b) {
        const ca = intToCoeffs(a, this.p, this.m);
        const cb = intToCoeffs(b, this.p, this.m);
        const cc = new Array(this.m).fill(0);
        for (let i = 0; i < this.m; i++) {
            cc[i] = (ca[i] - cb[i] + this.p) % this.p;
        }
        return coeffsToInt(cc, this.p);
    }

    // mul in GF(p^m): polynomial multiply + mod primitivePoly
    mul(a, b) {
        if (this.m === 1) {
            return (a * b) % this.p;   // base field GF(p)
        }
        const ca = intToCoeffs(a, this.p, this.m);
        const cb = intToCoeffs(b, this.p, this.m);
        const prod = polyMul(ca, cb, this.p);
        const red = polyMod(prod, this.prim, this.p);
        const coeffs = red.slice();
        while (coeffs.length < this.m) coeffs.push(0);
        return coeffsToInt(coeffs, this.p);
    }
    inv(x) {
        if (x === 0) return 0;

        const poly = intToCoeffs(x, this.p, this.m);
        const [g, invPoly] = polyExtendedGCD(poly, this.prim, this.p);

        // ensure gcd == 1
        g = trimPoly(g);
        if (!(g.length === 1 && g[0] === 1)) {
            return 0; // or throw
        }
        
        // g should be 1 for valid inverse
        const coeffs = invPoly.slice();
        while (coeffs.length < this.m) coeffs.push(0);
        return coeffsToInt(coeffs, this.p);
    }
    div(a, b) {
        if (b === 0) return 0;  // or throw error
        const invB = this.inv(b);
        return this.mul(a, invB);
    }
    
    // generate ADD/MUL LUT
    generateLUT() {
        const addLUT = new Array(this.q * this.q);
        const subLUT = new Array(this.q * this.q);
        const mulLUT = new Array(this.q * this.q);
        const divLUT = new Array(this.q * this.q);

        for (let a = 0; a < this.q; a++) {
            for (let b = 0; b < this.q; b++) {
                const idx = a * this.q + b;
                addLUT[idx] = this.add(a, b);
                subLUT[idx] = this.sub(a, b);
                mulLUT[idx] = this.mul(a, b);
                // divLUT[idx] = this.div(a, b);
            }
        }
        const invMul = Array.from({ length: this.q }, () => new Array(this.q).fill(0));

        for (let b = 0; b < this.q; b++) {
            for (let c = 0; c < this.q; c++) {
                const a = mulLUT[c * this.q + b];
                invMul[b][a] = c;
            }
        }
        for (let a = 0; a < this.q; a++) {
            for (let b = 0; b < this.q; b++) {
                const idx = a * this.q + b;
                if (b === 0) {
                    divLUT[idx] = 0;   // undefined → safe default
                } else {
                    divLUT[idx] = invMul[b][a];
                }
            }
        }

        return { addLUT, subLUT, mulLUT, divLUT };
    }

    // generate .vh text in your template
    generateVH() {
        const { addLUT, subLUT, mulLUT, divLUT } = this.generateLUT();
        const q = this.q;
        const width = Math.ceil(Math.log2(q));

        let vh = "";

        for (let i = 0; i < q*q; i++) {
            vh += `add_lut[${i}] = ${width}'d${addLUT[i]};\n`;
        }
        vh += "\n";

        for (let i = 0; i < q*q; i++) {
            vh += `sub_lut[${i}] = ${width}'d${subLUT[i]};\n`;
        }
        vh += "\n";

        for (let i = 0; i < q*q; i++) {
            vh += `mul_lut[${i}] = ${width}'d${mulLUT[i]};\n`;
        }
        vh += "\n";

        for (let i = 0; i < q*q; i++) {
            vh += `div_lut[${i}] = ${width}'d${divLUT[i]};\n`;
        }

        return vh;
    }
}

function polyAdd(a, b, p) {
    const n = Math.max(a.length, b.length);
    const res = new Array(n).fill(0);
    for (let i = 0; i < n; i++) {
        const ai = i < a.length ? a[i] : 0;
        const bi = i < b.length ? b[i] : 0;
        res[i] = (ai + bi) % p;
    }
    return res;
}

function polyMul(a, b, p) {
    const res = new Array(a.length + b.length - 1).fill(0);
    for (let i = 0; i < a.length; i++) {
        for (let j = 0; j < b.length; j++) {
            res[i + j] = (res[i + j] + a[i] * b[j]) % p;
        }
    }
    return res;
}

// primitivePoly: array of coeffs, lowest degree first
function polyMod(poly, primitivePoly, p) {
    let res = poly.slice(); // copy the "prod-poly"
    const degP = primitivePoly.length - 1;

    while (res.length > degP) {
        const degR = res.length - 1;
        const lead = res[degR]; // leading coeff
        if (lead !== 0) {
            const shift = degR - degP;
            /* Find remainder when dividing prod-poly for prim-poly */
            for (let i = 0; i <= degP; i++) {
                res[shift + i] =
                    (res[shift + i] - lead * primitivePoly[i]) % p;
                if (res[shift + i] < 0) res[shift + i] += p;
            }
        }
        /* Remove trailing zeros */
        while (res.length > 0 && res[res.length - 1] === 0) {
            res.pop();
        }
    }
    return res;
}
function polyExtendedGCD(a, b, p) {
    // Normalize inputs (remove leading zeros)
    a = trimPoly(a);
    b = trimPoly(b);

    // r0 = a, r1 = b
    let r0 = a.slice();
    let r1 = b.slice();

    // s0 = 1, s1 = 0
    let s0 = [1];
    let s1 = [0];

    // t0 = 0, t1 = 1
    let t0 = [0];
    let t1 = [1];

    while (r1.length > 0 && !(r1.length === 1 && r1[0] === 0)) {
        const { q, r } = polyDiv(r0, r1, p);   // q = r0/r1, r = remainder

        // Update r
        const r2 = polySub(r0, polyMul(q, r1, p), p);

        // Update s
        const s2 = polySub(s0, polyMul(q, s1, p), p);

        // Update t
        const t2 = polySub(t0, polyMul(q, t1, p), p);

        // Shift
        r0 = r1; r1 = trimPoly(r2);
        s0 = s1; s1 = trimPoly(s2);
        t0 = t1; t1 = trimPoly(t2);
    }

    // r0 is gcd, s0 is inverse of a modulo b
    return [trimPoly(r0), trimPoly(s0)];
}

function trimPoly(a) {
    let i = a.length - 1;
    while (i > 0 && a[i] === 0) i--;
    return a.slice(0, i + 1);
}

function polySub(a, b, p) {
    const n = Math.max(a.length, b.length);
    const res = new Array(n).fill(0);
    for (let i = 0; i < n; i++) {
        const ai = i < a.length ? a[i] : 0;
        const bi = i < b.length ? b[i] : 0;
        res[i] = (ai - bi + p) % p;
    }
    return res;
}

function polyDiv(a, b, p) {
    let A = trimPoly(a.slice());
    const B = trimPoly(b.slice());
    const degB = B.length - 1;

    let Q = [0];
    let R = A.slice();

    while (R.length - 1 >= degB) {
        const leadR = R[R.length - 1];
        const leadB = B[B.length - 1];

        // Multiply by inverse of leadB mod p
        const invLeadB = modInverse(leadB, p);
        const coef = (leadR * invLeadB) % p;

        const shift = R.length - B.length;
        const term = new Array(shift).fill(0).concat([coef]);

        Q = polyAdd(Q, term, p);
        R = polySub(R, polyMul(term, B, p), p);
        R = trimPoly(R);
    }

    return { q: trimPoly(Q), r: trimPoly(R) };
}

function modInverse(a, p) {
    a = ((a % p) + p) % p;
    if (a === 0) return 0; // no inverse

    for (let i = 1; i < p; i++) {
        if ((a * i) % p === 1) return i;
    }
    return 0;
}

function intToCoeffs(x, p, m) {
    const coeffs = new Array(m).fill(0);
    for (let i = 0; i < m; i++) {
        coeffs[i] = x % p;
        x = Math.floor(x / p);
    }
    return coeffs; // [c0, c1, ..., c_{m-1}]
}

function coeffsToInt(coeffs, p) {
    let x = 0;
    let pow = 1;
    for (let i = 0; i < coeffs.length; i++) {
        x += coeffs[i] * pow;
        pow *= p;
    }
    return x;
}