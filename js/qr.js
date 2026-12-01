/**
 * Pure-JS QR Code SVG Generator (Model 2, Byte mode, EC Level L, Versions 1-6)
 * Generates real, scannable QR codes offline with zero external dependencies.
 */
(function (global) {
  'use strict';

  // GF(256) log/antilog tables for Reed-Solomon (primitive polynomial 0x11d)
  const EXP = new Uint8Array(512);
  const LOG = new Uint8Array(256);
  (function initGF() {
    let x = 1;
    for (let i = 0; i < 255; i++) {
      EXP[i] = x;
      LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
  })();

  function gfMul(a, b) {
    return a === 0 || b === 0 ? 0 : EXP[LOG[a] + LOG[b]];
  }

  function rsGeneratorPoly(ecCount) {
    let poly = [1];
    for (let i = 0; i < ecCount; i++) {
      const next = new Array(poly.length + 1).fill(0);
      const factor = EXP[i];
      for (let j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], factor);
      }
      poly = next;
    }
    return poly;
  }

  function rsEncode(data, ecCount) {
    const gen = rsGeneratorPoly(ecCount);
    const res = new Uint8Array(data.length + ecCount);
    res.set(data);
    for (let i = 0; i < data.length; i++) {
      const coef = res[i];
      if (coef !== 0) {
        for (let j = 0; j < gen.length; j++) {
          res[i + j] ^= gfMul(gen[j], coef);
        }
      }
    }
    return res.slice(data.length);
  }

  // Version specs for EC Level L: [totalCodewords, ecPerBlock, numBlocks, alignPositions]
  const VERSIONS_L = [
    null,
    { total: 26, ec: 7, blocks: 1, align: [] },          // v1: 21x21 (19 data bytes -> ~17 chars)
    { total: 44, ec: 10, blocks: 1, align: [6, 18] },    // v2: 25x25 (34 data bytes -> ~32 chars)
    { total: 70, ec: 15, blocks: 1, align: [6, 22] },    // v3: 29x29 (55 data bytes -> ~53 chars)
    { total: 100, ec: 20, blocks: 1, align: [6, 26] },   // v4: 33x33 (80 data bytes -> ~78 chars)
    { total: 134, ec: 26, blocks: 1, align: [6, 30] },   // v5: 37x37 (108 data bytes -> ~106 chars)
    { total: 172, ec: 18, blocks: 2, align: [6, 34] },   // v6: 41x41 (136 data bytes -> ~134 chars)
  ];

  function encodeBits(text) {
    const bytes = new TextEncoder().encode(text);
    let version = 1;
    while (version <= 6) {
      const spec = VERSIONS_L[version];
      const dataCap = spec.total - spec.ec * spec.blocks;
      if (bytes.length + 2 <= dataCap) break;
      version++;
    }
    if (version > 6) {
      // Truncate safely if URL is extraordinarily long
      version = 6;
    }

    const spec = VERSIONS_L[version];
    const dataCap = spec.total - spec.ec * spec.blocks;
    const maxBytes = Math.min(bytes.length, dataCap - 2);

    const bits = [];
    const pushBits = (val, len) => {
      for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
    };

    // Mode: Byte (0100)
    pushBits(0b0100, 4);
    // Character count (8 bits for versions 1-9)
    pushBits(maxBytes, 8);
    for (let i = 0; i < maxBytes; i++) pushBits(bytes[i], 8);
    // Terminator
    const capBits = dataCap * 8;
    for (let i = 0; i < 4 && bits.length < capBits; i++) bits.push(0);
    while (bits.length % 8 !== 0) bits.push(0);
    const padBytes = [0xec, 0x11];
    let padIdx = 0;
    while (bits.length < capBits) {
      pushBits(padBytes[padIdx % 2], 8);
      padIdx++;
    }

    const dataBytes = new Uint8Array(dataCap);
    for (let i = 0; i < dataCap; i++) {
      let b = 0;
      for (let j = 0; j < 8; j++) b = (b << 1) | bits[i * 8 + j];
      dataBytes[i] = b;
    }

    // Split into blocks & compute ECC
    const blockSize = Math.floor(dataCap / spec.blocks);
    const extra = dataCap % spec.blocks;
    const dataBlocks = [];
    const ecBlocks = [];
    let offset = 0;
    for (let b = 0; b < spec.blocks; b++) {
      const len = blockSize + (b >= spec.blocks - extra ? 1 : 0);
      const slice = dataBytes.slice(offset, offset + len);
      offset += len;
      dataBlocks.push(slice);
      ecBlocks.push(rsEncode(slice, spec.ec));
    }

    const codewords = [];
    const maxBlockLen = Math.max(...dataBlocks.map((b) => b.length));
    for (let i = 0; i < maxBlockLen; i++) {
      for (const blk of dataBlocks) if (i < blk.length) codewords.push(blk[i]);
    }
    for (let i = 0; i < spec.ec; i++) {
      for (const blk of ecBlocks) codewords.push(blk[i]);
    }

    return { version, codewords };
  }

  function buildMatrix(text) {
    const { version, codewords } = encodeBits(text);
    const size = version * 4 + 17;
    const grid = Array.from({ length: size }, () => new Int8Array(size).fill(-1));
    const isReserved = Array.from({ length: size }, () => new Uint8Array(size));

    function setMod(r, c, val, reserved = true) {
      if (r < 0 || r >= size || c < 0 || c >= size) return;
      grid[r][c] = val ? 1 : 0;
      if (reserved) isReserved[r][c] = 1;
    }

    function drawFinder(top, left) {
      for (let r = -1; r <= 7; r++) {
        for (let c = -1; c <= 7; c++) {
          const rr = top + r;
          const cc = left + c;
          if (rr < 0 || rr >= size || cc < 0 || cc >= size) continue;
          const inOuter = r >= 0 && r <= 6 && c >= 0 && c <= 6;
          const onBorder = r === 0 || r === 6 || c === 0 || c === 6;
          const inInner = r >= 2 && r <= 4 && c >= 2 && c <= 4;
          setMod(rr, cc, inOuter && (onBorder || inInner) ? 1 : 0, true);
        }
      }
    }

    drawFinder(0, 0);
    drawFinder(0, size - 7);
    drawFinder(size - 7, 0);

    // Timing patterns
    for (let i = 8; i < size - 8; i++) {
      const bit = i % 2 === 0 ? 1 : 0;
      setMod(6, i, bit, true);
      setMod(i, 6, bit, true);
    }

    // Alignment patterns
    const align = VERSIONS_L[version].align;
    for (const r of align) {
      for (const c of align) {
        if (isReserved[r][c]) continue;
        for (let dr = -2; dr <= 2; dr++) {
          for (let dc = -2; dc <= 2; dc++) {
            const onEdge = Math.abs(dr) === 2 || Math.abs(dc) === 2;
            const center = dr === 0 && dc === 0;
            setMod(r + dr, c + dc, onEdge || center ? 1 : 0, true);
          }
        }
      }
    }

    // Reserve format info areas + dark module
    setMod(4 * version + 9, 8, 1, true);
    for (let i = 0; i < 9; i++) {
      if (!isReserved[8][i]) isReserved[8][i] = 1;
      if (!isReserved[i][8]) isReserved[i][8] = 1;
    }
    for (let i = 0; i < 8; i++) {
      if (!isReserved[8][size - 1 - i]) isReserved[8][size - 1 - i] = 1;
      if (!isReserved[size - 1 - i][8]) isReserved[size - 1 - i][8] = 1;
    }

    // Place data bits (zig-zag upward/downward)
    const allBits = [];
    for (const cw of codewords) {
      for (let b = 7; b >= 0; b--) allBits.push((cw >> b) & 1);
    }

    let bitIdx = 0;
    let upward = true;
    for (let col = size - 1; col > 0; col -= 2) {
      if (col === 6) col--; // skip timing column
      for (let i = 0; i < size; i++) {
        const row = upward ? size - 1 - i : i;
        for (let dc = 0; dc < 2; dc++) {
          const c = col - dc;
          if (!isReserved[row][c]) {
            const bit = bitIdx < allBits.length ? allBits[bitIdx++] : 0;
            // Apply mask 0: (row + c) % 2 === 0
            const masked = (row + c) % 2 === 0 ? bit ^ 1 : bit;
            grid[row][c] = masked;
          }
        }
      }
      upward = !upward;
    }

    // Format info for EC Level L (01) and Mask 0 (000) -> 15-bit BCH + XOR 0x5412 = 0x77C4
    const formatBits = 0x77c4;
    for (let i = 0; i < 15; i++) {
      const bit = (formatBits >> i) & 1;
      // Horizontal
      if (i < 8) grid[8][size - 1 - i] = bit;
      else if (i === 8) grid[8][7] = bit;
      else grid[8][14 - i] = bit;
      // Vertical
      if (i < 6) grid[i][8] = bit;
      else if (i < 8) grid[i + 1][8] = bit;
      else grid[size - 15 + i][8] = bit;
    }

    return grid;
  }

  function renderQRCodeSVG(text, opts = {}) {
    const sizePx = opts.size || 140;
    const dark = opts.dark || '#2C1E16';
    const light = opts.light || '#FFFFFF';
    const grid = buildMatrix(text);
    const n = grid.length;
    const quiet = 2;
    const total = n + quiet * 2;

    let paths = '';
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (grid[r][c] === 1) {
          paths += `M${c + quiet},${r + quiet}h1v1h-1z`;
        }
      }
    }

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" width="${sizePx}" height="${sizePx}" role="img" aria-label="QR Code for ${escapeAttr(text)}" shape-rendering="crispEdges">
      <rect width="${total}" height="${total}" fill="${light}" rx="1.5"/>
      <path d="${paths}" fill="${dark}"/>
    </svg>`;
  }

  function escapeAttr(str) {
    return String(str).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  }

  global.CafeQR = { renderQRCodeSVG };
})(window);
