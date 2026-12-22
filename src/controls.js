const STEER = {
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0],
  ArrowUp: [0, 1], KeyW: [0, 1],
  ArrowDown: [0, -1], KeyS: [0, -1],
};
const THRUST_KEY = 'Space';
const BRAKE_KEYS = ['ShiftLeft', 'ShiftRight'];

export function createControls({ onReset, onFirstUse }) {
  const $ = (id) => document.getElementById(id);
  const keys = new Set();
  const stick = { id: null, x: 0, y: 0 };
  const pedals = [];
  let used = false;
  const markUsed = () => {
    if (!used) { used = true; onFirstUse(); }
  };

  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'KeyR') { if (!e.repeat) onReset(); return; }
    if (!(e.code in STEER) && e.code !== THRUST_KEY && !BRAKE_KEYS.includes(e.code)) return;
    e.preventDefault();
    keys.add(e.code);
    markUsed();
  });
  addEventListener('keyup', (e) => keys.delete(e.code));

  const pad = $('stick');
  const knob = $('knob');
  const moveStick = (e) => {
    const box = pad.getBoundingClientRect();
    const reach = box.width / 2 - 20;
    let x = (e.clientX - box.left - box.width / 2) / reach;
    let y = (e.clientY - box.top - box.height / 2) / reach;
    const len = Math.hypot(x, y);
    if (len > 1) { x /= len; y /= len; }
    stick.x = x;
    stick.y = -y;
    knob.style.transform = `translate(${x * reach}px, ${y * reach}px)`;
  };
  const releaseStick = () => {
    Object.assign(stick, { id: null, x: 0, y: 0 });
    knob.style.transform = '';
  };
  pad.addEventListener('pointerdown', (e) => {
    if (stick.id !== null) return;
    stick.id = e.pointerId;
    pad.setPointerCapture(e.pointerId);
    moveStick(e);
    markUsed();
  });
  pad.addEventListener('pointermove', (e) => { if (e.pointerId === stick.id) moveStick(e); });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    pad.addEventListener(type, (e) => { if (e.pointerId === stick.id) releaseStick(); });
  }

  const pedal = (el) => {
    const state = { el, id: null };
    const release = () => { state.id = null; el.classList.remove('on'); };
    el.addEventListener('pointerdown', (e) => {
      state.id = e.pointerId;
      el.setPointerCapture(e.pointerId);
      el.classList.add('on');
      markUsed();
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      el.addEventListener(type, (e) => { if (e.pointerId === state.id) release(); });
    }
    pedals.push({ release });
    return state;
  };
  const thrust = pedal($('thrust'));
  const brake = pedal($('brake'));

  $('reset').addEventListener('click', (e) => {
    onReset();
    e.currentTarget.blur(); // otherwise Space would press the button again
  });
  addEventListener('contextmenu', (e) => e.preventDefault());

  // Nothing may stay pressed when the player switches app or tab.
  const releaseAll = () => {
    keys.clear();
    releaseStick();
    for (const p of pedals) p.release();
  };
  addEventListener('blur', releaseAll);
  document.addEventListener('visibilitychange', () => { if (document.hidden) releaseAll(); });

  return {
    read() {
      let { x, y } = stick;
      for (const k of keys) {
        if (STEER[k]) { x += STEER[k][0]; y += STEER[k][1]; }
      }
      return {
        x,
        y,
        thrust: thrust.id !== null || keys.has(THRUST_KEY),
        brake: brake.id !== null || BRAKE_KEYS.some((k) => keys.has(k)),
      };
    },
  };
}
