# Tarefa: integrar avatar 3D "devprates" na hero do site

## Contexto
Tenho um avatar 3D estilizado feito 100% em código com Three.js (sem arquivo GLB, sem assets externos).
Ele deve ficar na seção hero do site. O código-fonte completo está no fim deste prompt.

Comportamento do avatar:
- Cabeça segue o cursor do mouse
- Respira e pisca sozinho
- Dá tchau ao carregar, a cada 9 segundos, e ao clicar ou passar o mouse
- Camiseta preta com "devprates" escrito no peito ("dev" branco, "prates" em #2ec4b6)

## Stack
- `three` (última versão estável do npm, r155 ou superior). É a única dependência obrigatória.
- `@types/three` como devDependency, só se o projeto usar TypeScript.
- Nada de react-three-fiber, drei ou loaders: o avatar é Three.js puro e não carrega modelos.

## Passos
1. Inspecione o projeto e identifique a stack (Next.js, React + Vite, Astro, Vue, HTML puro etc.), o gerenciador de pacotes e se usa TypeScript.
2. Instale `three` com o gerenciador de pacotes do projeto.
3. Crie o módulo do avatar a partir do código abaixo (ex.: `src/components/avatar/createDevpratesAvatar.js`). Se o projeto for TypeScript, converta para `.ts` com tipos.
4. Crie o componente/wrapper adequado à stack:
   - React/Next.js: componente cliente (`'use client'` no Next) que chama `createDevpratesAvatar` dentro de `useEffect` e chama `destroy()` no cleanup. No Next, garanta que nada de Three.js rode no servidor.
   - Astro/Vue/Svelte: monte no hook de montagem do cliente e destrua no de desmontagem.
   - HTML puro: `<script type="module">` importando o módulo.
5. Localize a seção hero existente e insira o avatar nela, respeitando o layout atual. Se não houver hero, me pergunte onde colocar antes de criar uma.
6. Rode o projeto, abra a página e confira o resultado com a seção "Conferência visual".

## Requisitos
- O container do avatar precisa ter altura definida (sugestão: `height: clamp(360px, 60vh, 640px)`), `position: relative` e largura fluida.
- Fundo do canvas transparente, para herdar o fundo da hero.
- Responsivo: o módulo já usa `ResizeObserver` e afasta a câmera em telas estreitas. Teste em 375px, 768px e 1440px.
- Performance: o módulo já limita o pixel ratio a 2 e pausa o loop quando o canvas sai da tela. Não remova isso.
- Acessibilidade: o canvas deve ter `role="img"` e `aria-label="Avatar 3D do devprates acenando"`. O módulo já respeita `prefers-reduced-motion`.
- Não altere proporções, cores ou posições das peças do avatar. Foram ajustadas manualmente.
- Evite dupla inicialização (React StrictMode monta duas vezes em dev): sempre chame `destroy()` no cleanup.

## Conferência visual
O resultado correto tem:
- Pele em tom marrom-claro quente, camiseta preta fosca, luz de contorno verde-água vindo de trás à esquerda
- Cabelo raspado escuro cobrindo o topo da cabeça, com degradê suave na testa, costeletas e nuca (sem borda dura)
- Bigode grosso, cavanhaque fino no queixo, sem óculos
- O braço que acena é o do lado esquerdo da tela, com o dedão apontando para a cabeça

Se a imagem ficar muito escura ou muito estourada, o problema está na intensidade das luzes
(o código multiplica por `Math.PI` para compensar a mudança de iluminação das versões novas do Three.js).
Ajuste apenas esse fator, não as cores dos materiais.

## API do módulo
```js
const avatar = createDevpratesAvatar(container, {
  autoWave: true,        // acena sozinho em intervalos
  waveInterval: 9,       // segundos entre acenos automáticos
  followWindow: true,    // true: cabeça segue o mouse na janela toda; false: só sobre o canvas
});
avatar.wave();     // dispara um aceno
avatar.destroy();  // remove listeners, libera a GPU e remove o canvas
```

## Exemplo de uso em React / Next.js
```jsx
'use client';
import { useEffect, useRef } from 'react';
import { createDevpratesAvatar } from './createDevpratesAvatar';

export default function HeroAvatar() {
  const ref = useRef(null);
  useEffect(() => {
    const avatar = createDevpratesAvatar(ref.current);
    return () => avatar.destroy();
  }, []);
  return (
    <div
      ref={ref}
      style={{ position: 'relative', width: '100%', height: 'clamp(360px, 60vh, 640px)' }}
    />
  );
}
```

## Exemplo de uso em HTML puro
```html
<div id="hero-avatar" style="position:relative;width:100%;height:clamp(360px,60vh,640px)"></div>
<script type="module">
  import { createDevpratesAvatar } from './createDevpratesAvatar.js';
  createDevpratesAvatar(document.getElementById('hero-avatar'));
</script>
```

## Código-fonte: createDevpratesAvatar.js
```js
import * as THREE from 'three';

export function createDevpratesAvatar(container, options = {}) {
  const opts = { autoWave: true, waveInterval: 9, followWindow: true, ...options };
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // As cores foram calibradas como valores lineares. Não troque por new THREE.Color(hex).
  const lin = (hex) => new THREE.Color().setHex(hex, THREE.LinearSRGBColorSpace);
  const M = (hex, o = {}) =>
    new THREE.MeshStandardMaterial({ color: lin(hex), roughness: 0.65, ...o });

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  const canvas = renderer.domElement;
  canvas.style.cssText = 'display:block;width:100%;height:100%;cursor:pointer;';
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'Avatar 3D do devprates acenando');
  container.appendChild(canvas);

  const LIGHT = Math.PI;
  scene.add(new THREE.HemisphereLight(lin(0xffffff), lin(0x444455), 0.9 * LIGHT));
  const key = new THREE.DirectionalLight(lin(0xffffff), 1.1 * LIGHT);
  key.position.set(3, 4, 5);
  scene.add(key);
  const rim = new THREE.DirectionalLight(lin(0x2ec4b6), 1.2 * LIGHT);
  rim.position.set(-4, 2, -3);
  scene.add(rim);

  const skin = M(0xc68b63);
  const hair = M(0x2b1d16, { roughness: 0.9 });
  const buzz = M(0x4a3426, { roughness: 1 });
  const shirt = M(0x161616, { roughness: 0.85 });

  function mesh(geo, mat, pos, scale, rot) {
    const m = new THREE.Mesh(geo, mat);
    if (pos) m.position.set(...pos);
    if (scale) m.scale.set(...scale);
    if (rot) m.rotation.set(...rot);
    return m;
  }
  const tube = (pts, r, mat) =>
    new THREE.Mesh(
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))),
        40, r, 12, false
      ),
      mat
    );

  const root = new THREE.Group();
  scene.add(root);

  // ---------- Corpo ----------
  const body = new THREE.Group();
  root.add(body);
  body.add(mesh(new THREE.CylinderGeometry(1.25, 1.15, 2.2, 40), shirt, [0, -2.55, 0], [1, 1, 0.62]));
  body.add(mesh(new THREE.SphereGeometry(1, 40, 24), shirt, [0, -1.55, 0], [1.32, 0.42, 0.72]));
  body.add(mesh(new THREE.TorusGeometry(0.42, 0.05, 12, 40), M(0x222222), [0, -1.3, 0.05], [1, 0.8, 1], [Math.PI / 2, 0, 0]));

  // Texto "devprates" na camiseta
  const tc = document.createElement('canvas');
  tc.width = 1024;
  tc.height = 256;
  const tx2d = tc.getContext('2d');
  tx2d.font = 'bold 150px ui-monospace, Menlo, Consolas, monospace';
  tx2d.textBaseline = 'middle';
  const w1 = tx2d.measureText('dev').width;
  const w2 = tx2d.measureText('prates').width;
  const fit = Math.min(1, 940 / (w1 + w2));
  tx2d.translate(512, 128);
  tx2d.scale(fit, fit);
  tx2d.fillStyle = '#ffffff';
  tx2d.fillText('dev', -(w1 + w2) / 2, 0);
  tx2d.fillStyle = '#2ec4b6';
  tx2d.fillText('prates', -(w1 + w2) / 2 + w1, 0);
  const shirtTex = new THREE.CanvasTexture(tc);
  shirtTex.colorSpace = THREE.SRGBColorSpace;
  shirtTex.anisotropy = 8;
  body.add(
    mesh(
      new THREE.CylinderGeometry(1.245, 1.23, 0.37, 48, 1, true, -0.6, 1.2),
      new THREE.MeshBasicMaterial({ map: shirtTex, transparent: true }),
      [0, -2.18, 0],
      [1, 1, 0.62]
    )
  );

  // ---------- Braços ----------
  function makeArm(side, thumb) {
    const arm = new THREE.Group();
    arm.position.set(side * 1.25, -1.65, 0);
    arm.add(mesh(new THREE.SphereGeometry(0.37, 24, 16), shirt));
    arm.add(mesh(new THREE.CylinderGeometry(0.37, 0.34, 0.6, 24), shirt, [0, -0.3, 0]));
    arm.add(mesh(new THREE.CylinderGeometry(0.27, 0.25, 0.5, 24), skin, [0, -0.78, 0]));
    const elbow = new THREE.Group();
    elbow.position.y = -1.0;
    arm.add(elbow);
    elbow.add(mesh(new THREE.SphereGeometry(0.25, 20, 14), skin));
    elbow.add(mesh(new THREE.CylinderGeometry(0.24, 0.19, 0.85, 24), skin, [0, -0.42, 0]));
    const hand = new THREE.Group();
    hand.position.y = -0.98;
    elbow.add(hand);
    hand.add(mesh(new THREE.SphereGeometry(0.27, 24, 16), skin, null, [1, 1.15, 0.55]));
    hand.add(mesh(new THREE.SphereGeometry(0.1, 16, 12), skin, [thumb * 0.25, 0.08, 0.03], [1, 1.5, 0.9], [0, 0, thumb * 0.6]));
    body.add(arm);
    return { arm, elbow, hand };
  }
  const armStill = makeArm(1, -1);
  const armWave = makeArm(-1, -1);

  // ---------- Pescoço e cabeça ----------
  root.add(mesh(new THREE.CylinderGeometry(0.4, 0.44, 0.7, 24), skin, [0, -1.05, -0.05]));
  const head = new THREE.Group();
  root.add(head);

  // Cabelo raspado pintado direto na textura da cabeça (linha do cabelo + degradê)
  const HW = 1024, HH = 512;
  const hc = document.createElement('canvas');
  hc.width = HW;
  hc.height = HH;
  const hctx = hc.getContext('2d');
  const img = hctx.createImageData(HW, HH);
  const line = [
    [0, 0.95], [0.07, 0.9], [0.12, 0.88], [0.17, 1.22], [0.205, 1.7],
    [0.235, 1.4], [0.25, 1.28], [0.275, 1.45], [0.32, 1.95], [0.5, 2.05],
  ];
  function hairline(d) {
    for (let i = 1; i < line.length; i++) {
      if (d <= line[i][0]) {
        const a = line[i - 1], b = line[i];
        let f = (d - a[0]) / (b[0] - a[0]);
        f = f * f * (3 - 2 * f);
        return a[1] + (b[1] - a[1]) * f;
      }
    }
    return 2.05;
  }
  const SK = [198, 139, 99], HR = [40, 27, 20];
  for (let x = 0; x < HW; x++) {
    let d = Math.abs(x / HW - 0.25);
    if (d > 0.5) d = 1 - d;
    const L = hairline(d);
    for (let y = 0; y < HH; y++) {
      const th = (y / HH) * Math.PI;
      let a = Math.max(0, Math.min(1, (L + 0.03 - th) / 0.2));
      a = a * a * (3 - 2 * a);
      a *= 0.74 + 0.14 * Math.random();
      const i = (y * HW + x) * 4;
      for (let c = 0; c < 3; c++) img.data[i + c] = SK[c] * (1 - a) + HR[c] * a;
      img.data[i + 3] = 255;
    }
  }
  hctx.putImageData(img, 0, 0);
  // Sem colorSpace de propósito: a textura é tratada como linear para casar com o material da pele.
  const headTex = new THREE.CanvasTexture(hc);
  headTex.anisotropy = 8;
  head.add(mesh(new THREE.SphereGeometry(1, 64, 48), new THREE.MeshStandardMaterial({ map: headTex, roughness: 0.7 }), null, [1, 1.1, 0.95]));

  // Queixo e orelhas
  head.add(mesh(new THREE.SphereGeometry(0.21, 32, 24), skin, [0, -0.84, 0.48], [1.25, 0.8, 0.85]));
  [-1, 1].forEach((s) => head.add(mesh(new THREE.SphereGeometry(1, 16, 12), skin, [s * 0.98, -0.02, 0], [0.12, 0.24, 0.17])));

  // Olhos e sobrancelhas
  const eyes = [];
  [-1, 1].forEach((s) => {
    const e = new THREE.Group();
    e.position.set(s * 0.35, 0.08, 0.84);
    e.add(mesh(new THREE.SphereGeometry(0.12, 20, 14), M(0xf6f1ea, { roughness: 0.3 }), null, [1, 0.7, 0.6]));
    e.add(mesh(new THREE.SphereGeometry(0.06, 16, 12), M(0x2a1a12, { roughness: 0.2 }), [0, 0, 0.06]));
    head.add(e);
    eyes.push(e);
    head.add(mesh(new THREE.BoxGeometry(0.38, 0.085, 0.08), hair, [s * 0.37, 0.33, 0.86], null, [0, s * 0.35, -s * 0.06]));
  });

  // Nariz, bigode, boca, cavanhaque
  head.add(mesh(new THREE.SphereGeometry(0.14, 20, 14), skin, [0, -0.14, 0.95], [1.15, 0.95, 1]));
  head.add(tube([[-0.4, -0.48, 0.775], [-0.22, -0.375, 0.88], [0, -0.36, 0.915], [0.22, -0.375, 0.88], [0.4, -0.48, 0.775]], 0.075, hair));
  head.add(mesh(new THREE.SphereGeometry(0.09, 16, 12), hair, [0, -0.375, 0.92], [2.2, 0.85, 0.7]));
  head.add(tube([[-0.2, -0.52, 0.815], [0, -0.57, 0.825], [0.2, -0.52, 0.815]], 0.022, M(0x6b2e2a)));
  head.add(tube([[-0.14, -0.515, 0.836], [0, -0.545, 0.846], [0.14, -0.515, 0.836]], 0.016, M(0xf5f0e8, { roughness: 0.3 })));
  head.add(mesh(new THREE.SphereGeometry(1, 16, 12), buzz, [0, -0.67, 0.75], [0.05, 0.055, 0.02]));
  head.add(tube([[-0.16, -0.91, 0.605], [0, -0.95, 0.622], [0.16, -0.91, 0.605]], 0.028, buzz));

  // ---------- Tamanho e câmera ----------
  const TAN = Math.tan(THREE.MathUtils.degToRad(16));
  function resize() {
    const w = container.clientWidth, h = container.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.position.set(0, -0.55, Math.max(7.5, 2.7 / (TAN * camera.aspect)));
    camera.lookAt(0, -0.55, 0);
    camera.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(resize);
  ro.observe(container);
  resize();

  // ---------- Interação ----------
  let targetX = 0, targetY = 0, t = 0, waveUntil = 0, w = 0;
  let nextBlink = 2, nextAuto = opts.waveInterval, lastHoverWave = -10;
  const clamp = (v) => Math.max(-1, Math.min(1, v));

  function wave() { waveUntil = t + 2.6; }

  function onMove(e) {
    const b = canvas.getBoundingClientRect();
    if (opts.followWindow) {
      targetX = clamp((e.clientX - (b.left + b.width / 2)) / (window.innerWidth / 2));
      targetY = clamp((e.clientY - (b.top + b.height / 2)) / (window.innerHeight / 2));
    } else {
      targetX = clamp(((e.clientX - b.left) / b.width) * 2 - 1);
      targetY = clamp(((e.clientY - b.top) / b.height) * 2 - 1);
    }
  }
  function onLeave() { targetX = 0; targetY = 0; }
  function onEnter() { if (t - lastHoverWave > 4) { lastHoverWave = t; wave(); } }

  const moveTarget = opts.followWindow ? window : canvas;
  moveTarget.addEventListener('pointermove', onMove);
  if (!opts.followWindow) canvas.addEventListener('pointerleave', onLeave);
  canvas.addEventListener('pointerenter', onEnter);
  canvas.addEventListener('click', wave);

  if (!reduceMotion) waveUntil = 3.2;

  // ---------- Loop ----------
  let last = performance.now();
  function tick(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    t += dt;
    const ease = (f) => 1 - Math.pow(1 - f, dt * 60);
    const idle = reduceMotion ? 0 : 1;

    if (opts.autoWave && !reduceMotion && t > nextAuto) { wave(); nextAuto = t + opts.waveInterval; }
    w += ((t < waveUntil ? 1 : 0) - w) * ease(0.09);

    armWave.arm.rotation.z = -(0.12 + (2.4 - 0.12) * w);
    armWave.elbow.rotation.z = -(0.08 + (0.74 - 0.08) * w) + Math.sin(t * 9) * 0.42 * w;
    armWave.hand.rotation.z = Math.sin(t * 9 + 0.6) * 0.25 * w;
    armStill.arm.rotation.z = 0.12 + Math.sin(t * 1.6) * 0.01 * idle;
    armStill.elbow.rotation.z = 0.08;

    head.rotation.y += (targetX * 0.55 - head.rotation.y) * ease(0.08);
    head.rotation.x += (targetY * 0.3 - head.rotation.x) * ease(0.08);
    head.rotation.z = 0.1 * w;
    head.position.y = Math.sin(t * 1.6) * 0.025 * idle;
    body.scale.y = 1 + Math.sin(t * 1.6) * 0.008 * idle;
    root.rotation.y = Math.sin(t * 0.5) * 0.05 * idle;

    let blink = 1;
    if (t > nextBlink) {
      const q = (t - nextBlink) / 0.15;
      blink = q < 1 ? Math.abs(1 - 2 * q) * 0.9 + 0.1 : 1;
      if (q >= 1) nextBlink = t + 2 + Math.random() * 3;
    }
    eyes.forEach((e) => (e.scale.y = blink));

    renderer.render(scene, camera);
  }

  // Pausa o loop quando o avatar sai da tela
  const io = new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting) { last = performance.now(); renderer.setAnimationLoop(tick); }
    else renderer.setAnimationLoop(null);
  });
  io.observe(container);

  function destroy() {
    renderer.setAnimationLoop(null);
    io.disconnect();
    ro.disconnect();
    moveTarget.removeEventListener('pointermove', onMove);
    canvas.removeEventListener('pointerleave', onLeave);
    canvas.removeEventListener('pointerenter', onEnter);
    canvas.removeEventListener('click', wave);
    scene.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        if (obj.material.map) obj.material.map.dispose();
        obj.material.dispose();
      }
    });
    renderer.dispose();
    canvas.remove();
  }

  return { wave, destroy };
}
```

## Entrega
Ao terminar, me mostre: quais arquivos criou ou alterou, como rodar o projeto para ver o resultado,
e qualquer diferença que notar em relação à "Conferência visual".