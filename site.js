// A rolagem é a câmera. O filme (WebGL) troca de plano e de ângulo; as cenas seguintes abrem em círculo, como o alvo, ou por objetos: janela, nuvem, dardo.
import { criarAlvo, RHO, PASSA } from './alvo.js?v=25';
const $ = q => document.querySelector(q), $$ = q => [...document.querySelectorAll(q)], raiz = document.documentElement;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t, rampa = (v, a, b) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); }, pico = t => Math.sin(clamp(t) * Math.PI);
const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches; raiz.classList.add(calmo ? 'calmo' : 'luz');

// ---------- cada palavra dos títulos se move sozinha
for (const e of $$('.fala h2,#provas blockquote')) { let i = 0; e.innerHTML = e.innerHTML.trim().split(/\s+/).map(p => `<span class="pal" style="--i:${i++}">${p}</span>`).join(' '); }
const roteiro = q => $$(q + ' .fala').map(e => ({ e, de: +e.dataset.de, ate: +e.dataset.ate }));
const mostra = (l, v) => { for (const f of l) { const on = v >= f.de && v < f.ate, foi = v >= f.ate; if (f.on !== on) { f.on = on; f.e.classList.toggle('on', on); } if (f.foi !== foi) { f.foi = foi; f.e.classList.toggle('foi', foi); } } };

// ---------- os planos do filme. cor: 0 amarela, 1 preta, 2 vermelha. x: onde fica o objeto. de/ate: giro (y, x, z) e aproximação da câmera
const PLANOS = [
  { img: 'roda', cor: 0, camada: 0, f: [.502, .5], S: 1.18, ro: .325, obj: 1, x: .7, de: [0, 0, 0, 1], ate: [0, 0, .07, 1.14] },
  { img: 'roda_b', cor: 0, camada: 0, foco: .5, x: 0, de: [.30, .10, -.22, 1.3], ate: [-.16, -.06, .12, 1.04] },
  { img: 'etiquetas', cor: 1, camada: 1, f: [.5, .505], S: 1.12, ro: .315, x: .3, de: [.62, .05, -.05, 1.12], ate: [-.34, -.06, .06, 1.3] },
  { img: 'etiquetas_b', cor: 1, camada: 1, foco: .62, x: 0, de: [-.24, .26, .16, 1.42], ate: [.16, -.10, -.08, 1.1] },
  { img: 'cadeiras', cor: 0, camada: 2, f: [.499, .49], S: 1, ro: .40, x: .7, de: [.12, .74, .75, 1.3], ate: [0, 0, -.18, 1.02] },
  { img: 'cadeiras_b', cor: 0, camada: 2, foco: .69, x: 0, de: [.34, .04, .10, 1.32], ate: [-.16, 0, -.04, 1.08] },
  { img: 'bussola_b', cor: 1, camada: 3, foco: .66, x: 0, de: [-.24, .20, -.20, 1.36], ate: [.12, -.05, .07, 1.08] },
  { img: 'bussola', cor: 1, camada: 3, f: [.5, .5], S: 1.1, ro: .37, obj: 2, x: .3, de: [.30, .62, -.7, 1.4], ate: [0, 0, 0, 1.02] },
  { img: 'poltrona', cor: 2, camada: 4, f: [.5, .585], S: 1.34, ro: .33, x: .7, de: [.06, 0, 0, 1.45], ate: [-.20, 0, .02, 1] },
  { img: 'poltrona_b', cor: 2, camada: 4, foco: .74, x: 0, de: [.32, .03, .07, 1.3], ate: [-.12, 0, -.03, 1.06] },
];
// passagens: meio, meia duração, tipo, direção
const CORTES = [[1.75, .22, 'mergulho'], [2.61, .16, 'chicote', [1, 0]], [3.41, .2, 'etiqueta'], [4.25, .17, 'tombo'], [5.06, .17, 'giro'], [5.9, .17, 'chicote', [0, 1]], [6.7, .17, 'puxa'], [7.64, .32, 'agulha'], [8.76, .17, 'chicote', [-1, 0]]];
const APAGA = [10.76, 11.04], ACENDE = [11.06, 11.36], FIM = 12.3, PISCA = [1, .15, .8, .05, .45, 0], pisca = t => PISCA[Math.min(5, Math.floor(clamp(t) * 5.999))];

const filme = $('#filme'), telaFilme = $('#filme .tela'), casal = $('#casal'), foto = $('#casal img'), h1 = $('h1'), fraseTitulo = $('#titulo p'), topo = $('#topo'), faixas = $('#faixas'), nomes = $$('#faixas li'), anelzinho = $$('#faixas circle'), falas = roteiro('#filme');
let W = 1, H = 1, emPe = false, O = { x: 0, y: 0, r: 1 }, alvo = null, palcoW = 1; filme.style.height = (FIM + 2) * 100 + 'vh';
function medidas() {
  W = telaFilme.clientWidth; H = telaFilme.clientHeight; emPe = W <= H; h1.style.transform = telaFilme.style.transform = 'none'; const asp = W / H;
  const t = telaFilme.getBoundingClientRect(), o = $('h1 .o').getBoundingClientRect(); O = { x: (o.left - t.left + o.width / 2) / H, y: (o.top - t.top + o.height / 2) / H, r: o.width / 2 / H };
  PLANOS.forEach((p, i) => { p.i = i; p.lado = emPe ? 2 : p.x === .3 ? 1 : -1;
    if (p.S) { p.c = emPe ? [asp / 2, .345] : [asp * p.x, .5]; p.f4 = [...p.f, emPe ? .43 * asp / p.ro : p.S, 1]; }
    else { p.c = [asp / 2, emPe ? .37 : .5]; p.f4 = [emPe ? p.foco : .5, .5, emPe ? .84 : Math.max(1, asp / 1.7917) * 1.14, 1]; } });
  palcoW = $('.palco').offsetWidth; alvo?.mede();
}

const mao = { x: 0, y: 0, vx: 0, vy: 0 }; if (!calmo) addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { mao.x = e.clientX / innerWidth - .5; mao.y = e.clientY / innerHeight - .5; } }, { passive: true });
const est = { r: new Float32Array(5), T: 0, solto: 0, aneis: 1, t: 0, luz: 1, agulha: 0, giro: 0, x: 0, y: 0, dir: [1, 0], borra: [0, 0, 0, 0], tipo: 0, a: null, b: null };
let abriu = calmo ? 1 : 0, V = 0, yAntes = scrollY;

// a câmera de um plano: posição ao longo da vida dele, mão tremendo e o olhar do mouse
function camera(p, s) {
  const de = p.i ? CORTES[p.i - 1][0] - CORTES[p.i - 1][1] : .3, ate = p.i < CORTES.length ? CORTES[p.i][0] + CORTES[p.i][1] : 11, u = calmo ? 1 : clamp((s - de) / (ate - de)), T = est.T, v = calmo ? 0 : 1, plano = p.i ? 1 : .35;
  return { i: p.i, c: p.c, f: p.f4, lado: p.lado, m: [0, 0, p.cor, p.obj || 0], g: p.de.map((d, k) => mix(d, p.ate[k], u) + v * plano * [.022 * Math.sin(T * .9) + mao.vx * .22, .016 * Math.sin(T * 1.2 + 1) + mao.vy * .16, .010 * Math.sin(T * .7 + 2), .012 * Math.sin(T * .5)][k]) };
}
function cena(s, dt) {
  const v = calmo ? 0 : 1, e0 = calmo ? +(s > .6) : rampa(s, .05, 1), asp = W / H; est.T += v * dt; est.giro += v * dt * (.9 + Math.min(Math.abs(V), 4) * 2.4);
  mao.vx += (mao.x - mao.vx) * Math.min(1, dt * 4); mao.vy += (mao.y - mao.vy) * Math.min(1, dt * 4);
  // que plano está na tela, e se há passagem em andamento
  let i = 0; while (i < CORTES.length && s > CORTES[i][0] + (calmo ? 0 : CORTES[i][1])) i++; const corte = CORTES[i], t = !calmo && corte ? clamp((s - corte[0] + corte[1]) / (2 * corte[1])) : 0, a = camera(PLANOS[i], s), passa = t > 0 && t < 1, b = passa ? camera(PLANOS[i + 1], s) : null, k = rampa(t, 0, 1), m = pico(t);
  est.a = a; est.b = b; est.t = t; est.borra = [0, 0, Math.min(.35, Math.abs(V) * .07), 0]; est.aneis = i ? 0 : 1 - rampa(t, .1, .4);
  if (passa) {
    const [, , tipo, dir] = corte; est.tipo = PASSA[tipo] ?? PASSA.corte; est.dir = dir || [1, 0];
    if (tipo === 'mergulho') { a.g[3] *= Math.exp(t * 2.3); b.g[3] *= mix(.6, 1, k); est.borra[2] = .6 * m; }
    if (tipo === 'chicote') { for (const [q, z] of [[a, k], [b, k - 1]]) { q.m[0] = dir[0] * z * .9; q.m[1] = dir[1] * z * .7; } est.borra = [dir[0] * .7 * m, dir[1] * .5 * m, 0, 0]; }
    if (tipo === 'etiqueta') { a.g[0] -= .4 * k; b.g[0] += .4 * (1 - k); }
    if (tipo === 'tombo') { a.g[1] -= 1.15 * t * t; b.g[1] += .7 * (1 - k); a.m[1] = -.5 * t * t; est.borra = [0, .5 * m, 0, 0]; }
    if (tipo === 'giro') { a.g[2] += 1.9 * t * t; a.g[3] *= 1 + .9 * t * t; b.g[2] -= 1.9 * (1 - t) ** 2; b.g[3] *= 1 + .9 * (1 - t) ** 2; est.borra = [0, 0, .2 * m, .8 * m]; }
    if (tipo === 'puxa') { a.g[3] *= mix(1, .55, t * t); b.g[3] *= mix(3, 1, k); est.borra = [0, 0, .7 * m, 0]; }
  }
  est.agulha = i < 2 ? est.giro : v * (1.3 * Math.sin(est.T * 1.1) + .8 * Math.sin(est.T * 2.7 + 1)) * (1 - rampa(s, 7, 7.3)) - (passa && corte[2] === 'agulha' ? t * 6.28318 : 0);

  // o "O": do título até engolir a tela; o miolo do alvo fica no eixo da roda
  const cobre = Math.hypot(asp, 1) * 1.15, hub = (emPe ? .03 : .045) * a.g[3], pl = PLANOS[0];
  for (let j = 0; j < 5; j++) { const nasce = calmo ? 1 : rampa(abriu, .13 * (4 - j), .13 * (4 - j) + .42), pulso = 1 + v * (j ? .045 : 0) * Math.sin(est.T * 3.2 - j * .9); est.r[j] = e0 >= 1 && !j ? 9 : Math.exp(mix(Math.log(O.r * RHO[j]), Math.log(j ? hub * RHO[j] / RHO[1] : cobre), e0)) * nasce * pulso; }
  const cc = calmo ? e0 : 1 - (1 - e0) ** 2; est.x = mix(O.x, pl.c[0], cc); est.y = mix(O.y, pl.c[1], cc); est.solto = rampa(e0, .02, .3); if (!i && !calmo) a.c = [est.x, est.y]; if (e0 < 1 && !i) a.g[3] *= mix(.5, 1, e0);
  const z = Math.exp(mix(Math.log(O.r), Math.log(cobre), e0)) / O.r; h1.style.visibility = z > 5 || calmo && e0 ? 'hidden' : ''; if (v) { h1.style.transform = e0 ? `translate(${(est.x - O.x) * H}px,${(est.y - O.y) * H}px) scale(${z})` : 'none'; h1.style.opacity = 1 - rampa(z, 1.6, 4); }
  fraseTitulo.style.opacity = e0 ? 1 - rampa(e0, .01, .12) : '';

  // a sala vermelha apaga; quando a luz volta, são os dois
  const fim = s > 11.05; est.luz = calmo ? +!fim : s < APAGA[0] ? 1 : pisca((s - APAGA[0]) / (APAGA[1] - APAGA[0])); casal.classList.toggle('fim', fim); casal.style.visibility = fim || e0 < 1 ? '' : 'hidden';
  casal.style.opacity = fim && !calmo ? 1 - pisca((s - ACENDE[0]) / (ACENDE[1] - ACENDE[0])) : 1; foto.style.transform = calmo ? 'none' : fim ? `scale(${mix(1.3, 1.08, rampa(s, 11, 12)).toFixed(4)}) rotate(${mix(-2.4, 0, rampa(s, 11, 12)).toFixed(3)}deg)` : `scale(${(1.03 + .3 * e0 + .012 * Math.sin(est.T * .5)).toFixed(4)})`;

  mostra(falas, !calmo && abriuProxima(0) ? 100 : s); const P = PLANOS[t > .5 ? i + 1 : i], clara = P.cor === 0; faixas.classList.toggle('on', s > .85 && s < 10.7); faixas.classList.toggle('claro', clara);
  if (P.camada !== cena.n) { cena.n = P.camada; [...nomes, ...anelzinho].forEach((l, q) => l.classList.toggle('aqui', q % 5 === P.camada)); }
  if (!alvo && raiz.classList.contains('sem3d')) { const f = e0 < 1 || fim ? '' : `linear-gradient(${emPe ? 0 : P.x === .3 ? 270 : 90}deg,${['#fd0', '#000', '#2a0305'][P.cor]} 34%,transparent 66%),#000 url(arte/${P.img}.webp) ${emPe ? '60%' : '50%'} 50%/cover`; if (cena.f !== f) telaFilme.style.background = cena.f = f; }
  return e0 > .85 && s < 11 && clara;
}

// ---------- as outras cenas. passa(e): como a cena entra. faz(p, e): o que se move dentro dela
if (Date.now() > Date.parse($('#evento').dataset.ate)) $('#evento').remove();
const n1 = v => v.toFixed(1), n4 = v => v.toFixed(4);
const cam = (el, { z = 1.2, x = 0, y = 0, rx = 0, ry = 0, rz = 0, sx = 1 }) => { el.style.transform = `perspective(1400px) translate3d(${n1(x)}px,${n1(y)}px,0) rotateX(${n4(rx + mao.vy * 5)}deg) rotateY(${n4(ry - mao.vx * 7)}deg) rotateZ(${n4(rz)}deg) scale(${n4(z * sx)},${n4(z)})`; };
// arrasto de câmera: a nova imagem entra com a beira esfumada, sem linha reta
const pena = (el, t, ang) => { el.style.visibility = t > 0 ? '' : 'hidden'; const m = t > 0 && t < 1 ? `linear-gradient(${ang}deg,#000 ${n1(t * 155 - 55)}%,transparent ${n1(t * 155)}%)` : 'none'; el.style.maskImage = el.style.webkitMaskImage = m; };
const some = (el, o) => { el.style.opacity = n4(o); el.style.visibility = o > 0 ? '' : 'hidden'; };
// visível se escreve '': quem está dentro segue a cena. 'visible' furaria uma cena escondida
const dilui = (el, o) => { el.style.opacity = n4(o); }, some0 = el => { el.style.opacity = 0; el.style.visibility = ''; el.style.pointerEvents = 'none'; };
const camadas = q => $$(q + ' .camada').map(c => ({ c, img: c.firstElementChild })), dupla = camadas('#dupla'), provas = camadas('#provas'), evento = camadas('#evento');
const bola = $('.bola'), fotosBola = $$('.bola img'), ponto = $('.ponto'), volante = $('.volante'), janela = $('.janela'), nuvens = $$('.nuvem'), palco = $('.palco'), dardo = $('.dardo'), aneis = $$('#grande [data-faixa]'), grande = $('#grande'); let faixaDardo = 4;
// círculo do alvo: recorta o que abre e desenha o aro na beira
const aro = $('#aro'), [aroA, aroB] = aro.children, CORES = { am: ['#fd0', '#000'], vm: ['#d71920', '#000'], no: ['none', 'none'] }; let aroUsado = false;
function iris(e, t, x, y, cor = 'am', de = H * .012) {
  e.style.visibility = t > 0 ? '' : 'hidden'; if (t <= 0 || t >= 1) { e.style.clipPath = 'none'; return; }
  const R = Math.hypot(Math.max(x, W - x), Math.max(y, H - y)) * 1.12, r = Math.exp(mix(Math.log(de), Math.log(R), t)), w = r * .07 + 2; e.style.clipPath = `circle(${n1(r)}px at ${n1(x)}px ${n1(y)}px)`; aroUsado = true;
  [[aroA, r + w * .5 - .5, w], [aroB, r + w * 1.35, w * .75]].forEach(([c, raio, largura], i) => { c.setAttribute('cx', n1(x)); c.setAttribute('cy', n1(y)); c.setAttribute('r', n1(raio)); c.setAttribute('stroke-width', n1(largura)); c.setAttribute('stroke', CORES[cor][i]); });
}
const mergulha = (fundo, e, x, y) => { fundo.style.transformOrigin = `${n1(x)}px ${n1(y)}px`; fundo.style.transform = `scale(${n4(1 + .35 * e * e)})`; };
// a bola do caminho rola de um lado para o outro
const B = { x: 0, y: 0, r: 1 };
function rola(p) {
  const lado = rampa(p, .37, .45) - rampa(p, .57, .65) + rampa(p, .77, .85); B.r = emPe ? Math.min(W * .4, H * .235) : Math.min(H * .41, W * .27);
  B.x = emPe ? W * mix(.56, .44, lado) : W * mix(.715, .285, lado); B.y = H * (emPe ? .335 : .52) - Math.abs(Math.sin(lado * Math.PI)) * H * .07; return lado;
}
const V0 = () => emPe ? { x: W * .5, y: H * .3, r: Math.min(W * .46, H * .25) } : { x: W * .745, y: H * .5, r: Math.min(H * .47, W * .255) };
const giraVolante = (v, g, z) => { volante.style.width = volante.style.height = n1(v.r * 2) + 'px'; volante.style.transform = `translate(${n1(v.x - v.r)}px,${n1(v.y - v.r)}px) rotate(${n1(g)}deg) scale(${n4(z)})`; };
// onde o dardo acerta em cada faixa: raio e ângulo, em unidades do alvo
const ACERTO = [[100, 100], [79, 105], [57, 110], [36, 118], [15, 88]], pontoDardo = i => { const [r, g] = ACERTO[i], k = palcoW / 226; return [Math.cos(g * Math.PI / 180) * r * k, Math.sin(g * Math.PI / 180) * r * k]; };

const CENAS = [
  { id: 'dupla', // a câmera avança até o Carlos
    passa(e, tela, fundo) { fundo.style.transformOrigin = emPe ? '30% 20%' : '43% 25%'; fundo.style.transform = `scale(${n4(1 + 2.4 * e * e)}) rotate(${n1(-5 * e)}deg)`; dilui(tela, rampa(e, .45, .82)); },
    faz(p, e) { const t = rampa(p, .4, .57), m = pico(t); some(dupla[0].c, t < 1 ? 1 : 0); cam(dupla[0].img, { z: mix(1.9, 1.16, rampa(e, .4, 1)), ry: mix(-7, 6, clamp(p / .5)), rz: mix(1.2, -1, clamp(p / .5)), x: -W * .55 * t, sx: 1 + .5 * m }); pena(dupla[1].c, t, 270); cam(dupla[1].img, { z: 1.2, ry: mix(9, -6, rampa(p, .4, 1)), rz: mix(-1.5, 1, p), x: W * .4 * (1 - t), sx: 1 + .5 * m }); } },
  { id: 'caminho', claro: true, // o alvo cinza da velha economia ganha cor e sai rolando
    passa(e, tela, fundo) { iris(tela, e, B.x, B.y, 'vm'); mergulha(fundo, e, B.x, B.y); },
    faz(p, e) {
      const lado = rola(p), z = mix(.4, 1, rampa(e, .2, 1)) * (1 + .02 * Math.sin(est.T * 2)), a = lado * Math.PI * 2.2 + p * 9 + est.T * .5; bola.style.setProperty('--r', n1(B.r)); bola.style.transform = `translate(${n1(B.x)}px,${n1(B.y)}px) scale(${n4(z)})`; bola.style.filter = p < .1 ? `grayscale(${n4(1 - rampa(p, .02, .1))})` : 'none';
      ponto.style.transform = `translate(${n1(Math.cos(a) * B.r * .905)}px,${n1(Math.sin(a) * B.r * .905)}px)`;
      fotosBola.forEach((f, i) => { const q = rampa(p, [.14, .37, .57, .77][i], [.23, .46, .66, .86][i]); f.style.visibility = q ? '' : 'hidden'; f.style.clipPath = `circle(${(q * 50).toFixed(2)}%)`; f.style.transform = `scale(${n4(mix(.8, 1, q))})`; f.style.objectPosition = `${n1(50 + 14 * Math.sin(p * 7 + i))}% 50%`; }); } },
  { id: 'time', claro: true, // o amarelo nasce no centro da bola e cresce até virar a tela
    passa(e, tela, fundo) { iris(tela, e, B.x, B.y, 'no', B.r * .05); mergulha(fundo, e, B.x, B.y); },
    faz(p, e) { const t = rampa(e, .45, 1); giraVolante(V0(), -140 * (1 - t) + p * 560 + 7 * Math.sin(est.T * 1.4) + V * 10, t * (1 + p * .06)); } },
  { id: 'provas', // do miolo do volante para a sala cheia; cada voz abre outra foto
    passa(e, tela, fundo) { const v = V0(); iris(tela, e, v.x, v.y, 'am'); mergulha(fundo, e, v.x, v.y); },
    faz(p) { const onde = emPe ? [[.5, .3], [.3, .25], [.7, .3]] : [[.7, .45], [.78, .3], [.66, .6]]; provas.forEach(({ c, img }, i) => { if (i) iris(c, rampa(p, [0, .35, .57][i], [0, .47, .69][i]), W * onde[i][0], H * onde[i][1], ['am', 'vm', 'am'][i]); cam(img, { z: 1.14 + .2 * (p * 3 + 1 - i) / 3, x: Math.sin(p * 5 + i * 2) * W * .025, ry: 4 * Math.sin(p * 4 + i) }); }); } },
  { id: 'evento', // da plateia para dentro do avião
    passa(e, tela, fundo) { const t = rampa(e, .1, .95); pena(tela, t, 270); fundo.style.transform = `translateX(${n1(-W * .35 * t)}px) scale(${n4(1 + .3 * pico(t))},1)`; },
    faz(p, e) {
      const j = rampa(p, .0, .22), n = clamp((p - .4) / .27), T = est.T; janela.style.visibility = j < 1 ? '' : 'hidden'; janela.style.opacity = n4(1 - rampa(j, .8, 1)); janela.style.transform = `translate(${n1(mix(W * .12, 0, e) + 5 * Math.sin(T * 1.7))}px,${n1(5 * Math.sin(T * 2.3))}px) rotate(${n4(.5 * Math.sin(T * .8))}deg) scale(${n4(1.06 * Math.exp(j * j * 2.1))})`;
      const inclina = 11 * pico(n); cam(evento[0].img, { z: mix(1.12, 1.34, p / .5), rz: -inclina + .6 * Math.sin(T * .6), ry: mix(-5, 5, p / .5) }); some(evento[1].c, rampa(n, .42, .56)); cam(evento[1].img, { z: mix(1.55, 1.16, rampa(p, .5, 1)), rz: inclina, ry: mix(6, -4, rampa(p, .5, 1)), y: H * .05 * (1 - p) });
      nuvens.forEach((q, i) => { const t = clamp(n * 1.25 - i * .12); q.style.visibility = t > 0 && t < 1 ? '' : 'hidden'; q.style.transform = `translate(${n1(mix(W * 1.25, -W * 1.75, t))}px,${n1(H * [-.35, .1, -.1][i])}px) rotate(${[0, 180, 8][i]}deg) scale(${[1.5, 1.35, 1.7][i]})`; }); } },
  { id: 'alvo', ultima: true, // o alvo gira até ficar de frente e o dardo acerta
    passa(e, tela, fundo) { dilui(tela, rampa(e, 0, .35)); fundo.style.transform = `scale(${n4(1 + .3 * e)})`; },
    faz(p, e) { const t = rampa(e, .15, .72), f = clamp((e - .56) / .3), voa = f * f; palco.style.transform = `perspective(1400px) rotateY(${n1(mix(-82, 0, t))}deg) rotateX(${n1(mix(28, 0, t))}deg) rotateZ(${n1(mix(40, 0, t))}deg) scale(${n4(mix(.2, 1, t))})`; dardo.style.visibility = f > 0 ? '' : 'hidden'; const [x, y] = pontoDardo(faixaDardo), pousou = f >= 1; palco.classList.toggle('bateu', pousou);
      dardo.style.transform = `translate(${n1(x + (1 - voa) * W * .8)}px,${n1(y + (1 - voa) * H * .55)}px) rotate(${n1(mix(14, -24, voa))}deg) scale(${n4(mix(4.5, 1, voa))})`; } },
].filter(c => $('#' + c.id)).map((c, i) => { const e = $('#' + c.id); e.style.zIndex = 2 + i; return { ...c, e, z: 2 + i, tela: e.querySelector('.tela'), falas: roteiro('#' + c.id) }; });

// a próxima cena já começou a entrar? então a fala atual sai
const abriuProxima = i => CENAS[i]?.roda > .03;
function cenas() {
  let tom = null, fundo = telaFilme;
  for (const c of CENAS) {
    const { roda } = c; if (roda <= 0) { some0(c.tela); if (fundo.style.transform !== 'none') fundo.style.transform = 'none'; break; } if (roda > c.alt) { some0(c.tela); fundo = c.tela; tom = null; continue; }
    const e = clamp(roda), p = c.ultima ? 0 : clamp((roda - 1) / (c.alt - 3)), s = c.tela.style; s.opacity = 1; s.visibility = s.pointerEvents = ''; s.clipPath = s.maskImage = s.webkitMaskImage = 'none'; s.transform = 'none';
    c.faz(p, e); if (e < 1) c.passa(e, c.tela, fundo); else some0(fundo); mostra(c.falas, e < .72 ? -1 : abriuProxima(CENAS.indexOf(c) + 1) ? 100 : p);
    if (e > (c.limiar ?? .55)) tom = !!c.claro; fundo = c.tela;
  }
  return tom;
}

let antes = performance.now();
function quadro(agora) {
  requestAnimationFrame(quadro); if (document.hidden) return; const ms = agora - antes, dt = clamp(ms / 1000, .001, .05); antes = agora; if (abriu < 1 && alvo) abriu = scrollY > 40 ? 1 : Math.min(1, abriu + Math.min(ms, 120) / 1250);
  V += ((scrollY - yAntes) / innerHeight / Math.max(dt, .008) - V) * Math.min(1, dt * 10); yAntes = scrollY; aroUsado = false;
  // todas as leituras primeiro, depois só escrita: ler no meio faz o Safari recomeçar as transições a cada quadro
  const roda = -filme.getBoundingClientRect().top / innerHeight, noFilme = roda < FIM + 1; let claro = false; for (const c of CENAS) { const b = c.e.getBoundingClientRect(); c.roda = -b.top / innerHeight; c.alt = b.height / innerHeight; } telaFilme.style.opacity = 1; telaFilme.style.pointerEvents = '';
  if (noFilme) { claro = cena(clamp(roda, 0, FIM + 1), dt); if (alvo && roda < 11.1) { alvo.desenha(est); alvo.ritmo(ms); } } else { est.T += dt; mao.vx += (mao.x - mao.vx) * Math.min(1, dt * 4); mao.vy += (mao.y - mao.vy) * Math.min(1, dt * 4); }
  if (calmo) { const t = $('#time').getBoundingClientRect(); claro = noFilme ? claro : t.top < 46 && t.bottom > 46; } else claro = cenas() ?? claro;
  aro.style.visibility = aroUsado ? '' : 'hidden'; topo.classList.toggle('claro', claro);
}

// quem navega pelo teclado: a rolagem vai até a fala do link em foco
const vaiCena = (c, p) => { const h = c.e.offsetHeight / innerHeight; scrollTo({ top: c.e.offsetTop + (1 + (c.ultima ? 0 : p * (h - 3))) * innerHeight, behavior: 'instant' }); };
if (!calmo) document.addEventListener('focusin', ev => { const f = ev.target.closest('.cena .fala'), c = f && CENAS.find(c => c.e.contains(f)); if (ev.target.closest('#alvo .tela') && +$('#alvo .tela').style.opacity < 1) return vaiCena(CENAS.at(-1), 0); if (!c || f.classList.contains('on')) return; const q = c.falas.find(x => x.e === f); vaiCena(c, (q.de + Math.min(q.ate, 1)) / 2); });

// ---------- o alvo final: escolher a faixa move o dardo e escreve a mensagem
// ponytail: qual programa combina com cada faixa é leitura nossa das páginas da Targo; confirmar com eles
const CAMADAS = [
  ['Lucro', 'no lucro', 'Comece pelo Workshop da Nova Economia: seis horas para parar de brigar por preço e aprender a vender valor.', 'o Workshop da Nova Economia'],
  ['Clientes', 'no atendimento aos clientes', 'Comece pela Escola de Encantamento e Vendas: o cliente volta quando o time inteiro sabe receber.', 'a Escola de Encantamento e Vendas'],
  ['Equipe', 'na equipe', 'Comece pela Escola de Líderes: quando os líderes decidem, você consegue até tirar férias.', 'a Escola de Líderes'],
  ['Propósito', 'no propósito', 'Comece pela mentoria de diagnóstico: Carlos e Gisele olham a sua empresa com você e mostram a direção.', 'a mentoria de diagnóstico'],
  ['Em mim', 'em mim', 'Coragem admitir. Comece pela Imersão NovaMente: dois dias para o negócio e para a cabeça de quem toca o negócio.', 'a Imersão NovaMente'],
];
const campo = $('#alvo fieldset'), escolhe = i => { const [, onde, texto, programa] = CAMADAS[i]; faixaDardo = i; $('#resposta').textContent = texto; $('#contar').href = `https://wa.me/5592981281444?text=${encodeURIComponent(`Oi! Vi o site e acho que a minha empresa está travando ${onde}. Quero saber mais sobre ${programa}.`)}`; aneis.forEach((g, k) => g.classList.toggle('sim', k === i)); campo.querySelectorAll('input')[i].checked = true; };
campo.insertAdjacentHTML('beforeend', CAMADAS.map(([n], i) => `<label><input type="radio" name="camada" value="${i}"><span>${n}</span></label>`).join(''));
campo.addEventListener('change', e => escolhe(+e.target.value)); grande.addEventListener('click', e => { const g = e.target.closest('[data-faixa]'); if (g) escolhe(+g.dataset.faixa); });
$('#contar').href += `?text=${encodeURIComponent('Oi! Vi o site dos Oshiro e quero conversar.')}`;
$('.pular').addEventListener('click', e => { if (calmo) return; e.preventDefault(); vaiCena(CENAS.find(c => c.id === 'caminho'), .27); });

// ---------- partida
medidas(); new ResizeObserver(medidas).observe(telaFilme); document.fonts?.ready.then(medidas); requestAnimationFrame(quadro);
criarAlvo($('#c'), PLANOS).then(a => { alvo = a; medidas(); raiz.classList.add('com3d'); $('#c').addEventListener('webglcontextlost', () => { alvo = null; raiz.classList.replace('com3d', 'sem3d'); }); }).catch(e => { console.warn('Sem WebGL2:', e.message); abriu = 1; raiz.classList.add('sem3d'); });
// gancho de teste
window.__oshiro = { est, vai: s => scrollTo({ top: filme.offsetTop + s * innerHeight, behavior: 'instant' }), ate: (id, p = 0) => { const c = CENAS.find(c => '#' + c.id === id); calmo ? c.e.scrollIntoView() : p < 0 ? scrollTo({ top: c.e.offsetTop + (1 + p) * innerHeight, behavior: 'instant' }) : vaiCena(c, p); }, escolhe };
