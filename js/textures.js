// ============================================================
//  Texturas procedurais (canvas) — areia, pedra, hieróglifos,
//  papiro, páginas de certificado. Nada é baixado da internet.
// ============================================================
import * as THREE from 'three';

const rand = (a, b) => a + Math.random() * (b - a);
let seed = 7;
export const srand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}

function grain(ctx, w, h, amount, alpha = 0.08) {
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (Math.random() - 0.5) * amount;
    d[i] += n; d[i + 1] += n; d[i + 2] += n;
  }
  ctx.putImageData(img, 0, 0);
  // manchas suaves
  for (let i = 0; i < 40; i++) {
    const x = Math.random() * w, y = Math.random() * h, r = rand(w * 0.05, w * 0.25);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const dark = Math.random() > 0.5;
    g.addColorStop(0, dark ? `rgba(60,35,10,${alpha})` : `rgba(255,240,200,${alpha})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }
}

export function toTexture(c, repeat = [1, 1], srgb = true) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ---------- Areia do deserto ----------
export function sandCanvas() {
  const [c, ctx] = canvas(512, 512);
  ctx.fillStyle = '#d6a461';
  ctx.fillRect(0, 0, 512, 512);
  // ondulações do vento
  for (let y = 0; y < 512; y += 6) {
    ctx.strokeStyle = `rgba(120,70,25,${rand(0.04, 0.1)})`;
    ctx.lineWidth = rand(1, 2.5);
    ctx.beginPath();
    for (let x = 0; x <= 512; x += 16) {
      const yy = y + Math.sin(x * 0.03 + y * 0.1) * 3;
      x === 0 ? ctx.moveTo(x, yy) : ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
  grain(ctx, 512, 512, 40, 0.06);
  return c;
}

// ---------- Blocos da pirâmide (fiadas em degraus) ----------
export function pyramidCanvas() {
  const W = 512, H = 512, rows = 8;
  const [c, ctx] = canvas(W, H);
  ctx.fillStyle = '#b98b55';
  ctx.fillRect(0, 0, W, H);
  const rh = H / rows;
  for (let r = 0; r < rows; r++) {
    let x = -rand(0, 40);
    while (x < W) {
      const bw = rand(38, 90);
      const l = rand(-18, 14);
      ctx.fillStyle = `rgb(${190 + l},${146 + l},${96 + l})`;
      ctx.fillRect(x + 1.5, r * rh + 1.5, bw - 3, rh - 3);
      // luz no topo (degrau) e sombra embaixo
      ctx.fillStyle = 'rgba(255,235,190,0.28)';
      ctx.fillRect(x + 1.5, r * rh + 1.5, bw - 3, rh * 0.14);
      ctx.fillStyle = 'rgba(40,22,8,0.35)';
      ctx.fillRect(x + 1.5, r * rh + rh * 0.78, bw - 3, rh * 0.22);
      // erosão
      for (let k = 0; k < 6; k++) {
        ctx.fillStyle = `rgba(80,50,20,${rand(0.05, 0.18)})`;
        ctx.beginPath();
        ctx.arc(x + rand(0, bw), r * rh + rand(0, rh), rand(1, 5), 0, 7);
        ctx.fill();
      }
      x += bw;
    }
  }
  grain(ctx, W, H, 30, 0.05);
  return c;
}

// ---------- Hieróglifos ----------
const GLYPHS = [
  // ankh
  (g, s) => { g.beginPath(); g.ellipse(0, -s * 0.28, s * 0.16, s * 0.2, 0, 0, 7); g.stroke(); g.fillRect(-s * 0.3, -s * 0.08, s * 0.6, s * 0.1); g.fillRect(-s * 0.05, -s * 0.08, s * 0.1, s * 0.55); },
  // olho de Hórus
  (g, s) => { g.beginPath(); g.moveTo(-s * 0.4, 0); g.quadraticCurveTo(0, -s * 0.3, s * 0.4, 0); g.quadraticCurveTo(0, s * 0.2, -s * 0.4, 0); g.stroke(); g.beginPath(); g.arc(0, -s * 0.03, s * 0.09, 0, 7); g.fill(); g.beginPath(); g.moveTo(-s * 0.4, -s * 0.22); g.lineTo(s * 0.4, -s * 0.26); g.stroke(); g.beginPath(); g.moveTo(-s * 0.05, s * 0.1); g.lineTo(-s * 0.1, s * 0.4); g.moveTo(s * 0.05, s * 0.1); g.quadraticCurveTo(s * 0.3, s * 0.45, s * 0.1, s * 0.35); g.stroke(); },
  // pássaro
  (g, s) => { g.beginPath(); g.ellipse(0, 0, s * 0.28, s * 0.16, -0.3, 0, 7); g.fill(); g.beginPath(); g.arc(s * 0.24, -s * 0.22, s * 0.09, 0, 7); g.fill(); g.beginPath(); g.moveTo(s * 0.32, -s * 0.22); g.lineTo(s * 0.45, -s * 0.18); g.moveTo(-s * 0.25, s * 0.05); g.lineTo(-s * 0.45, s * 0.12); g.moveTo(0, s * 0.15); g.lineTo(-s * 0.03, s * 0.42); g.moveTo(s * 0.08, s * 0.15); g.lineTo(s * 0.1, s * 0.42); g.stroke(); },
  // água
  (g, s) => { for (let k = 0; k < 2; k++) { g.beginPath(); for (let i = 0; i <= 8; i++) { const x = -s * 0.4 + i * s * 0.1, y = k * s * 0.22 - s * 0.1 + (i % 2 ? -s * 0.06 : s * 0.06); i ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); } },
  // sol
  (g, s) => { g.beginPath(); g.arc(0, 0, s * 0.3, 0, 7); g.stroke(); g.beginPath(); g.arc(0, 0, s * 0.07, 0, 7); g.fill(); },
  // junco
  (g, s) => { g.beginPath(); g.moveTo(0, s * 0.45); g.quadraticCurveTo(-s * 0.2, 0, 0, -s * 0.45); g.quadraticCurveTo(s * 0.2, 0, 0, s * 0.45); g.fill(); g.beginPath(); g.moveTo(-s * 0.15, s * 0.45); g.lineTo(s * 0.15, s * 0.45); g.stroke(); },
  // escaravelho
  (g, s) => { g.beginPath(); g.ellipse(0, s * 0.05, s * 0.2, s * 0.3, 0, 0, 7); g.stroke(); g.beginPath(); g.moveTo(0, -s * 0.25); g.lineTo(0, s * 0.35); g.stroke(); g.beginPath(); g.arc(0, -s * 0.33, s * 0.08, 0, 7); g.fill(); for (const d of [-1, 1]) { g.beginPath(); g.moveTo(d * s * 0.18, 0); g.lineTo(d * s * 0.38, -s * 0.12); g.moveTo(d * s * 0.18, s * 0.18); g.lineTo(d * s * 0.38, s * 0.3); g.stroke(); } },
  // serpente
  (g, s) => { g.beginPath(); g.moveTo(-s * 0.4, s * 0.3); g.bezierCurveTo(-s * 0.1, s * 0.3, -s * 0.3, -s * 0.1, 0, -s * 0.1); g.bezierCurveTo(s * 0.25, -s * 0.1, s * 0.15, -s * 0.4, s * 0.35, -s * 0.35); g.stroke(); },
  // pão / semicírculo
  (g, s) => { g.beginPath(); g.arc(0, s * 0.15, s * 0.32, Math.PI, 0); g.closePath(); g.fill(); },
  // pena de Maat
  (g, s) => { g.beginPath(); g.moveTo(0, s * 0.45); g.quadraticCurveTo(s * 0.25, -s * 0.1, -s * 0.05, -s * 0.45); g.quadraticCurveTo(-s * 0.05, 0, 0, s * 0.45); g.fill(); },
  // mão
  (g, s) => { g.fillRect(-s * 0.4, -s * 0.06, s * 0.6, s * 0.12); g.beginPath(); g.ellipse(s * 0.28, 0, s * 0.12, s * 0.09, 0, 0, 7); g.fill(); },
  // pilar djed
  (g, s) => { g.fillRect(-s * 0.06, -s * 0.4, s * 0.12, s * 0.85); for (let i = 0; i < 4; i++) g.fillRect(-s * 0.22, -s * 0.38 + i * s * 0.08, s * 0.44, s * 0.04); },
];

export function drawGlyph(ctx, i, x, y, s) {
  ctx.save();
  ctx.translate(x, y);
  ctx.lineWidth = Math.max(1.5, s * 0.07);
  ctx.lineCap = 'round';
  GLYPHS[i % GLYPHS.length](ctx, s);
  ctx.restore();
}

// glifo "entalhado": sombra + luz + fundo
export function carvedGlyph(ctx, i, x, y, s, base) {
  const o = Math.max(1, s * 0.04);
  ctx.fillStyle = ctx.strokeStyle = 'rgba(255,236,200,0.35)';
  drawGlyph(ctx, i, x + o, y + o, s);
  ctx.fillStyle = ctx.strokeStyle = 'rgba(25,14,6,0.75)';
  drawGlyph(ctx, i, x - o * 0.5, y - o * 0.5, s);
  ctx.fillStyle = ctx.strokeStyle = base;
  drawGlyph(ctx, i, x, y, s);
}

// ---------- Lápide de granito claro com fileiras de hieróglifos talhados (painel dos projetos) ----------
export function inscriptionCanvas(w = 1536, h = 1344, { rows = 15 } = {}) {
  const [c, ctx] = canvas(w, h);
  // granito rosado/bege
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, '#e3c7a8'); g.addColorStop(0.5, '#d9b998'); g.addColorStop(1, '#cfae8d');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  // grãos do granito (pontinhos escuros, claros e rosados)
  for (let i = 0; i < 26000; i++) {
    const t = Math.random();
    ctx.fillStyle = t < 0.45 ? `rgba(90,60,40,${rand(0.08, 0.28)})` : t < 0.8 ? `rgba(255,240,225,${rand(0.1, 0.35)})` : `rgba(170,95,80,${rand(0.1, 0.3)})`;
    const r = rand(0.6, 2.2);
    ctx.fillRect(Math.random() * w, Math.random() * h, r, r);
  }
  grain(ctx, w, h, 14, 0.06);
  // manchas suaves de desgaste
  for (let i = 0; i < 14; i++) {
    const x = Math.random() * w, y = Math.random() * h, rr = rand(80, 260);
    const m = ctx.createRadialGradient(x, y, 0, x, y, rr);
    m.addColorStop(0, `rgba(120,85,60,${rand(0.04, 0.1)})`); m.addColorStop(1, 'rgba(120,85,60,0)');
    ctx.fillStyle = m; ctx.fillRect(x - rr, y - rr, rr * 2, rr * 2);
  }
  // fileiras pautadas: sulco escuro + borda iluminada
  const mx = w * 0.035, my = h * 0.04, rowH = (h - my * 2) / rows;
  const groove = (y) => {
    ctx.fillStyle = 'rgba(70,45,28,.3)'; ctx.fillRect(mx, y - 2, w - mx * 2, 2);
    ctx.fillStyle = 'rgba(255,240,222,.5)'; ctx.fillRect(mx, y, w - mx * 2, 2);
  };
  for (let r = 0; r <= rows; r++) groove(my + r * rowH);
  // hieróglifos talhados: sombra dentro do corte em cima/esquerda, luz embaixo/direita
  for (let r = 0; r < rows; r++) {
    const cy = my + r * rowH + rowH / 2, sz = rowH * 0.66;
    for (let x = mx + sz * 0.5; x < w - mx - sz * 0.4; x += sz * rand(0.5, 0.85)) {
      const i = Math.floor(Math.random() * GLYPHS.length), o = Math.max(1.2, sz * 0.04);
      ctx.fillStyle = ctx.strokeStyle = 'rgba(255,244,230,.5)';
      drawGlyph(ctx, i, x + o, cy + o, sz);
      ctx.fillStyle = ctx.strokeStyle = 'rgba(70,45,28,.32)';
      drawGlyph(ctx, i, x - o * 0.6, cy - o * 0.6, sz);
      ctx.fillStyle = ctx.strokeStyle = 'rgba(165,128,100,.55)';
      drawGlyph(ctx, i, x, cy, sz);
    }
  }
  return c;
}

// ---------- Parede de pedra com hieróglifos talhados ----------
export function stoneCanvas({ glyphs = true, size = 1024, tone = [150, 118, 82], blocks = 4 } = {}) {
  const [c, ctx] = canvas(size, size);
  const [r0, g0, b0] = tone;
  ctx.fillStyle = `rgb(${r0},${g0},${b0})`;
  ctx.fillRect(0, 0, size, size);
  const bh = size / blocks;
  for (let r = 0; r < blocks; r++) {
    let x = r % 2 ? -size / 6 : 0;
    while (x < size) {
      const bw = size / rand(1.6, 2.6);
      const l = rand(-14, 12);
      ctx.fillStyle = `rgb(${r0 + l},${g0 + l},${b0 + l})`;
      ctx.fillRect(x + 3, r * bh + 3, bw - 6, bh - 6);
      x += bw;
    }
  }
  grain(ctx, size, size, 26, 0.07);
  if (glyphs) {
    const cols = 8, cw = size / cols, gs = cw * 0.62;
    for (let col = 0; col < cols; col++) {
      // separadores de coluna
      ctx.fillStyle = 'rgba(30,16,6,0.45)';
      ctx.fillRect(col * cw, 0, 3, size);
      ctx.fillStyle = 'rgba(255,230,190,0.2)';
      ctx.fillRect(col * cw + 3, 0, 2, size);
      for (let y = cw * 0.6; y < size; y += gs * 1.25) {
        carvedGlyph(ctx, Math.floor(srand() * 99), col * cw + cw / 2, y, gs, `rgb(${r0 - 38},${g0 - 34},${b0 - 28})`);
      }
    }
  }
  return c;
}

// ---------- Papiro ----------
export function papyrusCanvas(w = 1024, h = 700, frieze = true) {
  const [c, ctx] = canvas(w, h);
  const g = ctx.createRadialGradient(w / 2, h / 2, h * 0.1, w / 2, h / 2, w * 0.7);
  g.addColorStop(0, '#ecd29a');
  g.addColorStop(0.7, '#d9b371');
  g.addColorStop(1, '#a87638');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  // fibras
  for (let i = 0; i < 260; i++) {
    ctx.strokeStyle = `rgba(110,70,25,${rand(0.03, 0.1)})`;
    ctx.lineWidth = rand(0.5, 2);
    const y = Math.random() * h;
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y + rand(-4, 4)); ctx.stroke();
  }
  for (let i = 0; i < 120; i++) {
    ctx.strokeStyle = `rgba(110,70,25,${rand(0.02, 0.06)})`;
    const x = Math.random() * w;
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + rand(-4, 4), h); ctx.stroke();
  }
  grain(ctx, w, h, 22, 0.09);
  if (frieze) {
    const band = h * 0.075;
    for (const y0 of [h * 0.035, h - h * 0.035 - band]) {
      ctx.fillStyle = '#8c2b17';
      ctx.fillRect(w * 0.03, y0, w * 0.94, 3);
      ctx.fillRect(w * 0.03, y0 + band - 3, w * 0.94, 3);
      for (let x = w * 0.05, i = 0; x < w * 0.96; x += band * 0.9, i++) {
        ctx.fillStyle = ctx.strokeStyle = i % 3 === 0 ? '#1f4a6e' : '#8c2b17';
        drawGlyph(ctx, [0, 2, 9, 4][i % 4], x, y0 + band / 2, band * 0.75);
      }
    }
  }
  // bordas queimadas
  const e = ctx.createLinearGradient(0, 0, w, 0);
  e.addColorStop(0, 'rgba(70,35,10,0.55)'); e.addColorStop(0.04, 'rgba(70,35,10,0)');
  e.addColorStop(0.96, 'rgba(70,35,10,0)'); e.addColorStop(1, 'rgba(70,35,10,0.55)');
  ctx.fillStyle = e; ctx.fillRect(0, 0, w, h);
  return c;
}

// ---------- Papiro com fileiras de hieróglifos (pergaminhos 3D) ----------
// papel quente como o da referência; os hieróglifos ficam bem claros para o texto por cima continuar legível
export function hieroPapyrusCanvas(w = 1024, h = 1024, { rows = 11, ink = 0.15 } = {}) {
  const [c, ctx] = canvas(w, h);
  const g = ctx.createRadialGradient(w / 2, h / 2, h * 0.15, w / 2, h / 2, Math.max(w, h) * 0.75);
  g.addColorStop(0, '#f6dca8');
  g.addColorStop(0.6, '#eec58a');
  g.addColorStop(1, '#d49a58');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  // fibras do papiro (tramas horizontal e vertical)
  for (let i = 0; i < 320; i++) {
    ctx.strokeStyle = `rgba(150,90,35,${rand(0.03, 0.09)})`;
    ctx.lineWidth = rand(0.5, 2.2);
    const y = Math.random() * h;
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y + rand(-5, 5)); ctx.stroke();
  }
  for (let i = 0; i < 140; i++) {
    ctx.strokeStyle = `rgba(150,90,35,${rand(0.02, 0.05)})`;
    const x = Math.random() * w;
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + rand(-5, 5), h); ctx.stroke();
  }
  grain(ctx, w, h, 18, 0.07);
  // fileiras pautadas de hieróglifos
  const mx = w * 0.06, my = h * 0.06, rowH = (h - my * 2) / rows;
  ctx.globalAlpha = ink;
  for (let r = 0; r <= rows; r++) {
    ctx.fillStyle = '#7a3e12';
    ctx.fillRect(mx, my + r * rowH - 1, w - mx * 2, 2);
  }
  for (let r = 0; r < rows; r++) {
    const cy = my + r * rowH + rowH / 2, sz = rowH * 0.62;
    for (let x = mx + sz * 0.6; x < w - mx - sz * 0.4; x += sz * rand(1.05, 1.5)) {
      ctx.fillStyle = ctx.strokeStyle = Math.random() < 0.12 ? '#9a2e14' : '#6b3410';
      drawGlyph(ctx, Math.floor(Math.random() * GLYPHS.length), x, cy, sz);
    }
  }
  ctx.globalAlpha = 1;
  // bordas tostadas
  const e = ctx.createLinearGradient(0, 0, w, 0);
  e.addColorStop(0, 'rgba(120,60,15,0.45)'); e.addColorStop(0.05, 'rgba(120,60,15,0)');
  e.addColorStop(0.95, 'rgba(120,60,15,0)'); e.addColorStop(1, 'rgba(120,60,15,0.45)');
  ctx.fillStyle = e; ctx.fillRect(0, 0, w, h);
  const v = ctx.createLinearGradient(0, 0, 0, h);
  v.addColorStop(0, 'rgba(120,60,15,0.3)'); v.addColorStop(0.04, 'rgba(120,60,15,0)');
  v.addColorStop(0.96, 'rgba(120,60,15,0)'); v.addColorStop(1, 'rgba(120,60,15,0.3)');
  ctx.fillStyle = v; ctx.fillRect(0, 0, w, h);
  return c;
}

// ---------- Faixas do nemes (toucado do faraó) ----------
export function nemesCanvas(base = [176, 140, 96]) {
  const [c, ctx] = canvas(256, 256);
  const [r, g, b] = base;
  ctx.fillStyle = `rgb(${r},${g},${b})`;
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 16) {
    ctx.fillStyle = `rgb(${r - 35},${g - 32},${b - 26})`;
    ctx.fillRect(0, y, 256, 7);
  }
  grain(ctx, 256, 256, 24, 0.05);
  return c;
}

// ---------- Disco solar alado (lintel da porta) ----------
export function wingedSunCanvas() {
  const [c, ctx] = canvas(1024, 256);
  const base = stoneCanvas({ glyphs: false, size: 1024, blocks: 1, tone: [176, 138, 92] });
  ctx.drawImage(base, 0, 0, 1024, 256);
  ctx.save();
  ctx.translate(512, 128);
  const paint = (col, off) => {
    ctx.fillStyle = col;
    for (const d of [-1, 1]) {
      for (let i = 0; i < 5; i++) {
        ctx.beginPath();
        ctx.moveTo(d * 70 + off, -20 + i * 12 + off);
        ctx.quadraticCurveTo(d * 250, -60 + i * 18 + off, d * (420 - i * 50) + off, -10 + i * 16 + off);
        ctx.lineTo(d * 70 + off, -8 + i * 12 + off);
        ctx.fill();
      }
    }
    ctx.beginPath(); ctx.arc(off, off, 60, 0, 7); ctx.fill();
  };
  paint('rgba(255,235,195,0.4)', 3);
  paint('rgba(40,22,8,0.7)', -2);
  paint('#9c7442', 0);
  ctx.fillStyle = '#c9a25b';
  ctx.beginPath(); ctx.arc(0, 0, 44, 0, 7); ctx.fill();
  ctx.restore();
  return c;
}

// ---------- Página de certificado ----------
export function certificateCanvas(cert, index, total, ownerName) {
  const w = 768, h = 1024;
  const c = papyrusCanvas(w, h, false);
  const ctx = c.getContext('2d');
  ctx.strokeStyle = '#7a4a1c'; ctx.lineWidth = 6;
  ctx.strokeRect(40, 40, w - 80, h - 80);
  ctx.lineWidth = 2; ctx.strokeRect(56, 56, w - 112, h - 112);
  // cantos com glifos
  ctx.fillStyle = ctx.strokeStyle = '#8c2b17';
  for (const [x, y] of [[90, 90], [w - 90, 90], [90, h - 90], [w - 90, h - 90]]) drawGlyph(ctx, 0, x, y, 44);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#5a3210';
  ctx.font = '600 26px Cinzel, Georgia, serif';
  ctx.fillText('CERTIFICADO', w / 2, 190);
  ctx.fillStyle = '#8c2b17';
  ctx.fillRect(w / 2 - 120, 210, 240, 3);
  ctx.fillStyle = '#3d220b';
  ctx.font = 'italic 26px "Cormorant Garamond", Georgia, serif';
  ctx.fillText('Certificamos que', w / 2, 290);
  ctx.font = '700 44px Cinzel, Georgia, serif';
  ctx.fillText(ownerName, w / 2, 350);
  ctx.font = 'italic 26px "Cormorant Garamond", Georgia, serif';
  ctx.fillText('concluiu com êxito o curso', w / 2, 420);
  ctx.font = '700 40px "Cormorant Garamond", Georgia, serif';
  wrap(ctx, cert.title, w / 2, 490, w - 200, 46);
  ctx.font = '26px "Cormorant Garamond", Georgia, serif';
  ctx.fillText(`${cert.issuer}  ·  ${cert.hours}  ·  ${cert.year}`, w / 2, 620);
  // selo
  ctx.save(); ctx.translate(w / 2, 780);
  ctx.fillStyle = '#a8321c';
  ctx.beginPath();
  for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2, r = i % 2 ? 70 : 82; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
  ctx.fill();
  ctx.fillStyle = '#e8c06a'; ctx.strokeStyle = '#e8c06a';
  drawGlyph(ctx, 1, 0, 0, 80);
  ctx.restore();
  ctx.fillStyle = '#5a3210';
  ctx.font = '20px Cinzel, Georgia, serif';
  ctx.fillText(`${index + 1} / ${total}`, w / 2, h - 90);
  return c;
}

// página do livro com o certificado de verdade (PDF renderizado ou imagem) sobre o papiro
export function documentPageCanvas(doc, cert, index, total) {
  const w = 1024, h = 1365;
  const c = papyrusCanvas(w, h, false);
  const ctx = c.getContext('2d');
  ctx.strokeStyle = '#7a4a1c'; ctx.lineWidth = 7;
  ctx.strokeRect(36, 36, w - 72, h - 72);
  ctx.lineWidth = 2; ctx.strokeRect(54, 54, w - 108, h - 108);
  // área do documento (o que sobra embaixo fica para o título)
  const ax = 84, ay = 96, aw = w - 168, ah = h - 300;
  const dw = doc.width, dh = doc.height;
  const k = Math.min(aw / dw, ah / dh);
  const fw = dw * k, fh = dh * k, fx = ax + (aw - fw) / 2, fy = ay + (ah - fh) / 2;
  ctx.save();
  ctx.shadowColor = 'rgba(40,20,0,.45)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 8;
  ctx.fillStyle = '#fff'; ctx.fillRect(fx, fy, fw, fh);
  ctx.restore();
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(doc, fx, fy, fw, fh);
  // tinge o branco do documento com tom de papiro: sob o facho de luz, branco puro estoura e apaga o texto
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = '#c9b089';
  ctx.fillRect(fx, fy, fw, fh);
  ctx.restore();
  ctx.strokeStyle = 'rgba(60,30,8,.55)'; ctx.lineWidth = 2; ctx.strokeRect(fx, fy, fw, fh);
  // título e numeração
  ctx.textAlign = 'center';
  ctx.fillStyle = '#3d220b';
  ctx.font = '700 34px Cinzel, Georgia, serif';
  wrap(ctx, cert.title || 'Certificado', w / 2, h - 170, w - 220, 40);
  ctx.fillStyle = '#5a3210';
  ctx.font = '22px Cinzel, Georgia, serif';
  ctx.fillText(`${index + 1} / ${total}`, w / 2, h - 84);
  return c;
}

export function introPageCanvas(title) {
  const w = 768, h = 1024;
  const c = papyrusCanvas(w, h, false);
  const ctx = c.getContext('2d');
  ctx.strokeStyle = '#7a4a1c'; ctx.lineWidth = 6; ctx.strokeRect(40, 40, w - 80, h - 80);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#5a3210';
  ctx.font = '700 54px Cinzel, Georgia, serif';
  ctx.fillText(title, w / 2, 300);
  ctx.font = 'italic 30px "Cormorant Garamond", Georgia, serif';
  ctx.fillText('O livro das conquistas', w / 2, 360);
  ctx.fillStyle = ctx.strokeStyle = '#8c2b17';
  for (let i = 0; i < 5; i++) drawGlyph(ctx, [0, 1, 2, 9, 6][i], w / 2 - 240 + i * 120, 520, 70);
  ctx.fillStyle = '#5a3210';
  ctx.font = '24px "Cormorant Garamond", Georgia, serif';
  ctx.fillText('Vire as páginas  ‹  ›', w / 2, 760);
  return c;
}

export function backPageCanvas() {
  const c = papyrusCanvas(768, 1024, false);
  const ctx = c.getContext('2d');
  ctx.globalAlpha = 0.25; ctx.fillStyle = ctx.strokeStyle = '#5a3210';
  drawGlyph(ctx, 4, 384, 512, 300);
  return c;
}

function wrap(ctx, text, x, y, maxW, lh) {
  const words = text.split(' ');
  let line = '';
  for (const w of words) {
    const test = line ? line + ' ' + w : w;
    if (ctx.measureText(test).width > maxW && line) { ctx.fillText(line, x, y); line = w; y += lh; }
    else line = test;
  }
  ctx.fillText(line, x, y);
}

// ---------- Esfinge: friso de hieróglifos, painéis e listras ----------
export function friezeCanvas(tone = [212, 194, 158]) {
  const W = 1024, H = 128;
  const c = stoneCanvas({ glyphs: false, size: 1024, blocks: 1, tone });
  const [out, ctx] = canvas(W, H);
  ctx.drawImage(c, 0, 0, W, H);
  const [r, g, b] = tone;
  // filetes
  for (const y of [8, H - 12]) {
    ctx.fillStyle = 'rgba(40,25,10,0.55)'; ctx.fillRect(0, y, W, 3);
    ctx.fillStyle = 'rgba(255,245,220,0.5)'; ctx.fillRect(0, y + 3, W, 2);
  }
  for (let x = 34, i = 0; x < W; x += 56, i++) {
    carvedGlyph(ctx, Math.floor(srand() * 99), x, H / 2, 64, `rgb(${r - 40},${g - 38},${b - 34})`);
    if (i % 4 === 3) { ctx.fillStyle = 'rgba(40,25,10,0.45)'; ctx.fillRect(x + 26, 16, 3, H - 32); }
  }
  return out;
}

export function panelCanvas(tone = [206, 188, 152]) {
  const W = 1024, H = 256;
  const c = stoneCanvas({ glyphs: false, size: 1024, blocks: 1, tone });
  const [out, ctx] = canvas(W, H);
  ctx.drawImage(c, 0, 0, W, H);
  const [r, g, b] = tone;
  const n = 8, pw = W / n;
  for (let i = 0; i < n; i++) {
    const x = i * pw + 10, y = 18, w = pw - 20, h = H - 36;
    // nicho rebaixado: sombra em cima/esquerda, luz embaixo/direita
    ctx.fillStyle = 'rgba(35,20,8,0.5)'; ctx.fillRect(x, y, w, 5); ctx.fillRect(x, y, 5, h);
    ctx.fillStyle = 'rgba(255,245,220,0.45)'; ctx.fillRect(x, y + h - 4, w, 4); ctx.fillRect(x + w - 4, y, 4, h);
    ctx.fillStyle = `rgba(${r - 18},${g - 18},${b - 16},0.6)`; ctx.fillRect(x + 5, y + 5, w - 9, h - 9);
    // figura grande + glifo pequeno
    carvedGlyph(ctx, i * 3 + 1, x + w / 2, y + h * 0.42, w * 0.78, `rgb(${r - 45},${g - 42},${b - 36})`);
    carvedGlyph(ctx, i * 5 + 2, x + w / 2, y + h * 0.82, w * 0.36, `rgb(${r - 45},${g - 42},${b - 36})`);
  }
  return out;
}

export function stripeCanvas(tone = [214, 196, 160], bands = 16, vertical = false) {
  const S = 256;
  const [c, ctx] = canvas(S, S);
  const [r, g, b] = tone;
  ctx.fillStyle = `rgb(${r},${g},${b})`; ctx.fillRect(0, 0, S, S);
  const step = S / bands;
  for (let i = 0; i < bands; i++) {
    const p = i * step;
    // sulco: escuro + borda clara
    ctx.fillStyle = 'rgba(50,30,12,0.55)';
    vertical ? ctx.fillRect(p, 0, step * 0.18, S) : ctx.fillRect(0, p, S, step * 0.18);
    ctx.fillStyle = 'rgba(255,248,225,0.45)';
    vertical ? ctx.fillRect(p + step * 0.18, 0, step * 0.12, S) : ctx.fillRect(0, p + step * 0.18, S, step * 0.12);
  }
  grain(ctx, S, S, 18, 0.05);
  return c;
}
