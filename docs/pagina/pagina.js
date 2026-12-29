// La cuerda de la portada y el botón de descarga del sistema de quien visita. No guarda ni envía nada.
(() => {
  const card = document.querySelector('.try');
  const T = JSON.parse(card.dataset.textos);

  // Descarga principal según el sistema
  const ua = navigator.userAgent, mine = /Android/i.test(ua) ? 'android' : /Windows/i.test(ua) ? 'windows' : /Linux/i.test(ua) ? 'deb' : '';
  const row = mine && document.querySelector(`.get [data-so="${mine}"]`);
  if (row) {
    row.dataset.mine = '';
    row.parentElement.prepend(row);
    const main = document.querySelector('#descargar-ya'), a = row.querySelector('a.btn');
    main.href = a.href;
    main.textContent = main.dataset[mine];
  }

  // Seis notas del Himno a la alegría en la cuerda D: [semitonos, dedo, nombre]
  const SONG = [[4, 2, 'F♯'], [5, 3, 'G'], [7, 4, 'A'], [5, 3, 'G'], [4, 2, 'F♯'], [2, 1, 'E']], FINGERS = ['', '#ff9650', '#f584a8', '#ad9bff', '#4fc8de'];
  const neck = card.querySelector('.neck'), finger = card.querySelector('.finger'), goal = card.querySelector('.goal'), verdict = card.querySelector('.verdict'), help = card.querySelector('.try-foot p'), dots = [...card.querySelectorAll('.notes li')], stringD = card.querySelector('#cuerda-d');
  const NUT = 0.09, FAR = 0.965, MAX = 8.2; // dónde empieza y termina el diapasón, y cuántos semitonos se ven
  const x = (semi) => NUT + (FAR - NUT) * (1 - 2 ** (-semi / 12)) / (1 - 2 ** (-MAX / 12));
  const semi = (p) => -12 * Math.log2(1 - ((p - NUT) / (FAR - NUT)) * (1 - 2 ** (-MAX / 12)));
  let at = 2.9, step = 0, held = 0, playing = false, last = 0, done = false, sound;

  function start() {
    if (!sound) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      const c = new Ctx(), out = c.createGain(), body = c.createBiquadFilter(), air = c.createBiquadFilter(), o = c.createOscillator(), vib = c.createOscillator(), depth = c.createGain();
      o.type = 'sawtooth'; body.type = 'peaking'; body.frequency.value = 480; body.gain.value = 7; body.Q.value = 1.4;
      air.type = 'lowpass'; air.frequency.value = 2600; out.gain.value = 0; vib.frequency.value = 5.4; depth.gain.value = 5;
      vib.connect(depth).connect(o.detune); o.connect(body).connect(air).connect(out).connect(c.destination); o.start(); vib.start();
      sound = { c, o, out };
    }
    if (!shaking) { shaking = true; requestAnimationFrame(shake); }
    void sound.c.resume();
    sound.o.frequency.setValueAtTime(293.66 * 2 ** (at / 12), sound.c.currentTime);
    sound.out.gain.setTargetAtTime(0.13, sound.c.currentTime, 0.05);
  }
  const stop = () => { playing = false; card.removeAttribute('data-playing'); if (sound) sound.out.gain.setTargetAtTime(0, sound.c.currentTime, 0.07); };

  function paint() {
    const [want, n, name] = SONG[Math.min(step, SONG.length - 1)], cents = Math.round((at - want) * 100), v = Math.abs(cents) <= 15 ? 'ok' : cents > 0 ? 'high' : 'low';
    finger.style.left = `${x(at) * 100}%`; goal.style.left = `${x(want) * 100}%`;
    finger.textContent = n; finger.style.setProperty('--f', FINGERS[n]); goal.firstElementChild.textContent = name;
    if (done) return v;
    card.dataset.v = playing || held ? v : '';
    verdict.textContent = !playing && !held ? '' : v === 'ok' ? T.ok : `${v === 'high' ? '↑' : '↓'} ${Math.min(Math.abs(cents), 999)} ${v === 'high' ? T.high : T.low}`;
    finger.setAttribute('aria-valuenow', Math.round(at * 100)); finger.setAttribute('aria-valuetext', `${name}: ${v === 'ok' ? T.ok : `${Math.abs(cents)} ${v === 'high' ? T.high : T.low}`}`);
    return v;
  }
  function advance() {
    dots[step].dataset.done = ''; delete dots[step].dataset.on; step++; held = 0;
    if (step === SONG.length) { done = true; stop(); card.dataset.v = 'ok'; verdict.textContent = T.done; help.textContent = T.after; goal.hidden = true; return; }
    dots[step].dataset.on = '';
  }
  function frame(t) {
    if (!playing) return;
    const v = paint();
    if (v === 'ok') { held += last ? Math.min(60, t - last) : 0; if (held > 480) advance(); } else held = 0;
    last = t; if (playing) requestAnimationFrame(frame);
  }
  function restart() { done = false; step = 0; goal.hidden = false; dots.forEach((d) => { delete d.dataset.done; delete d.dataset.on; }); dots[0].dataset.on = ''; help.textContent = T.help; }
  function move(e) {
    const b = neck.getBoundingClientRect(), p = Math.max(x(0.35), Math.min(x(8), (e.clientX - b.left) / b.width));
    at = semi(p);
    if (sound) sound.o.frequency.setTargetAtTime(293.66 * 2 ** (at / 12), sound.c.currentTime, 0.012);
  }
  neck.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    if (done) restart();
    neck.setPointerCapture(e.pointerId); move(e); playing = true; start(); last = 0; requestAnimationFrame(frame);
  });
  neck.addEventListener('pointermove', (e) => { if (playing) move(e); });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) neck.addEventListener(n, () => { if (playing) { stop(); held = 0; if (!done) paint(); } });
  let quiet;
  finger.addEventListener('keydown', (e) => {
    const d = { ArrowRight: 0.1, ArrowUp: 0.1, ArrowLeft: -0.1, ArrowDown: -0.1 }[e.key];
    if (!d) return;
    e.preventDefault();
    if (done) restart();
    at = Math.max(0.35, Math.min(8, Math.round((at + d) * 10) / 10));
    playing = true; start();
    if (paint() === 'ok') { clearTimeout(quiet); quiet = setTimeout(() => { if (!done) { advance(); if (!done) { stop(); paint(); } } }, 700); }
    else { clearTimeout(quiet); quiet = setTimeout(() => { stop(); paint(); }, 900); }
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });

  // La cuerda vibra solo mientras suena
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let shaking = false;
  function shake(t) {
    if (!playing || still) { shaking = false; stringD.setAttribute('d', 'M0 150H1000'); return; }
    const a = x(at) * 1000, k = Math.sin(t / 9) * 5;
    stringD.setAttribute('d', `M0 150H${a}Q${(a + 1000) / 2} ${150 + k} 1000 150`);
    requestAnimationFrame(shake);
  }
  dots[0].dataset.on = ''; paint();
})();
