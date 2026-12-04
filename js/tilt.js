// ============================================================
//  Inclinação compartilhada pelas peças 3D (efeito de profundidade)
//  - computador: posição do mouse
//  - celular: giroscópio (inclinar o aparelho move as peças)
//  tilt.x / tilt.y vão de -0.5 a 0.5 (0 = centro / posição de descanso)
// ============================================================
// heading/pitch: orientação bruta do celular em graus (bússola e inclinação), usada no olhar 360° do modo imersão
export const tilt = { x: 0, y: 0, gyro: false, heading: null, pitch: null };

const clamp = (v) => Math.max(-0.5, Math.min(0.5, v));
const touchDevice = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;

// mouse (ignorado quando o giroscópio está ativo, e toques não contam)
addEventListener('pointermove', (e) => {
  if (tilt.gyro || e.pointerType === 'touch') return;
  tilt.x = e.clientX / innerWidth - 0.5;
  tilt.y = e.clientY / innerHeight - 0.5;
});

// giroscópio: a posição em que a pessoa segura o celular vira o "centro" e se ajusta devagar
const RANGE = 28;            // graus de inclinação para chegar ao máximo
let base = null;
function onOrientation(e) {
  if (e.beta == null || e.gamma == null) return;
  // corrige para o celular deitado (paisagem)
  const angle = (screen.orientation && screen.orientation.angle) || window.orientation || 0;
  let lr = e.gamma, fb = e.beta;
  if (angle === 90) { lr = e.beta; fb = -e.gamma; }
  else if (angle === -90 || angle === 270) { lr = -e.beta; fb = e.gamma; }
  if (e.alpha != null) tilt.heading = e.alpha;
  tilt.pitch = fb;
  if (!base) base = { lr, fb };
  // o centro acompanha bem devagar (se a pessoa mudar a forma de segurar, o efeito não fica preso num canto)
  base.lr += (lr - base.lr) * 0.004;
  base.fb += (fb - base.fb) * 0.004;
  tilt.gyro = true;
  tilt.x = clamp((lr - base.lr) / RANGE / 2);
  tilt.y = clamp((fb - base.fb) / RANGE / 2);
}

if (touchDevice && 'DeviceOrientationEvent' in window) {
  // Android: o sensor já chega sem pedir nada
  addEventListener('deviceorientation', onOrientation);
  // iPhone/iPad: só libera o sensor depois de um toque da pessoa
  if (typeof DeviceOrientationEvent.requestPermission === 'function') {
    const ask = () => {
      removeEventListener('touchend', ask);
      removeEventListener('click', ask);
      DeviceOrientationEvent.requestPermission().catch(() => {});
    };
    addEventListener('touchend', ask);
    addEventListener('click', ask);
  }
}
