// ============================================================
//  CONTEÚDO DO SITE
//  Estes são os textos PADRÃO. O que for salvo no painel /admin
//  (banco SQLite) substitui cada seção — veja loadContent() no fim.
// ============================================================

export const DEFAULT_CONTENT = {
  profile: {
    name: 'Seu Nome',
    role: 'Motion Designer & Diretor de Arte 3D',
    tagline: 'Transformo ideias em movimento — do primeiro frame ao último grão de areia.',
    location: 'São Paulo, Brasil',
    email: 'contato@seudominio.com',
    phone: '+55 (11) 90000-0000',
    // WhatsApp do botão dourado (canto da tela): só números, com DDI e DDD (ex.: 5511912345678)
    whatsapp: '5511900000000',
    whatsappMsg: 'Olá! Vi seu portfólio e gostaria de conversar.',
    // foto de perfil (envie pelo painel /admin). Vazio = avatar com iniciais.
    photo: '',
    socials: [
      { label: 'Behance', url: 'https://behance.net/' },
      { label: 'Instagram', url: 'https://instagram.com/' },
      { label: 'LinkedIn', url: 'https://linkedin.com/' },
      { label: 'Vimeo', url: 'https://vimeo.com/' },
    ],
  },

  // 03 — Sobre (pedra/estela na entrada da pirâmide)
  about: {
    title: 'Sobre mim',
    text: 'Motion designer com mais de 8 anos criando vinhetas, aberturas, peças 3D e experiências interativas para marcas, agências e emissoras.',
    timeline: [
      { year: '2016', title: 'Primeiros frames', desc: 'Freelas de animação 2D e edição.' },
      { year: '2018', title: 'Agência criativa', desc: 'Motion designer júnior em campanhas digitais.' },
      { year: '2020', title: 'Mergulho no 3D', desc: 'Cinema 4D, Blender e render em tempo real.' },
      { year: '2022', title: 'Direção de arte', desc: 'Liderança de equipe e projetos para TV.' },
      { year: '2025', title: 'Estúdio próprio', desc: 'Experiências web 3D e motion para marcas.' },
    ],
  },

  // 04 — Sobre a empresa (papiro na parede direita do corredor)
  company: {
    title: 'Ankh Studio',
    subtitle: 'A história do estúdio',
    paragraphs: [
      'Nasceu em 2025 da vontade de contar histórias que se movem. Unimos design, animação e tecnologia para criar peças que ficam na memória.',
      'Do briefing à entrega final, cada projeto é tratado como uma obra: pesquisa, roteiro, styleframes, animação e finalização.',
    ],
    stats: [
      { value: '120+', label: 'projetos' },
      { value: '40+', label: 'marcas' },
      { value: '9', label: 'prêmios' },
    ],
  },

  // 05 — Skills (pedra na parede esquerda)
  skills: {
    title: 'Habilidades',
    list: [
      { name: 'Motion Design', level: 95 },
      { name: 'Animação 3D', level: 88 },
      { name: 'Direção de Arte', level: 85 },
      { name: 'Composição / VFX', level: 80 },
      { name: 'WebGL / Three.js', level: 72 },
    ],
    tools: ['After Effects', 'Cinema 4D', 'Blender', 'Houdini', 'Premiere', 'Figma', 'Redshift', 'DaVinci'],
  },

  // 06 — Projetos (painel no salão) — image = capa do projeto, url = link
  projects: {
    title: 'Projetos',
    list: [
      { title: 'Abertura Festival Sol', category: 'Vinheta 3D', year: '2025', color: '#c9772b', image: '', url: '#' },
      { title: 'Rebrand Oásis', category: 'Identidade animada', year: '2025', color: '#2b6e8f', image: '', url: '#' },
      { title: 'Lançamento Ra Motors', category: 'Comercial CGI', year: '2024', color: '#8f2b2b', image: '', url: '#' },
      { title: 'Expo Nilo Digital', category: 'Experiência WebGL', year: '2024', color: '#3f7a3a', image: '', url: '#' },
    ],
  },

  // 07 — Certificados (livro 3D — uma página por certificado). file = PDF ou imagem do certificado
  certificates: [
    { title: 'Motion Design Avançado', issuer: 'School of Motion', year: '2023', hours: '120h', file: '' },
    { title: 'Cinema 4D Expert', issuer: 'Maxon Training', year: '2022', hours: '80h', file: '' },
    { title: 'Blender Masterclass', issuer: 'Blender Institute', year: '2023', hours: '60h', file: '' },
    { title: 'Direção de Arte', issuer: 'Escola Panamericana', year: '2021', hours: '360h', file: '' },
    { title: 'Creative Coding WebGL', issuer: 'Three.js Journey', year: '2024', hours: '90h', file: '' },
    { title: 'Houdini FX Fundamentos', issuer: 'SideFX', year: '2024', hours: '40h', file: '' },
  ],

  // PDFs do portfólio (botões no pergaminho da home)
  documents: [],

  // Compartilhamento em redes sociais (WhatsApp, Facebook, LinkedIn, X...).
  // Vazio = usa nome + cargo e a frase de apresentação; image = imagem 1200x630 (gerada no painel)
  share: { title: '', description: '', image: '' },

  // Modo imersão: depois de alguns segundos sem tocar/rolar/clicar, os textos saem de cena
  // e dá para olhar 360° (mouse no computador, inclinação do celular). Qualquer toque volta.
  immersion: { enabled: true, idleSeconds: 25 },

  // 08 — Contato (tábua de pedra no salão)
  contact: {
    title: 'Envie uma mensagem',
    subtitle: 'Escreva no papiro e eu respondo em breve.',
  },
};

// ---------- conteúdo salvo no painel ----------
// Busca /api/content (servidor Python). Cada seção salva substitui a padrão.
// Sem servidor (arquivo aberto direto, ou hospedagem estática), usa só o padrão.
async function loadContent() {
  const base = structuredClone(DEFAULT_CONTENT);
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 2500);
    const res = await fetch('/api/content', { signal: ctrl.signal, cache: 'no-store' });
    clearTimeout(timer);
    if (!res.ok) return base;
    const saved = await res.json();
    for (const [k, v] of Object.entries(saved)) {
      if (!(k in base)) continue;
      base[k] = (v && typeof v === 'object' && !Array.isArray(v) && !Array.isArray(base[k])) ? { ...base[k], ...v } : v;
    }
  } catch { /* sem servidor: fica o padrão */ }
  return base;
}

export const CONTENT = await loadContent();
