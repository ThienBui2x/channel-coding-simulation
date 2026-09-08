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

    // generate ADD/MUL LUT
    generateLUT() {
        const addLUT = new Array(this.q * this.q);
        const mulLUT = new Array(this.q * this.q);
        for (let a = 0; a < this.q; a++) {
            for (let b = 0; b < this.q; b++) {
                const idx = a * this.q + b;
                addLUT[idx] = this.add(a, b);
                mulLUT[idx] = this.mul(a, b);
            }
        }
        return { addLUT, mulLUT };
    }

    // generate .vh text in your template
    generateVH() {
        const { addLUT, mulLUT } = this.generateLUT();
        const q = this.q;
        const width = Math.ceil(Math.log2(q));

        let vh = "";
        // vh += `// GF(${q}) over prime ${this.p}, m=${this.m}\n`;
        // vh += `parameter Q = ${q};\n`;
        // vh += `parameter WIDTH = ${width};\n\n`;
        // vh += "logic [WIDTH-1:0] add_lut [0:Q*Q-1];\n";
        // vh += "logic [WIDTH-1:0] mul_lut [0:Q*Q-1];\n\n";
        // vh += "initial begin\n";

        for (let i = 0; i < q*q; i++) {
            vh += `add_lut[${i}] = ${width}'d${addLUT[i]};\n`;
        }
        vh += "\n";
        for (let i = 0; i < q*q; i++) {
            vh += `mul_lut[${i}] = ${width}'d${mulLUT[i]};\n`;
        }

        // vh += "end\n\n";
        // vh += "function automatic [WIDTH-1:0] add(input [WIDTH-1:0] a, input [WIDTH-1:0] b);\n";
        // vh += "    add = add_lut[a*Q + b];\n";
        // vh += "endfunction\n\n";
        // vh += "function automatic [WIDTH-1:0] mul(input [WIDTH-1:0] a, input [WIDTH-1:0] b);\n";
        // vh += "    mul = mul_lut[a*Q + b];\n";
        // vh += "endfunction\n";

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
    let res = poly.slice();
    const degP = primitivePoly.length - 1;

    while (res.length > degP) {
        const degR = res.length - 1;
        const lead = res[degR]; // leading coeff
        if (lead !== 0) {
            const shift = degR - degP;
            for (let i = 0; i <= degP; i++) {
                res[shift + i] =
                    (res[shift + i] - lead * primitivePoly[i]) % p;
                if (res[shift + i] < 0) res[shift + i] += p;
            }
        }
        while (res.length > 0 && res[res.length - 1] === 0) {
            res.pop();
        }
    }

    return res;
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