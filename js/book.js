// ============================================================
//  Livro 3D de certificados — cada folha vira com curvatura.
//  Frente/verso de cada folha = um certificado.
// ============================================================
import * as THREE from 'three';
import { certificateCanvas, documentPageCanvas, introPageCanvas, backPageCanvas, toTexture } from './textures.js';

// ---------- certificado de verdade (PDF ou imagem enviada pelo painel) ----------
const PDFJS = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.4.168/build/';
let pdfjsPromise = null;
function pdfjs() {
  if (!pdfjsPromise) {
    pdfjsPromise = import(`${PDFJS}pdf.min.mjs`).then((m) => {
      m.GlobalWorkerOptions.workerSrc = `${PDFJS}pdf.worker.min.mjs`;
      return m;
    });
  }
  return pdfjsPromise;
}
// devolve um canvas/imagem com a 1ª página do PDF, ou a própria imagem
async function loadDocument(url) {
  const src = `/${String(url).replace(/^\//, '')}`;
  if (/\.pdf$/i.test(url)) {
    const lib = await pdfjs();
    const pdf = await lib.getDocument(src).promise;
    const page = await pdf.getPage(1);
    const v1 = page.getViewport({ scale: 1 });
    const scale = Math.min(2200 / Math.max(v1.width, v1.height), 4);   // nítido o bastante para ler de perto
    const vp = page.getViewport({ scale });
    const c = document.createElement('canvas');
    c.width = Math.round(vp.width); c.height = Math.round(vp.height);
    await page.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
    pdf.destroy();
    return c;
  }
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

const PW = 0.78, PH = 1.04, SEG = 26;

function pageGeometry() {
  const g = new THREE.BufferGeometry();
  const pos = new Float32Array((SEG + 1) * 2 * 3);
  const uv = new Float32Array((SEG + 1) * 2 * 2);
  const idx = [];
  for (let i = 0; i <= SEG; i++) {
    for (let j = 0; j < 2; j++) {
      const k = i * 2 + j;
      uv[k * 2] = i / SEG;
      uv[k * 2 + 1] = 1 - j; // j=0 borda de cima (longe do leitor)
    }
  }
  for (let i = 0; i < SEG; i++) {
    const a = i * 2, b = (i + 1) * 2, c = i * 2 + 1, d = (i + 1) * 2 + 1;
    idx.push(a, c, b, b, c, d); // normal para +y quando plana
  }
  g.setIndex(idx);
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}

// posiciona a folha conforme o progresso da virada f (0 = direita, 1 = esquerda)
function bendPage(g, f, yOff) {
  const p = g.attributes.position.array;
  const e = f * f * (3 - 2 * f);
  const theta = Math.PI * e;
  const bend = Math.sin(Math.PI * f) * 0.85;
  let x = 0, y = 0;
  const ds = PW / SEG;
  for (let i = 0; i <= SEG; i++) {
    for (let j = 0; j < 2; j++) {
      const k = (i * 2 + j) * 3;
      p[k] = x; p[k + 1] = Math.max(y, 0) + yOff; p[k + 2] = j === 0 ? -PH / 2 : PH / 2;
    }
    const q = (i + 0.5) / SEG;
    const a = theta + bend * q * (1 - 2 * e) + Math.sin(Math.PI * f) * 0.25 * q * (e < 0.5 ? 1 : -1);
    x += Math.cos(a) * ds;
    y += Math.sin(a) * ds;
  }
  g.attributes.position.needsUpdate = true;
  g.computeVertexNormals();
  g.computeBoundingSphere();
}

export function createBook(certs, ownerName) {
  const group = new THREE.Group();
  const leather = new THREE.MeshStandardMaterial({ color: '#5b1f12', roughness: 0.55 });
  const gold = new THREE.MeshStandardMaterial({ color: '#d9ae52', metalness: 1, roughness: 0.3 });
  const paperEdge = new THREE.MeshStandardMaterial({ color: '#e2c48c', roughness: 0.9 });

  // capas e blocos de páginas
  for (const s of [-1, 1]) {
    const cover = new THREE.Mesh(new THREE.BoxGeometry(PW + 0.06, 0.03, PH + 0.08), leather);
    cover.position.set(s * (PW / 2 + 0.02), -0.035, 0);
    group.add(cover);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(PW + 0.07, 0.008, 0.02), gold);
    trim.position.set(s * (PW / 2 + 0.02), -0.02, PH / 2 + 0.035);
    group.add(trim);
    const block = new THREE.Mesh(new THREE.BoxGeometry(PW - 0.01, 0.03, PH - 0.01), paperEdge);
    block.position.set(s * PW / 2, -0.005, 0);
    group.add(block);
  }
  const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, PH + 0.08, 12, 1, false, 0, Math.PI), leather);
  spine.rotation.set(Math.PI / 2, 0, Math.PI);
  spine.position.y = -0.03;
  group.add(spine);

  const texOpts = (c) => { const t = toTexture(c); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t; };
  // página fixa da esquerda (abertura) e da direita (fim)
  const leftBase = new THREE.Mesh(new THREE.PlaneGeometry(PW, PH), new THREE.MeshStandardMaterial({ map: texOpts(introPageCanvas('Certificados')), roughness: 0.9 }));
  leftBase.rotation.x = -Math.PI / 2;
  leftBase.position.set(-PW / 2, 0.011, 0);
  group.add(leftBase);
  const rightBase = new THREE.Mesh(new THREE.PlaneGeometry(PW, PH), new THREE.MeshStandardMaterial({ map: texOpts(backPageCanvas()), roughness: 0.9 }));
  rightBase.rotation.x = -Math.PI / 2;
  rightBase.position.set(PW / 2, 0.011, 0);
  group.add(rightBase);

  // folhas
  const sheets = [];
  const pageMat = [];   // material da página de cada certificado (índice = posição na lista)
  const nSheets = Math.ceil(certs.length / 2);
  for (let i = 0; i < nSheets; i++) {
    const g = pageGeometry();
    const front = texOpts(certificateCanvas(certs[i * 2], i * 2, certs.length, ownerName));
    const backC = certs[i * 2 + 1] ? certificateCanvas(certs[i * 2 + 1], i * 2 + 1, certs.length, ownerName) : backPageCanvas();
    const back = texOpts(backC);
    back.wrapS = THREE.RepeatWrapping; back.repeat.x = -1; back.offset.x = 1;
    const fm = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: front, roughness: 0.85, side: THREE.FrontSide }));
    const bm = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: back, roughness: 0.85, side: THREE.BackSide }));
    pageMat[i * 2] = fm.material; pageMat[i * 2 + 1] = bm.material;
    group.add(fm, bm);
    sheets.push({ g, f: 0, target: 0 });
  }

  // troca a página desenhada pelo certificado real assim que o arquivo carregar
  certs.forEach((cert, idx) => {
    if (!cert?.file || !pageMat[idx]) return;
    loadDocument(cert.file)
      .then((doc) => {
        // textura nova (a antiga tem outro tamanho na placa de vídeo); o verso da folha é espelhado
        const m = pageMat[idx], old = m.map;
        const t = texOpts(documentPageCanvas(doc, cert, idx, certs.length));
        if (idx % 2 === 1) { t.wrapS = THREE.RepeatWrapping; t.repeat.x = -1; t.offset.x = 1; }
        t.anisotropy = 8;
        m.map = t;
        m.needsUpdate = true;
        old?.dispose();
      })
      .catch((e) => console.warn(`Certificado ${idx + 1}: não foi possível carregar ${cert.file}`, e));
  });

  let current = 0; // quantas folhas viradas
  const api = {
    group,
    get spread() { return current; },
    // quanto falta para a página terminar de virar (0 = parada, 1 = começou agora)
    get turning() { return sheets.reduce((m, s) => Math.max(m, Math.abs(s.target - s.f)), 0); },
    nSheets,
    next() { if (current < nSheets) { sheets[current].target = 1; current++; } },
    prev() { if (current > 0) { current--; sheets[current].target = 0; } },
    update(dt) {
      sheets.forEach((s, i) => {
        s.f += (s.target - s.f) * Math.min(dt * 3.2, 1);
        if (Math.abs(s.target - s.f) < 0.0005) s.f = s.target;
        // empilhamento: folhas da direita ficam em cima na ordem; viradas idem na esquerda
        const yRight = 0.014 + (nSheets - i) * 0.0025;
        const yLeft = 0.014 + i * 0.0025;
        bendPage(s.g, s.f, THREE.MathUtils.lerp(yRight, yLeft, s.f));
      });
    },
  };
  api.update(1);
  return api;
}
