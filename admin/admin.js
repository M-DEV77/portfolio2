// ============================================================
//  Painel do portfólio
//  - login / criação do 1º administrador
//  - formulários gerados a partir do conteúdo (js/content.js + banco)
//  - envio de fotos e PDFs, lista de arquivos, troca de senha
// ============================================================
import { CONTENT } from '/js/content.js';

const $ = (s, el = document) => el.querySelector(s);
const H = { 'X-Requested-With': 'portfolio-admin' };            // exigido pelo servidor em toda alteração
const api = async (url, opts = {}) => {
  const res = await fetch(url, { credentials: 'same-origin', ...opts, headers: { ...H, ...(opts.headers || {}) } });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Erro ${res.status}`);
  return data;
};
const postJSON = (url, body, method = 'POST') => api(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

function toast(msg, kind = 'ok') {
  const t = $('#toast');
  t.textContent = msg; t.className = `toast show ${kind}`;
  clearTimeout(toast.timer); toast.timer = setTimeout(() => { t.className = 'toast'; }, 3200);
}

// ---------- seções, rótulos e modelos de itens novos ----------
const TABS = [
  { id: 'profile', title: 'Perfil', hint: 'Nome, contatos, foto da home, WhatsApp do escaravelho e redes sociais.' },
  { id: 'documents', title: 'PDFs do portfólio', hint: 'Cada PDF vira um botão no pergaminho da home.' },
  { id: 'immersion', title: 'Imersão', hint: 'Sem interação por alguns segundos, os textos saem de cena e o visitante olha 360° (mouse no computador, inclinação no celular). Qualquer toque, clique ou rolagem volta ao normal.' },
  { id: 'share', title: 'Compartilhamento', hint: 'Título, descrição e imagem que aparecem ao compartilhar o link no WhatsApp, Facebook, LinkedIn, X...' },
  { id: 'projects', title: 'Projetos', hint: 'Cards do painel estrelado no salão: capa, título e link.' },
  { id: 'about', title: 'Sobre', hint: 'Texto e linha do tempo do portal na entrada da pirâmide.' },
  { id: 'company', title: 'Empresa', hint: 'Pergaminho na parede do corredor.' },
  { id: 'skills', title: 'Skills', hint: 'Barras de habilidade (0 a 100) e ferramentas.' },
  { id: 'certificates', title: 'Certificados', hint: 'Uma página do livro para cada certificado. Envie o PDF (ou imagem) e ele aparece na página.' },
  { id: 'contact', title: 'Contato', hint: 'Título e subtítulo do formulário no salão.' },
  { id: '_files', title: 'Arquivos enviados', hint: 'Fotos e PDFs guardados no servidor.' },
  { id: '_account', title: 'Conta', hint: 'Senha do painel e backup do conteúdo.' },
];
const LABELS = {
  enabled: 'Ativar o modo imersão',
  idleSeconds: 'Segundos sem interação para entrar (5 a 100)',
  description: 'Descrição (até ~160 caracteres)',
  name: 'Nome', role: 'Cargo', tagline: 'Frase de apresentação', location: 'Local', email: 'E-mail', phone: 'Telefone',
  whatsapp: 'WhatsApp (só números, com DDI e DDD)', whatsappMsg: 'Mensagem pronta do WhatsApp', photo: 'Foto de perfil',
  socials: 'Redes sociais', label: 'Nome', url: 'Link', title: 'Título', text: 'Texto', timeline: 'Linha do tempo', year: 'Ano',
  desc: 'Descrição', subtitle: 'Subtítulo', paragraphs: 'Parágrafos', stats: 'Números', value: 'Valor', list: 'Itens',
  level: 'Nível (0–100)', tools: 'Ferramentas', category: 'Categoria', color: 'Cor do card (sem capa)', image: 'Capa do projeto',
  issuer: 'Instituição', hours: 'Carga horária', file: 'Arquivo PDF', documents: 'PDFs', certificates: 'Certificados',
};
const TEMPLATES = {
  socials: { label: '', url: 'https://' }, timeline: { year: '', title: '', desc: '' }, stats: { value: '', label: '' },
  'skills.list': { name: '', level: 80 }, 'projects.list': { title: '', category: '', year: '', color: '#8a5a2b', image: '', url: 'https://' },
  certificates: { title: '', issuer: '', year: '', hours: '', file: '' }, documents: { title: 'Portfólio (PDF)', file: '' },
  paragraphs: '', tools: '',
};
const LONG = new Set(['tagline', 'text', 'desc', 'whatsappMsg', 'description']);
const IMAGE_KEYS = new Set(['photo', 'image']);

// ---------- estado ----------
const state = structuredClone(CONTENT);
let dirty = false;
const markDirty = () => { dirty = true; $('#save').textContent = 'Salvar alterações •'; };
addEventListener('beforeunload', (e) => { if (dirty) { e.preventDefault(); e.returnValue = ''; } });

// ---------- construção dos campos ----------
function el(tag, props = {}, ...kids) {
  const n = Object.assign(document.createElement(tag), props);
  for (const k of kids) if (k != null) n.append(k);
  return n;
}
const labelOf = (key) => LABELS[key] || key;

// campo de arquivo (foto ou PDF): envia na hora e guarda o caminho
function uploadField(obj, key, kind) {
  const wrap = el('div', { className: 'field' });
  const preview = el('div', { className: 'preview' });
  const path = el('div', { className: 'path' });
  const ACCEPT = { pdf: 'application/pdf,.pdf', image: 'image/jpeg,image/png,image/webp,image/gif', any: 'application/pdf,.pdf,image/jpeg,image/png,image/webp' };
  const pickLabel = { pdf: 'Enviar PDF', image: 'Enviar imagem', any: 'Enviar PDF ou imagem' }[kind];
  const input = el('input', { type: 'file', accept: ACCEPT[kind] });
  const pick = el('button', { type: 'button', textContent: pickLabel });
  const clear = el('button', { type: 'button', className: 'danger', textContent: 'Remover' });
  const refresh = () => {
    const v = obj[key] || '';
    const isPdf = /\.pdf$/i.test(v);
    path.textContent = v || (kind === 'image' ? 'Nenhuma imagem' : 'Nenhum arquivo');
    preview.classList.toggle('pdf', isPdf);
    preview.style.backgroundImage = v && !isPdf ? `url("/${v.replace(/^\//, '')}")` : '';
    preview.textContent = v ? (isPdf ? '𓏞' : '') : '—';
    clear.hidden = !v;
  };
  pick.onclick = () => input.click();
  clear.onclick = () => { obj[key] = ''; refresh(); markDirty(); };
  input.onchange = async () => {
    const f = input.files[0];
    if (!f) return;
    pick.disabled = true; pick.textContent = 'Enviando…';
    try {
      const r = await api(`/api/upload?name=${encodeURIComponent(f.name)}`, { method: 'POST', headers: { 'Content-Type': f.type || 'application/octet-stream' }, body: f });
      obj[key] = r.url; refresh(); markDirty();
      toast('Arquivo enviado. Clique em Salvar para publicar.');
    } catch (e) { toast(e.message, 'err'); }
    pick.disabled = false; pick.textContent = pickLabel; input.value = '';
  };
  refresh();
  const label = kind === 'any' ? 'Certificado (PDF ou imagem)' : (obj === state.share && key === 'image' ? 'Imagem do link (1200×630)' : labelOf(key));
  wrap.append(el('label', { textContent: label }),
    el('div', { className: 'upload' }, preview, el('div', {}, el('div', { className: 'actions' }, pick, clear), path), input));
  return wrap;
}

function scalarField(obj, key, ctx) {
  const v = obj[key];
  if (IMAGE_KEYS.has(key)) return uploadField(obj, key, 'image');
  if (key === 'file') return uploadField(obj, key, ctx?.section === 'certificates' ? 'any' : 'pdf');
  let input;
  if (typeof v === 'boolean') {
    // liga/desliga
    input = el('input', { type: 'checkbox', checked: v });
    input.style.cssText = 'width:22px;height:22px;accent-color:#c8922e';
    input.onchange = () => { obj[key] = input.checked; markDirty(); };
    const row = el('label', { className: 'field' });
    row.style.cssText = 'display:flex;align-items:center;gap:10px;color:var(--text)';
    row.append(input, labelOf(key));
    return row;
  }
  if (typeof v === 'number') {
    input = el('input', { type: 'number', min: 0, max: 100, value: v });
    input.oninput = () => { obj[key] = Math.max(0, Math.min(100, Number(input.value) || 0)); markDirty(); };
  } else if (key === 'color') {
    input = el('input', { type: 'color', value: /^#[0-9a-f]{6}$/i.test(v) ? v : '#8a5a2b' });
    input.oninput = () => { obj[key] = input.value; markDirty(); };
  } else {
    const long = LONG.has(key) || String(v ?? '').length > 70;
    input = long ? el('textarea', { value: v ?? '' }) : el('input', { type: key === 'email' ? 'email' : key === 'url' ? 'url' : 'text', value: v ?? '' });
    input.oninput = () => { obj[key] = input.value; markDirty(); ctx?.onTitle?.(); };
  }
  return el('label', { className: 'field', textContent: labelOf(key) }, input);
}

// lista de textos (parágrafos, ferramentas)
function stringList(arr, key) {
  const box = el('div', { className: 'group strings' }, el('h3', { textContent: labelOf(key) }));
  const rows = el('div');
  const draw = () => {
    rows.replaceChildren(...arr.map((v, i) => {
      const long = key === 'paragraphs';
      const inp = long ? el('textarea', { value: v }) : el('input', { value: v });
      inp.oninput = () => { arr[i] = inp.value; markDirty(); };
      const del = el('button', { type: 'button', className: 'danger', textContent: '✕', title: 'Remover' });
      del.onclick = () => { arr.splice(i, 1); draw(); markDirty(); };
      return el('div', { className: 'row' }, inp, del);
    }));
  };
  const add = el('button', { type: 'button', className: 'add', textContent: '+ Adicionar' });
  add.onclick = () => { arr.push(''); draw(); markDirty(); };
  draw();
  box.append(rows, add);
  return box;
}

// lista de itens (redes, projetos, certificados…): cada item vira um cartão
function objectList(arr, key, tplKey) {
  const box = el('div', { className: 'group' }, el('h3', { textContent: labelOf(key) }));
  const items = el('div');
  const draw = () => {
    const tpl = TEMPLATES[tplKey] ?? TEMPLATES[key];
    if (tpl && typeof tpl === 'object') for (const it of arr) for (const k of Object.keys(tpl)) if (!(k in it)) it[k] = tpl[k];
    items.replaceChildren(...arr.map((it, i) => {
      const title = el('b');
      const setTitle = () => { title.textContent = it.title || it.label || it.name || it.year || `Item ${i + 1}`; };
      setTitle();
      const tools = el('div', { className: 'item-tools' });
      const up = el('button', { type: 'button', textContent: '↑', title: 'Subir', disabled: i === 0 });
      const down = el('button', { type: 'button', textContent: '↓', title: 'Descer', disabled: i === arr.length - 1 });
      const del = el('button', { type: 'button', className: 'danger', textContent: 'Remover' });
      up.onclick = () => { [arr[i - 1], arr[i]] = [arr[i], arr[i - 1]]; draw(); markDirty(); };
      down.onclick = () => { [arr[i + 1], arr[i]] = [arr[i], arr[i + 1]]; draw(); markDirty(); };
      del.onclick = () => { arr.splice(i, 1); draw(); markDirty(); };
      tools.append(up, down, del);
      const grid = el('div', { className: 'grid2' });
      for (const k of Object.keys(it)) grid.append(scalarField(it, k, { onTitle: setTitle, section: tplKey.split('.')[0] }));
      return el('div', { className: 'item' }, el('div', { className: 'item-head' }, title, tools), grid);
    }));
  };
  const add = el('button', { type: 'button', className: 'add', textContent: '+ Adicionar' });
  add.onclick = () => { arr.push(structuredClone(TEMPLATES[tplKey] ?? TEMPLATES[key] ?? {})); draw(); markDirty(); };
  draw();
  box.append(items, add);
  return box;
}

function renderValue(parent, obj, key, sectionId) {
  const v = obj[key];
  if (Array.isArray(v)) {
    const tplKey = `${sectionId}.${key}`;
    const sample = v[0] ?? TEMPLATES[tplKey] ?? TEMPLATES[key];
    if (typeof sample === 'string') parent.append(stringList(v, key));
    else parent.append(objectList(v, key, tplKey));
  } else if (v && typeof v === 'object') {
    const g = el('div', { className: 'group' }, el('h3', { textContent: labelOf(key) }));
    for (const k of Object.keys(v)) renderValue(g, v, k, sectionId);
    parent.append(g);
  } else {
    parent.append(scalarField(obj, key));
  }
}

function renderSection(id) {
  const ed = $('#editor');
  ed.replaceChildren();
  if (id === '_files') return renderFiles(ed);
  if (id === '_account') return renderAccount(ed);
  if (!state[id]) state[id] = {};
  const data = state[id];
  if (Array.isArray(data)) {
    ed.append(objectList(data, id, id));
  } else {
    const main = el('div', { className: 'group' }, el('h3', { textContent: 'Informações' }));
    const lists = [];
    for (const k of Object.keys(data)) {
      if (Array.isArray(data[k]) || (data[k] && typeof data[k] === 'object')) lists.push(k);
      else main.append(scalarField(data, k));
    }
    ed.append(main);
    for (const k of lists) renderValue(ed, data, k, id);
  }
  if (id === 'share') renderShareTools(ed);
}

// ---------- imagem de compartilhamento: sua foto + ampulheta + nome, no estilo do site (1200x630) ----------
function loadImg(src) {
  return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
}
// quebra o texto em linhas que caibam na largura
function wrapLines(g, text, maxW) {
  const lines = []; let cur = '';
  for (const w of String(text).split(' ')) {
    const t = cur ? cur + ' ' + w : w;
    if (g.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t;
  }
  if (cur) lines.push(cur);
  return lines;
}
async function makeShareImage() {
  await document.fonts.load('900 72px Cinzel');
  await document.fonts.load('italic 500 34px "Cormorant Garamond"');
  const W = 1200, H = 630, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  // fundo escuro com brilho quente
  g.fillStyle = '#140c06'; g.fillRect(0, 0, W, H);
  const glow = g.createRadialGradient(320, 300, 40, 320, 300, 640);
  glow.addColorStop(0, 'rgba(150,96,40,.75)'); glow.addColorStop(1, 'rgba(20,12,6,0)');
  g.fillStyle = glow; g.fillRect(0, 0, W, H);
  // moldura dupla dourada
  g.strokeStyle = '#c8922e'; g.lineWidth = 3; g.strokeRect(28, 28, W - 56, H - 56);
  g.strokeStyle = 'rgba(122,74,28,.9)'; g.lineWidth = 1; g.strokeRect(40, 40, W - 80, H - 80);
  // foto num cartucho oval com aro dourado
  const cx = 290, cy = 300, rx = 160, ry = 212;
  g.save();
  g.beginPath(); g.ellipse(cx, cy, rx + 14, ry + 14, 0, 0, Math.PI * 2);
  const ring = g.createLinearGradient(0, cy - ry, 0, cy + ry);
  ring.addColorStop(0, '#fff3d4'); ring.addColorStop(0.45, '#e2b85c'); ring.addColorStop(1, '#7a4a1c');
  g.fillStyle = ring; g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 30; g.fill();
  g.restore();
  g.save();
  g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); g.clip();
  g.fillStyle = '#2a1a0c'; g.fillRect(cx - rx, cy - ry, rx * 2, ry * 2);
  const P = state.profile || {};
  let drew = false;
  if (P.photo) {
    try {
      const ph = await loadImg('/' + String(P.photo).replace(/^\//, ''));
      const k = Math.max((rx * 2) / ph.width, (ry * 2) / ph.height);
      g.drawImage(ph, cx - ph.width * k / 2, cy - ph.height * k / 2, ph.width * k, ph.height * k);
      drew = true;
    } catch (e) { /* sem foto: iniciais */ }
  }
  if (!drew) {
    g.fillStyle = '#e2b85c'; g.font = '900 120px Cinzel'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(String(P.name || '?').split(' ').map((w) => w[0]).slice(0, 2).join(''), cx, cy);
  }
  g.restore();
  // barra na base do cartucho
  g.fillStyle = '#c8922e'; g.fillRect(cx - 105, cy + ry + 24, 210, 9);
  // selo da ampulheta sobre o aro
  const icon = await loadImg('/img/icon-512.png');
  g.save(); g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 18;
  g.drawImage(icon, cx + rx - 78, cy + ry - 128, 134, 134);
  g.restore();
  // textos
  const x = 540, maxW = W - x - 80;
  g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  g.fillStyle = '#c8922e'; g.font = '700 22px Cinzel';
  g.fillText('P O R T F Ó L I O', x, 180);
  const name = String(P.name || 'Portfólio').toUpperCase();
  const longest = name.split(' ').reduce((a, b) => (a.length > b.length ? a : b), '');
  let size = 80; g.font = `900 ${size}px Cinzel`;
  while (g.measureText(longest).width > maxW && size > 40) { size -= 2; g.font = `900 ${size}px Cinzel`; }
  const gold = g.createLinearGradient(0, 200, 0, 200 + size * 2.2);
  gold.addColorStop(0, '#fff3d4'); gold.addColorStop(0.5, '#e2b85c'); gold.addColorStop(1, '#a87a2a');
  g.fillStyle = gold;
  let y = 200 + size;
  for (const l of wrapLines(g, name, maxW).slice(0, 2)) { g.fillText(l, x, y); y += size * 1.05; }
  g.fillStyle = '#c8922e'; g.fillRect(x, y - size * 0.55, 380, 3);
  g.fillStyle = '#e9cf99'; g.font = 'italic 500 34px "Cormorant Garamond"';
  let ry2 = y + 8;
  for (const l of wrapLines(g, P.role || '', maxW).slice(0, 3)) { g.fillText(l, x, ry2); ry2 += 40; }
  return new Promise((res) => c.toBlob(res, 'image/jpeg', 0.88));
}

function renderShareTools(ed) {
  const preview = el('img', { alt: 'Prévia da imagem de compartilhamento' });
  preview.style.cssText = 'width:100%;max-width:600px;border-radius:8px;border:1px solid var(--line);display:block;margin-top:12px';
  preview.src = state.share && state.share.image ? '/' + state.share.image : '/img/share-default.jpg';
  const gen = el('button', { type: 'button', className: 'primary', textContent: 'Gerar imagem com minha foto' });
  gen.onclick = async () => {
    gen.disabled = true; gen.textContent = 'Gerando…';
    try {
      const blob = await makeShareImage();
      const r = await api('/api/upload?name=compartilhamento.jpg', { method: 'POST', headers: { 'Content-Type': 'image/jpeg' }, body: blob });
      state.share.image = r.url; markDirty();
      renderSection('share');
      toast('Imagem gerada. Clique em Salvar para publicar.');
    } catch (e) { toast(e.message || 'Não foi possível gerar a imagem.', 'err'); gen.disabled = false; gen.textContent = 'Gerar imagem com minha foto'; }
  };
  ed.append(el('div', { className: 'group' }, el('h3', { textContent: 'Imagem do link' }),
    el('p', { className: 'hint', textContent: 'Monta a imagem (1200×630) com a foto do Perfil, a ampulheta e seu nome. Depois de salvar, as redes podem levar algumas horas para atualizar a prévia de um link que já foi compartilhado antes.' }),
    gen, preview));
}

// ---------- arquivos enviados ----------
async function renderFiles(ed) {
  const box = el('div', { className: 'files' }, el('p', { className: 'hint', textContent: 'Carregando…' }));
  ed.append(box);
  try {
    const files = await api('/api/files');
    if (!files.length) return box.replaceChildren(el('p', { className: 'hint', textContent: 'Nenhum arquivo enviado ainda.' }));
    box.replaceChildren(...files.map((f) => {
      const isImg = f.mime.startsWith('image/');
      const th = el('div', { className: 'thumb', textContent: isImg ? '' : '𓏞' });
      if (isImg) th.style.backgroundImage = `url("/${f.path}")`;
      const del = el('button', { type: 'button', className: 'danger', textContent: 'Apagar' });
      del.onclick = async () => {
        if (del.dataset.confirm !== '1') { del.dataset.confirm = '1'; del.textContent = 'Confirmar?'; return; }
        try { await api(`/api/files?id=${f.id}`, { method: 'DELETE' }); toast('Arquivo apagado.'); renderSection('_files'); }
        catch (e) { toast(e.message, 'err'); }
      };
      const open = el('a', { className: 'ghost', href: `/${f.path}`, target: '_blank', rel: 'noopener', textContent: 'Abrir' });
      return el('div', { className: 'file-row' }, th,
        el('div', { className: 'meta' }, el('b', { textContent: f.name }), el('span', { textContent: `${(f.size / 1024 / 1024).toFixed(2)} MB · ${f.path}` })),
        open, del);
    }));
  } catch (e) { box.replaceChildren(el('p', { className: 'error', textContent: e.message })); }
}

// ---------- conta ----------
function renderAccount(ed) {
  const cur = el('input', { type: 'password', autocomplete: 'current-password' });
  const nw = el('input', { type: 'password', autocomplete: 'new-password', minLength: 8 });
  const nw2 = el('input', { type: 'password', autocomplete: 'new-password', minLength: 8 });
  const btn = el('button', { type: 'submit', className: 'primary', textContent: 'Trocar senha' });
  const form = el('form', { className: 'group' }, el('h3', { textContent: 'Trocar senha' }),
    el('label', { className: 'field', textContent: 'Senha atual' }, cur),
    el('label', { className: 'field', textContent: 'Nova senha (8+ caracteres)' }, nw),
    el('label', { className: 'field', textContent: 'Repita a nova senha' }, nw2), btn);
  form.onsubmit = async (e) => {
    e.preventDefault();
    if (nw.value !== nw2.value) return toast('As senhas novas não conferem.', 'err');
    try { await postJSON('/api/password', { current: cur.value, new: nw.value }); toast('Senha trocada.'); form.reset(); }
    catch (err) { toast(err.message, 'err'); }
  };
  ed.append(form);

  // backup: leva o conteúdo (textos, fotos e PDFs) de um servidor para outro — ex.: do computador para o EasyPanel
  const dl = el('a', { className: 'ghost', href: '/api/backup', textContent: 'Baixar backup', download: '' });
  const file = el('input', { type: 'file', accept: 'application/json,.json', hidden: true });
  const up = el('button', { type: 'button', textContent: 'Restaurar backup…' });
  const status = el('p', { className: 'hint' });
  up.onclick = () => file.click();
  file.onchange = async () => {
    const f = file.files[0];
    if (!f) return;
    if (up.dataset.confirm !== '1') {
      up.dataset.confirm = '1';
      up.textContent = `Confirmar: substituir o conteúdo por "${f.name}"?`;
      up.onclick = () => restore(f);
      return;
    }
  };
  async function restore(f) {
    up.disabled = true; up.textContent = 'Restaurando…';
    try {
      const r = await api('/api/restore', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: f });
      status.textContent = `Restaurado: ${r.sections} seções e ${r.files} arquivos. Recarregando…`;
      dirty = false;
      setTimeout(() => location.reload(), 1200);
    } catch (e) { toast(e.message, 'err'); up.disabled = false; up.textContent = 'Restaurar backup…'; up.dataset.confirm = ''; up.onclick = () => file.click(); }
  }
  ed.append(el('div', { className: 'group' }, el('h3', { textContent: 'Backup do conteúdo' }),
    el('p', { className: 'hint', textContent: 'O backup traz textos, fotos e PDFs (não traz usuários nem senhas). Use para levar o conteúdo deste computador para o servidor: baixe aqui, entre no painel do servidor e restaure lá.' }),
    el('div', { className: 'upload' }, dl, up, file), status));
}

// ---------- abas e salvar ----------
function showTab(id) {
  const t = TABS.find((x) => x.id === id) || TABS[0];
  $('#secTitle').textContent = t.title;
  $('#secHint').textContent = t.hint;
  $('#save').hidden = t.id.startsWith('_');
  document.querySelectorAll('#tabs button').forEach((b) => b.classList.toggle('on', b.dataset.id === t.id));
  renderSection(t.id);
  try { localStorage.setItem('admin-tab', t.id); } catch {}
}

async function save() {
  const btn = $('#save');
  btn.disabled = true; btn.textContent = 'Salvando…';
  try {
    const body = {};
    for (const t of TABS) if (!t.id.startsWith('_')) body[t.id] = state[t.id];
    await postJSON('/api/content', body, 'PUT');
    dirty = false; btn.textContent = 'Salvar alterações';
    toast('Salvo! Recarregue o site para ver.');
  } catch (e) { btn.textContent = 'Salvar alterações •'; toast(e.message, 'err'); }
  btn.disabled = false;
}

function startApp(user) {
  $('#auth').hidden = true;
  $('#app').hidden = false;
  $('#who').textContent = user;
  $('#tabs').replaceChildren(...TABS.map((t) => {
    const b = el('button', { type: 'button', textContent: t.title });
    b.dataset.id = t.id;
    b.onclick = () => showTab(t.id);
    return b;
  }));
  $('#save').onclick = save;
  $('#logout').onclick = async () => {
    if (dirty && $('#logout').dataset.confirm !== '1') { $('#logout').dataset.confirm = '1'; $('#logout').textContent = 'Sair sem salvar?'; return; }
    await api('/api/logout', { method: 'POST' }).catch(() => {});
    dirty = false; location.reload();
  };
  let last = 'profile';
  try { last = localStorage.getItem('admin-tab') || 'profile'; } catch {}
  showTab(last);
}

// ---------- login / primeiro acesso ----------
async function boot() {
  let me;
  try { me = await api('/api/me'); }
  catch { document.body.textContent = 'O servidor do painel não está rodando. Inicie com: python server/app.py'; return; }
  if (me.user) return startApp(me.user);
  const setup = me.needsSetup;
  $('#auth').hidden = false;
  $('#authTitle').textContent = setup ? 'Criar administrador' : 'Entrar';
  $('#authHint').textContent = setup ? 'Primeiro acesso: escolha o usuário e a senha do painel.' : 'Use seu usuário e senha do painel.';
  $('#authBtn').textContent = setup ? 'Criar e entrar' : 'Entrar';
  $('#confirmWrap').hidden = !setup;
  const form = $('#authForm');
  if (setup) form.password.autocomplete = 'new-password';
  form.onsubmit = async (e) => {
    e.preventDefault();
    $('#authError').textContent = '';
    const username = form.username.value.trim(), password = form.password.value;
    if (setup && password !== form.confirm.value) { $('#authError').textContent = 'As senhas não conferem.'; return; }
    try {
      const r = await postJSON(setup ? '/api/setup' : '/api/login', { username, password });
      form.reset();
      startApp(r.user);
    } catch (err) { $('#authError').textContent = err.message; }
  };
}
boot();
