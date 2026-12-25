(() => {
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t;
const smooth = t => (t = clamp(t), t * t * (3 - 2 * t)), out = t => 1 - (1 - clamp(t)) ** 3, inn = t => clamp(t) ** 3;
const eur = n => n.toLocaleString('ru-RU').replace(/\s/g, '\u00a0') + '\u00a0€';
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, mobQ = matchMedia('(max-width:860px)');
let mob = mobQ.matches, W = 0, H = 0;

/* Сцены. hz: где в кадре горизонт, at: где он стоит на экране, sun: x, y центра солнца */
const SC = [
 { f: 'kel', w: 'БАЛИ', hz: [.433, .433], at: .665, sun: [.79, .43], mat: .60, msun: [.72, .50], c: '#123c5c' },
 { f: 'ris', w: 'УБУД', hz: [.272, .20], at: .775, sun: [.83, .53], mat: .50, msun: [.74, .36], c: '#16412e', n: 'Убуд', when: 'Раннее утро, туман над террасами', li: ['Баня в джунглях, саундхилинг и фаер-шоу', 'Очищение Мелукат в священных источниках', 'Рисовые террасы Тегаллаланг'] },
 { f: 'manta', w: 'ПЕНИДА', fly: -1, sun: [.84, .33], msun: [.76, .22], at: .9, mat: .62, c: '#123c5c', n: 'Нуса-Пенида', when: 'Полдень, самая прозрачная вода', li: ['Келингкинг, утёс в форме динозавра', 'Снорклинг с четырёхметровыми мантами', 'Ночёвка на острове, раньше толпы на пляжах'] },
 { f: 'hram', w: 'УЛУВАТУ', hz: [.619, .55], at: .73, zoom: 1.0, sun: [.555, .47], mat: .54, msun: [.56, .255], c: '#22402c', n: 'Улувату', when: 'Закат над океаном', li: ['Пляж Меласти и бич-клуб на обрыве', 'Храм Улувату и танец Кечак', 'Ужин с видом на закат'] },
 { f: 'delf', w: 'ЛОВИНА', fly: 1, sun: [.84, .34], msun: [.74, .24], at: .9, mat: .62, c: '#1a4660', n: 'Ловина', when: 'Рассвет, выходим в море', li: ['Дельфины в открытом море', 'Ночное купание в светящемся планктоне', 'Водопад Секумпул и храм на озере Бератан'] },
 { f: 'ijen', mix: 1, w: 'ИДЖЕН', hz: [.386, .30], at: .66, sun: [.74, .345], mat: .44, msun: [.70, .27], c: '#14403f', n: 'Вулкан Иджен', when: 'Глубокая ночь, остров Ява', li: ['Ночной подъём на вулкан', 'Самое большое кислотное озеро в мире', 'Спуск в кратер, где добывают серу'] }];
const L = () => (mob ? 1.7 : 2.1) * H, TR = .2;            // длина сцены и доля на смену
document.documentElement.style.setProperty('--len', (mob ? 1.7 : 2.1) * SC.length + 1);

/* Кадры: один файл на сцену, рядом с текущим кадром держим распакованные */
class Film {
 constructor(url, keep) { this.url = url; this.keep = keep; this.b = []; this.m = new Map(); this.n = 0; this.wait = new Set(); }
 async load() {
  if (this.go) return; this.go = 1;
  try {
   const r = await fetch(this.url), rd = r.body.getReader(); let buf = new Uint8Array(0), p = 0, need = 4;
   for (;;) {
    const { done, value } = await rd.read();
    if (value) { const t = new Uint8Array(buf.length - p + value.length); t.set(buf.subarray(p)); t.set(value, buf.length - p); buf = t; p = 0; }
    const dv = new DataView(buf.buffer);
    if (!this.n && buf.length >= 4) { this.n = dv.getUint32(0, true); p = 4; }
    while (this.n && buf.length - p >= 8) { const i = dv.getUint32(p, true), s = dv.getUint32(p + 4, true); if (buf.length - p - 8 < s) break; this.b[i] = new Blob([buf.subarray(p + 8, p + 8 + s)], { type: 'image/webp' }); p += 8 + s; dirty = true; }
    if (done) break;
   }
   this.full = true;
  } catch (e) { this.go = 0; }
 }
 want(k) {
  if (!this.n) return;
  const a = Math.max(0, k - 3), z = Math.min(this.n - 1, k + this.keep);
  for (let i = a; i <= z; i++) if (this.b[i] && !this.m.has(i) && !this.wait.has(i) && this.wait.size < 6) {
   this.wait.add(i); createImageBitmap(this.b[i]).then(x => { this.m.set(i, x); dirty = true; }).catch(() => {}).finally(() => this.wait.delete(i)); }
  for (const [i, x] of this.m) if (Math.abs(i - k) > this.keep + 6 && this.m.size > this.keep + 8) { x.close(); this.m.delete(i); }
 }
 get(k) { let d = 1e9, r = null; for (const [i, x] of this.m) if (Math.abs(i - k) < d) { d = Math.abs(i - k); r = x; } return r; }
 drop() { for (const x of this.m.values()) x.close(); this.m.clear(); }
}
let dirty = true, seen = 0;
const sfx = mob ? '-m.bin' : '-d.bin', base = 'lib/bali/';
SC.forEach(s => s.film = new Film(base + s.f + sfx, 10));
const dive = new Film(base + 'dive.bin', 10);

/* Разметка маршрута */
$('#stops').innerHTML = SC.slice(1).map(s => `<article><h2 style="--i:0">${s.n}</h2><p class="when" style="--i:1">${s.when}</p><ul style="--i:2">${s.li.map(x => `<li>${x}</li>`).join('')}</ul></article>`).join('');
$('#dots').innerHTML = SC.slice(1).map((s, i) => `<button type="button" aria-label="${s.n}" data-i="${i + 1}"><i></i></button>`).join('');
$('#words').innerHTML = SC.map(s => `<div class="word">${[...s.w].map(c => `<i>${c}</i>`).join('')}</div>`).join('');
const arts = $$('#stops article'), dots = $$('#dots i'), words = $$('.word'), sun = $('#sun'), sl = $('#sl'), panel = $('#panel'), hero = $('#hero'), bar = $('#bar');
const land = $('#land'), g = land.getContext('2d'), dc = $('#dive'), dg = dc.getContext('2d'), wl = $('#words');
const spots = $$('.spot'), secs = spots.map(s => s.closest('section'));

function size() {
 mob = mobQ.matches; W = document.documentElement.clientWidth; H = innerHeight;
 const q = Math.min(devicePixelRatio || 1, mob ? 2 : 1.5); land.width = W * q; land.height = H * q; g.setTransform(q, 0, 0, q, 0, 0); g.imageSmoothingQuality = 'high';
 words.forEach((el, i) => {                                  // слово во всю ширину, но не выше неба
  el.style.fontSize = '100px'; const w = el.offsetWidth, s = SC[i], top = mob ? (i ? .13 : .30) : .13, x0 = i && !mob ? 336 + parseFloat(getComputedStyle(panel).left) + 40 : mob ? 14 : W * .034;
  const hz = (mob ? s.mat : s.fly ? .74 : s.at) * H, cap = .70, fs = Math.min((W - x0 - (mob ? 14 : W * .034)) / w * 100, (hz - top * H) * 1.12 / cap);
  el.style.fontSize = fs + 'px'; s.wx = x0; s.wy = hz - fs * cap * .94; s.fs = fs;
 });
 dirty = true;
}

let auto = calm ? 1 : 0, mx = 0, my = 0, px = 0, py = 0, cur = scrollY, setT = 0, setGoal = 0;
const film = new URLSearchParams(location.search).has('film');

function scene(i, f, y0) {                                   // рисуем сцену i, f от -TR до 1
 const s = SC[i], fl = s.film; if (!fl.n) return;
 const a = f < 0 ? out(1 + f / TR) : 1, b = i < SC.length - 1 ? inn((f - (1 - TR)) / TR) : 0;
 let t = clamp((f + TR) / (1 + TR)); if (!i) t = mix(.0, 1, clamp(auto * .3 + clamp(f) * .7)); if (calm) t = .5;
 const kf = t * (fl.n - 1), k = s.mix ? Math.floor(kf) : Math.round(kf); fl.want(k); const im = fl.get(k); if (!im) return; if (!seen) { seen = 1; hero.classList.add('onsea'); }
 const iw = im.width, ih = im.height;
 if (s.fly) {
  let w, x, y, r = 0;
  if (s.fly < 0) { w = mob ? W * 1.12 : Math.min(W * .74, H * 1.12); const h = w * ih / iw, c = W * (mob ? .5 : .62); x = mix(W * 1.05, c - w * .5, a) - f * W * .07 - b * W * 1.35; y = (mob ? .40 : .54) * H - h / 2 + (1 - a) * H * .22 - b * H * .32; r = mix(-.16, 0, a) + b * .22; }
  else { w = mob ? W * 1.02 : Math.min(W * .64, H * 1.06); x = mix(-w * 1.5, W * (mob ? -.02 : .29), a) + f * W * .05 + b * W * 1.1; y = (mob ? .36 : .53) * H + (1 - a) * H * .12 - Math.sin(Math.PI * b) * H * .1; r = mix(.14, 0, a) - Math.sin(Math.PI * 2 * b) * .1; }
  const h = w * ih / iw; g.save(); g.translate(x + w / 2 + px * 14, y + h / 2 + py * 8 + y0); g.rotate(r); if (s.fly > 0) for (const [qx, qy, qz, n] of [[-.02, -.62, .42, 13], [.60, -.62, .28, 26]]) { const m = fl.get((k + n) % fl.n); if (m) g.drawImage(m, w * (qx - .5 + (f - .4) * qx * .3), h * qy - h * qz * .5, w * qz, h * qz); }
  g.drawImage(im, -w / 2, -h / 2, w, h); g.restore(); return;
 }
 const hz = s.hz[mob ? 1 : 0], at = (mob ? s.mat : s.at) * H, k0 = Math.max(W * 1.035 / iw, (H * 1.02 - at) / (ih * (1 - hz))), z = k0 * (1 + .05 * clamp(f));
 const w = iw * z, h = ih * z, dy = (1 - a) * (H - at + hz * h) + b * (H - at + hz * h) + (i ? 0 : (1 - out(auto)) * H * .1);
 g.drawImage(im, (W - w) / 2 - px * W * .010, at - hz * h + dy - py * 4 + y0, w, h);
 if (s.mix && fl.m.has(k) && fl.m.has(k + 1)) { g.globalAlpha = kf - k; g.drawImage(fl.m.get(k + 1), (W - w) / 2 - px * W * .010, at - hz * h + dy - py * 4 + y0, w, h); g.globalAlpha = 1; }
}

function word(i, f, y0) {
 const el = words[i], s = SC[i], on = f > -TR && f < 1; el.style.visibility = on ? 'visible' : 'hidden'; if (!on) return;
 el.style.transform = `translate3d(${s.wx - px * 10}px,${s.wy + y0 - py * 3}px,0)`;
 const n = el.children.length, drop = H - s.wy + 40;
 for (let j = 0; j < n; j++) {
  const d = j / n * .45, a = i ? out(((f + TR * .8) / (TR * 1.5) - d) / .55) : out((auto * 1.25 - d) / .8), b = i < SC.length - 1 ? inn(((f - (1 - TR * 1.05)) / TR - d * .6) / .73) : 0;
  el.children[j].style.transform = `translate3d(0,${(1 - a + b) * drop}px,0)`;
 }
}

let label = '', act = -1, col = '';
function setLabel(t) { if (t === label) return; label = t; sl.textContent = t; }
function place(sec, k) {                                     // куда солнце встаёт в разделе
 const e = spots[k];
 if (e.dataset.x) return [W * (mob ? e.dataset.mx : e.dataset.x), H * (mob ? e.dataset.my : e.dataset.y) + (sec.getBoundingClientRect().top > 0 ? sec.getBoundingClientRect().top : Math.min(0, sec.getBoundingClientRect().bottom - H))];
 const r = e.getBoundingClientRect(); return [mob ? mobX(e, r) : r.left, r.top];
}
const mobX = (e, r) => clamp(r.left, W * .2, W * .8);

function render(sy) {
 const l = L(), J = l * SC.length, p = clamp(sy / l, 0, SC.length - .0001), i = Math.floor(p), f = p - i, over = Math.max(0, sy - J), y0 = -over;
 /* съёмка и слова */
 g.clearRect(0, 0, W, H);
 const vis = over < H; g.save(); g.beginPath(); g.rect(0, 0, W, H - over); g.clip();
 if (vis) { const nx = i + 1 < SC.length && f > 1 - TR; if (nx) { scene(i, f, y0); scene(i + 1, f - 1, y0); } else scene(i, f, y0); }
 g.restore();
 words.forEach((_, k) => word(k, vis ? p - k : -9, y0));
 wl.style.visibility = vis ? 'visible' : 'hidden';
 SC.forEach((s, k) => { if (Math.abs(k - p) < 1.6 || (k <= p + 1.6 && SC[Math.max(0, k - 1)].film.full)) s.film.load(); if (Math.abs(k + .5 - p) > 1.4 && s.film.m.size) s.film.drop(); });
 /* первый экран и панель */
 const hv = 1 - smooth(p / .34); hero.style.opacity = hv * (calm ? 1 : smooth(auto * 2.2 - 1)); hero.style.transform = `translate3d(0,${(1 - hv) * -60 + (1 - out(auto)) * 40}px,0)`; hero.style.visibility = hv ? 'visible' : 'hidden';
 const pv = smooth((p - .86) / .16), sh = panel.offsetHeight + 60;
 panel.style.visibility = pv && vis ? 'visible' : 'hidden';
 panel.style.transform = mob ? `translate3d(0,${(1 - pv) * sh + y0}px,0)` : `translate3d(${(1 - pv) * -460}px,${y0}px,0)`;
 const now = clamp(Math.floor(p + TR * .5), 1, SC.length - 1);
 if (now !== act) { act = now; arts.forEach((x, k) => x.classList.toggle('on', k === now - 1)); panel.style.backgroundColor = SC[now].c; }
 dots.forEach((d, k) => d.style.setProperty('--v', clamp((p + TR * .5 - (k + 1)) * 1.02).toFixed(3)));
 /* солнце: по небу от сцены к сцене, потом от раздела к разделу */
 const S = k => mob ? SC[k].msun : SC[k].sun, D = mob ? Math.min(W * .50, H * .26) : Math.min(H * .43, W * .29);
 let q = clamp((p - Math.round(p)) / TR + .5), a = Math.round(p); if (a < 1 || a > SC.length - 1) { q = 1; a = clamp(a, 0, SC.length - 1); }
 const A = S(a - 1 < 0 ? 0 : a - 1), B = S(a), e = smooth(q); let x = mix(A[0], B[0], e) * W, y = (mix(A[1], B[1], e) - Math.sin(Math.PI * e) * .07 * (q < 1)) * H, d = D, k = -1;
 if (!i && f < .4) y += (1 - out(auto)) * H * .5;
 if (over > 0) {
  y += y0;
  const mid = n => { const s = secs[n]; return s.offsetTop + (s.offsetHeight - H) / 2; };
  let n = 0; while (n < spots.length - 1 && sy > mid(n)) n++;
  const from = n ? mid(n - 1) : J, t = smooth((clamp((sy - from) / (mid(n) - from)) - .3) / .45);
  const P = n ? place(secs[n - 1], n - 1) : [x, y], Q = place(secs[n], n);
  const d0 = n ? D * spots[n - 1].dataset.d : D, d1 = D * spots[n].dataset.d;
  x = mix(P[0], Q[0], t); y = mix(P[1], Q[1], t); d = mix(d0, d1, t); k = t > .5 ? n : n - 1;
 }
 const last = k === spots.length - 1;
 if (last) y += smooth(setT) * H * .75;
 sun.style.setProperty('--d', D + 'px'); sun.style.transform = `translate3d(${x + px * 5 + pull[0]}px,${y + py * 3 + pull[1]}px,0) scale(${d / D})`; sunAt = [x, y, d / 2];
 sun.classList.toggle('quiet', last && setGoal > 0);
 setLabel(last ? 'Отправить заявку' : k >= 0 && secs[k].id === 'daty' ? 'Оставить заявку' : 'Выбрать дату');
 sun.dataset.to = last ? 'send' : k >= 0 && secs[k].id === 'daty' ? 'zayavka' : 'daty';
 /* ролик в телефоне */
 const v = secs[0], vt = (sy - v.offsetTop) / (v.offsetHeight - H);
 if (vt > -1.6 && vt < 1.6) { dive.load(); if (dive.n) { const c = Math.round(clamp((vt + .12) / 1.1) * (dive.n - 1)); dive.want(c); const im = dive.get(c); if (im && im !== dc.im) { dc.im = im; dg.drawImage(im, 0, 0, 608, 1080); } } if (!mob && !calm) $('#phone').style.transform = `perspective(1400px) rotateY(${(clamp(vt, -.5, 1) - .5) * -9}deg) rotateZ(${(clamp(vt, -.5, 1) - .5) * 3}deg)`; }
 else if (dive.m.size) dive.drop();
}
let pull = [0, 0], sunAt = [0, 0, 1], last = 0, lastY = scrollY, moved = 0;
function tick(t) {
 const dt = Math.min(.05, (t - last) / 1000 || .016); last = t; const k = 1 - Math.exp(-dt * 9);
 const a0 = auto, c0 = cur, s0 = setT, p0 = px;
 if (SC[0].film.b.length > 8 || auto) auto = Math.min(1, auto + dt / 2.4);
 cur = calm ? scrollY : Math.abs(scrollY - cur) < .3 ? scrollY : mix(cur, scrollY, k);
 px = mix(px, mx, k * .5); py = mix(py, my, k * .5); setT = calm ? setGoal : clamp(setT + Math.sign(setGoal - setT) * dt / 2.6);
 if (dirty || auto !== a0 || cur !== c0 || setT !== s0 || Math.abs(px - p0) > .0008) { dirty = false; render(cur); }
 requestAnimationFrame(tick);
}
size(); addEventListener('resize', () => { if (innerWidth !== W || Math.abs(innerHeight - H) > 120 || !mob) size(); });
document.fonts && document.fonts.ready.then(size);
SC[0].film.load();
if (film) { let last = 0; window.shot = (sy, au = 1, st = 0) => { auto = au; setT = st; scrollTo(0, sy); cur = sy; render(sy); };
 window.ready = async (sy, au, st) => { for (let n = 0; n < 60; n++) { shot(sy, au, st); await new Promise(r => setTimeout(r, 12)); if ([...SC.map(s => s.film), dive].every(f => !f.wait.size)) break; } shot(sy, au, st); }; SC.forEach(s => s.film.load()); dive.load(); window.films = () => SC.every(s => s.film.full) && dive.full; }
else requestAnimationFrame(tick);
if (matchMedia('(hover:hover)').matches && !calm) addEventListener('pointermove', e => { mx = e.clientX / W * 2 - 1; my = e.clientY / H * 2 - 1; });
addEventListener('scroll', () => { const y = scrollY; bar.classList.toggle('solid', y > L() * SC.length + H * .5); bar.classList.toggle('hide', y > lastY && y > L() * SC.length + H * .4); if (Math.abs(y - lastY) > 6 || y < lastY) lastY = y; }, { passive: true });

/* Переходы */
const jump = y => scrollTo({ top: y, behavior: calm ? 'auto' : 'smooth' });
const toId = id => { const e = document.getElementById(id); jump(e.getBoundingClientRect().top + scrollY - (id === 'zayavka' ? 0 : mob ? 10 : 0)); };
$('#dots').addEventListener('click', e => { const b = e.target.closest('button'); if (b) jump((+b.dataset.i + .3) * L()); });
$$('.bar nav a').forEach(a => a.addEventListener('click', e => { e.preventDefault(); a.dataset.go ? jump(1.3 * L()) : toId(a.hash.slice(1)); }));
$('.logo').addEventListener('click', e => { e.preventDefault(); jump(0); });
sun.addEventListener('click', () => sun.dataset.to === 'send' ? $('#form').requestSubmit() : toId(sun.dataset.to));

/* Сумма */
const val = () => [1990 + ($('#solo').checked ? 390 : 0), +$('#i1').value, +$('#i2').value, +$('#i3').value];
let shown = 0, raf = 0;
function calc() {
 const v = val(), t = v.reduce((a, b) => a + b);
 v.forEach((x, i) => { $('#v' + i).textContent = eur(x); $('#stack').children[i].style.flexGrow = x; });
 $$('.calc input[type=range]').forEach(e => e.style.setProperty('--v', (e.value - e.min) / (e.max - e.min) * 100 + '%'));
 $('#per').textContent = 'на человека, это ' + eur(Math.round(t / 12)) + ' в день';
 const from = shown || t, t0 = performance.now(); cancelAnimationFrame(raf);
 const step = n => { const k = calm || film ? 1 : clamp((n - t0) / 350); shown = Math.round(mix(from, t, out(k))); $('#total').textContent = eur(shown); if (k < 1) raf = requestAnimationFrame(step); }; step(t0 + (from === t ? 999 : 0));
 return t;
}
$$('.calc input').forEach(e => e.addEventListener('input', calc)); calc();

/* Даты и заявка */
const DATES = [['14–25 февраля', 5], ['14–25 марта', 2], ['11–22 апреля', 0]];
$('#dl').innerHTML = DATES.map(([d, b], i) => `<button type="button" class="d up" style="--i:${i}" data-d="${i}" aria-pressed="false"><strong>${d}</strong><span class="seats" aria-hidden="true">${Array.from({ length: 9 }, (_, k) => `<i class="${k < b ? 'x' : ''}"></i>`).join('')}</span><em>${9 - b === 9 ? 'свободны все 9' : 'свободно ' + (9 - b)}</em></button>`).join('');
$('#fd').innerHTML = DATES.map(([d], i) => `<label><input type="radio" name="d" value="${i}" ${i ? '' : 'checked'}><span>${d}</span></label>`).join('');
const press = n => $$('.d').forEach((x, i) => x.setAttribute('aria-pressed', i === n));
$('#dl').addEventListener('click', e => { const b = e.target.closest('.d'); if (!b) return; press(+b.dataset.d); $$('[name=d]')[b.dataset.d].checked = true; });
const form = $('#form');
form.addEventListener('submit', e => {
 e.preventDefault(); if (setGoal) return; const v = $('#tg').value.trim();
 if (!/^(@?[a-z]\w{4,}|\+?[\d\s()-]{9,})$/i.test(v)) { $('#err').textContent = 'Напишите @username латиницей или номер телефона'; $('#tg').focus(); return; }
 $('#msg').innerHTML = `<b>Новая заявка: Бали, 12 дней</b><dl><dt>Дата</dt><dd>${DATES[+form.d.value][0]}</dd><dt>Едет</dt><dd>${form.w.value}</dd><dt>Бюджет</dt><dd>${eur(val().reduce((a, b) => a + b))}</dd><dt>Связь</dt><dd id="who"></dd></dl>`;
 $('#who').textContent = v; form.classList.add('sent'); setGoal = 1; dirty = true; $('#done').focus({ preventScroll: true }); const r = form.getBoundingClientRect(); if (r.top < 60 && !film) jump(scrollY + r.top - 84);
});
$('#tg').addEventListener('input', () => $('#err').textContent = '');
$('#again').addEventListener('click', () => { form.classList.remove('sent'); setGoal = 0; dirty = true; });
window.tour = { get sun() { return sunAt; }, L, SC };

/* Появление */
const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('on'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -12% 0px' });
$$('.up').forEach(e => io.observe(e));
})();
