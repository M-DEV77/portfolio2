// ============================================================
//  Qualidade por dispositivo: celular, tablet ou computador
//  Decide resolução, sombras, brilho (bloom), partículas e quais modelos carregar.
//  Forçar um nível para testar: ?q=mobile | ?q=tablet | ?q=desktop na URL.
// ============================================================
const forced = new URLSearchParams(location.search).get('q');
const coarse = matchMedia('(pointer: coarse)').matches;
const shortSide = Math.min(screen.width, screen.height);
const cores = navigator.hardwareConcurrency || 4;
const mem = navigator.deviceMemory || 4;

function detect() {
  if (['mobile', 'tablet', 'desktop'].includes(forced)) return forced;
  if (coarse && shortSide < 600) return 'mobile';
  if (coarse && shortSide < 1100) return 'tablet';
  // computador fraco (poucos núcleos ou pouca memória) usa o nível do tablet
  if (cores <= 4 && mem <= 4) return 'tablet';
  return 'desktop';
}

export const TIER = detect();

const PRESETS = {
  mobile: {
    pixelRatio: 1.25, antialias: false, shadowSize: 1024, softShadows: false,
    bloomScale: 0.5, dust: 350, lite: true, sideRenderPixelRatio: 1.5,
  },
  tablet: {
    pixelRatio: 1.5, antialias: false, shadowSize: 1024, softShadows: true,
    bloomScale: 0.6, dust: 600, lite: true, sideRenderPixelRatio: 1.75,
  },
  desktop: {
    pixelRatio: 1.75, antialias: true, shadowSize: 2048, softShadows: true,
    bloomScale: 1, dust: 900, lite: false, sideRenderPixelRatio: 2,
  },
};

export const Q = PRESETS[TIER];

// escolhe o modelo leve em celular/tablet quando existir (ex.: models/esfinge.glb → models/esfinge-lite.glb)
export const modelUrl = (url, hasLite = false) => (Q.lite && hasLite ? url.replace(/\.glb$/, '-lite.glb') : url);

document.documentElement.dataset.tier = TIER;
