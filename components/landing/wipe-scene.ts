import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { createGovernor } from "@/components/landing/quality";
import { createSoapMaterial } from "@/components/landing/soap";

/*
 * Ouverture en 3D : un sol miroir caché sous la saleté. Le visiteur l'essuie et découvre le reflet du logo PCE.
 * Le reflet est une copie retournée de la scène, vue à travers un sol translucide (bien plus léger qu'un vrai miroir).
 */

const NIGHT = "#0b1730";
const ZONE = 11; // côté de la zone sale
const TEX = 1024;
const BRUSH = 104;
const GOAL = 50; // % essuyé à partir duquel on termine le nettoyage pour le visiteur

function makeCanvas(size: number) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  return canvas;
}

/** Tirage reproductible : la même saleté à chaque visite. */
function random(seed: number) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

function paintTiles() {
  const canvas = makeCanvas(512);
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#8fbcff";
  ctx.fillRect(0, 0, 512, 512);
  const g = ctx.createLinearGradient(0, 0, 512, 512);
  g.addColorStop(0, "#3d66b0");
  g.addColorStop(0.5, "#2a4c8c");
  g.addColorStop(1, "#22407a");
  ctx.fillStyle = g;
  ctx.fillRect(3, 3, 506, 506);
  return canvas;
}

function footprint(ctx: CanvasRenderingContext2D, x: number, y: number, angle: number, left: boolean) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(left ? -1 : 1, 1);
  ctx.beginPath();
  ctx.ellipse(0, -20, 19, 34, 0.08, 0, 7);
  ctx.ellipse(-3, 38, 14, 18, 0, 0, 7);
  ctx.clip();
  ctx.fillStyle = "rgba(36,26,16,0.85)";
  for (let i = -58; i < 60; i += 9) ctx.fillRect(-26, i, 52, 5.5);
  ctx.restore();
}

function paintGrime() {
  const canvas = makeCanvas(TEX);
  const ctx = canvas.getContext("2d")!;
  const rnd = random(1789);
  ctx.fillStyle = "rgba(122,110,94,0.93)";
  ctx.fillRect(0, 0, TEX, TEX);
  // Voile de graisse
  for (let i = 0; i < 130; i++) {
    const x = rnd() * TEX;
    const y = rnd() * TEX;
    const r = 30 + rnd() * 150;
    const dark = rnd() > 0.45;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, dark ? "rgba(58,44,28,0.5)" : "rgba(170,156,134,0.4)");
    g.addColorStop(1, dark ? "rgba(58,44,28,0)" : "rgba(170,156,134,0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // Auréoles de café
  for (let i = 0; i < 7; i++) {
    ctx.strokeStyle = "rgba(52,32,14,0.6)";
    ctx.lineWidth = 5 + rnd() * 6;
    ctx.beginPath();
    ctx.arc(rnd() * TEX, rnd() * TEX, 28 + rnd() * 34, rnd() * 6, rnd() * 6 + 5);
    ctx.stroke();
  }
  // Traces de pas : trois passages qui se croisent
  [[80, 960, 0.75], [980, 700, -1.15], [420, 1010, 0.1]].forEach(([x0, y0, angle]) => {
    for (let i = 0; i < 9; i++) {
      const side = i % 2 ? 1 : -1;
      const x = x0 + Math.sin(angle) * i * 118 + Math.cos(angle) * side * 30;
      const y = y0 - Math.cos(angle) * i * 118 + Math.sin(angle) * side * 30;
      footprint(ctx, x, y, angle, side < 0);
    }
  });
  // Bords fondus : la saleté s'arrête sans arête nette
  ctx.globalCompositeOperation = "destination-in";
  const mask = ctx.createRadialGradient(TEX / 2, TEX / 2, TEX * 0.33, TEX / 2, TEX / 2, TEX * 0.5);
  mask.addColorStop(0, "#000");
  mask.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = mask;
  ctx.fillRect(0, 0, TEX, TEX);
  return canvas;
}

function paintGlow() {
  const canvas = makeCanvas(64);
  const ctx = canvas.getContext("2d")!;
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "#fff");
  g.addColorStop(0.25, "rgba(255,255,255,0.7)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return canvas;
}

export type WipeScene = { dispose: () => void; reset: () => void };

export function createWipeScene(
  host: HTMLElement,
  { reducedMotion, onProgress, onReady }: { reducedMotion: boolean; onProgress: (percent: number) => void; onReady: () => void }
): WipeScene {
  const light = window.matchMedia("(pointer: coarse)").matches; // téléphone : pas de halo, moins de bulles
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.domElement.style.cssText = "display:block;width:100%;height:100%;touch-action:pan-y";
  renderer.domElement.setAttribute("aria-hidden", "true");
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(NIGHT);
  scene.fog = new THREE.Fog(NIGHT, 10, 24);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = env;
  scene.environmentIntensity = 0.75;
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 60);
  const key = new THREE.SpotLight("#dbe6fc", 110, 30, 0.75, 0.9);
  key.position.set(5, 9, 7);
  const rim = new THREE.PointLight("#1d6fe0", 22, 16);
  rim.position.set(0, 2.4, -5.6);
  scene.add(key, key.target, rim);

  let composer = light
    ? null
    : new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 2 }));
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.42, 0.7, 0.82);
  if (composer) {
    composer.addPass(new RenderPass(scene, camera));
    composer.addPass(bloom);
    composer.addPass(new OutputPass());
  }

  // Tout ce qui se reflète vit dans « world » ; « mirror » en est l'image retournée.
  const world = new THREE.Group();
  const mirror = new THREE.Group();
  mirror.scale.y = -1;
  scene.add(world, mirror);
  const twin = <T extends THREE.Object3D>(object: T) => {
    const copy = object.clone() as T;
    world.add(object);
    mirror.add(copy);
    return [object, copy] as const;
  };

  const tileTex = new THREE.CanvasTexture(paintTiles());
  tileTex.colorSpace = THREE.SRGBColorSpace;
  tileTex.wrapS = tileTex.wrapT = THREE.RepeatWrapping;
  tileTex.repeat.set(26, 26);
  tileTex.anisotropy = 8;
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(44, 44),
    new THREE.MeshStandardMaterial({ map: tileTex, roughness: 0.14, transparent: true, opacity: 0.66 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.renderOrder = 1;
  scene.add(floor);

  let grime = paintGrime();
  let grimeCtx = grime.getContext("2d")!;
  const grimeTex = new THREE.CanvasTexture(grime);
  grimeTex.colorSpace = THREE.SRGBColorSpace;
  // Texture redessinée à chaque passage du balai : sans versions réduites à recalculer.
  grimeTex.generateMipmaps = false;
  grimeTex.minFilter = THREE.LinearFilter;
  const dirtMat = new THREE.MeshStandardMaterial({ map: grimeTex, transparent: true, roughness: 1, depthWrite: false, envMapIntensity: 0.5 });
  const dirt = new THREE.Mesh(new THREE.PlaneGeometry(ZONE, ZONE), dirtMat);
  dirt.rotation.x = -Math.PI / 2;
  dirt.position.y = 0.006;
  dirt.renderOrder = 2;
  scene.add(dirt);

  // Les 17 barres du logo.
  const chrome = new THREE.MeshStandardMaterial({ color: "#f2f6ff", metalness: 0.85, roughness: 0.2, emissive: "#8fa6d0", emissiveIntensity: 0.35 });
  const blue = new THREE.MeshStandardMaterial({ color: "#4f8df5", metalness: 0.6, roughness: 0.2, emissive: "#1d6fe0", emissiveIntensity: 0.9 });
  const heights = [2.2, 2, 1.83, 1.66, 1.49, 1.32, 1.15, 0.98, 3.5, 3.32, 3.12, 2.92, 2.72, 2.52, 2.32, 2.12, 1.92];
  const barGeo = new THREE.BoxGeometry(0.13, 1, 0.13);
  barGeo.translate(0, 0.5, 0);
  const bars = heights.map((_, i) => {
    const bar = new THREE.Mesh(barGeo, i >= 8 ? blue : chrome);
    bar.position.set((i - 8) * 0.27, 0, -3.1);
    return twin(bar);
  });

  // Balai microfibre.
  const cloth = new THREE.MeshStandardMaterial({ color: "#8fbcff", roughness: 0.95 });
  const shell = new THREE.MeshPhysicalMaterial({ color: "#1d6fe0", roughness: 0.25, clearcoat: 1 });
  const mop = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.62, 0.12, 48), cloth);
  base.position.y = 0.07;
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.5, 0.14, 48), shell);
  cap.position.y = 0.2;
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.4, 16), chrome);
  stick.position.set(0.4, 1.36, 0);
  stick.rotation.z = -0.33;
  mop.add(base, cap, stick);
  const mops = twin(mop);

  // Bulles irisées : une partie flotte, l'autre jaillit du balai.
  const rnd = random(42);
  const bubbleGeo = new THREE.SphereGeometry(1, 32, 20);
  // Film de savon : transparent au centre, irisé sur le bord.
  const bubbleMat = createSoapMaterial();
  const bubbles = Array.from({ length: light ? 14 : 34 }, () => {
    const mesh = new THREE.Mesh(bubbleGeo, bubbleMat);
    mesh.scale.setScalar(0.05 + rnd() * rnd() * 0.36);
    mesh.position.set(rnd() * 13 - 6.5, rnd() * 5, rnd() * 8 - 5.5);
    mesh.renderOrder = 3;
    scene.add(mesh);
    return { mesh, speed: 0.12 + rnd() * 0.28, phase: rnd() * 6.28, x: mesh.position.x };
  });
  const foam = Array.from({ length: light ? 24 : 70 }, () => {
    const mesh = new THREE.Mesh(bubbleGeo, bubbleMat);
    mesh.visible = false;
    mesh.renderOrder = 3;
    scene.add(mesh);
    return { mesh, velocity: new THREE.Vector3(), life: 0, size: 0 };
  });
  let foamIndex = 0;
  const spray = (x: number, z: number, power: number) => {
    const f = foam[foamIndex++ % foam.length];
    f.mesh.position.set(x + (Math.random() - 0.5) * 0.8, 0.12, z + (Math.random() - 0.5) * 0.8);
    f.velocity.set((Math.random() - 0.5) * power, (0.7 + Math.random()) * power, (Math.random() - 0.5) * power);
    f.size = 0.03 + Math.random() * 0.1;
    f.life = 1;
  };

  // Poussière lumineuse et onde de propreté.
  const glowTex = new THREE.CanvasTexture(paintGlow());
  const count = 420;
  const dust = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) dust.set([rnd() * 18 - 9, rnd() * 5.5, rnd() * 14 - 9], i * 3);
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute("position", new THREE.BufferAttribute(dust, 3));
  const dustMat = new THREE.PointsMaterial({ map: glowTex, color: "#8fbcff", size: 0.07, transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending });
  const dustPoints = new THREE.Points(dustGeo, dustMat);
  scene.add(dustPoints);
  const waveMat = new THREE.MeshBasicMaterial({ color: "#a9ccff", transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const wave = new THREE.Mesh(new THREE.RingGeometry(0.93, 1, 128), waveMat);
  wave.rotation.x = -Math.PI / 2;
  wave.position.y = 0.02;
  wave.renderOrder = 4;
  scene.add(wave);

  const probe = makeCanvas(48);
  const probeCtx = probe.getContext("2d", { willReadFrequently: true })!;
  const coverage = () => {
    probeCtx.clearRect(0, 0, 48, 48);
    probeCtx.drawImage(grime, 0, 0, 48, 48);
    const data = probeCtx.getImageData(0, 0, 48, 48).data;
    let sum = 0;
    for (let i = 3; i < data.length; i += 4) sum += data[i];
    return sum;
  };
  const initial = coverage();
  let percent = 0;
  let doneAt = -1;

  const wipe = (from: THREE.Vector2, to: THREE.Vector2) => {
    const steps = Math.max(1, Math.ceil(from.distanceTo(to) / (BRUSH / 4)));
    grimeCtx.globalCompositeOperation = "destination-out";
    for (let i = 1; i <= steps; i++) {
      const x = from.x + ((to.x - from.x) * i) / steps;
      const y = from.y + ((to.y - from.y) * i) / steps;
      const g = grimeCtx.createRadialGradient(x, y, BRUSH * 0.55, x, y, BRUSH);
      g.addColorStop(0, "rgba(0,0,0,0.95)");
      g.addColorStop(1, "rgba(0,0,0,0)");
      grimeCtx.fillStyle = g;
      grimeCtx.fillRect(x - BRUSH, y - BRUSH, BRUSH * 2, BRUSH * 2);
    }
    grimeTex.needsUpdate = true;
  };

  const ray = new THREE.Raycaster();
  const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const pointer = new THREE.Vector2();
  const look = new THREE.Vector2();
  const hit = new THREE.Vector3();
  const target = new THREE.Vector3(0.5, 0, 1.5);
  const position = target.clone();
  let userAt = -10;
  let last: THREE.Vector2 | null = null;
  const clock = new THREE.Clock();
  let time = 0;

  const canvas = renderer.domElement;
  const move = (event: PointerEvent) => {
    const box = canvas.getBoundingClientRect();
    pointer.set(((event.clientX - box.left) / box.width) * 2 - 1, -((event.clientY - box.top) / box.height) * 2 + 1);
    look.copy(pointer);
    ray.setFromCamera(pointer, camera);
    if (ray.ray.intersectPlane(ground, hit) && Math.abs(hit.x) < ZONE * 0.6 && hit.z > -ZONE * 0.5 && hit.z < ZONE * 0.55) {
      target.copy(hit);
      userAt = time;
    }
  };
  const leave = () => {
    look.set(0, 0);
    last = null;
  };
  canvas.addEventListener("pointermove", move);
  canvas.addEventListener("pointerdown", move);
  canvas.addEventListener("pointerleave", leave);
  canvas.addEventListener("pointercancel", leave);

  let distance = 1;
  const resize = () => {
    const width = host.clientWidth || 1;
    const height = host.clientHeight || 1;
    renderer.setSize(width, height, false);
    composer?.setPixelRatio(renderer.getPixelRatio());
    composer?.setSize(width, height);
    bloom.setSize(width / 2, height / 2); // un halo est flou : la moitié de la définition suffit
    camera.aspect = width / height;
    const wide = width >= 1024;
    distance = wide ? 1 : Math.min(1.3, Math.max(1, 0.95 / camera.aspect));
    // Sur grand écran le texte est à gauche : la scène se décale à droite.
    camera.setViewOffset(width, height, wide ? -width * 0.2 : 0, wide ? -height * 0.03 : 0, width, height);
  };
  const governor = createGovernor((ratio, slow) => {
    if (slow && composer) {
      // Appareil modeste : on retire d'abord le halo, avant de toucher à la netteté.
      composer.dispose();
      composer = null;
    }
    renderer.setPixelRatio(ratio);
    resize();
  });
  renderer.setPixelRatio(governor.ratio);
  resize();
  let hostTop = 0; // position dans la page, relevée hors de la boucle d'images
  const measure = () => {
    hostTop = host.getBoundingClientRect().top + window.scrollY;
  };
  const resizer = new ResizeObserver(() => {
    resize();
    measure();
  });
  resizer.observe(host);

  let frame = 0;
  let lastProbe = 0;
  const tick = () => {
    frame = requestAnimationFrame(tick);
    const elapsed = clock.getDelta();
    governor.frame(elapsed);
    const dt = Math.min(elapsed, 0.05);
    time += dt;
    const done = doneAt >= 0;
    const intro = reducedMotion ? 1 : 1 - Math.pow(1 - Math.min(time / 2.8, 1), 4);

    // Sans geste du visiteur, le balai montre l'exemple.
    const idle = !reducedMotion && userAt < 0 && time > 1.8 && time < 10;
    if (idle) target.set(Math.sin(time * 1.5) * 2.9, 0, Math.sin(time * 3) * 1 + 0.9);
    const bx = position.x;
    const bz = position.z;
    position.lerp(target, 1 - Math.pow(0.0002, dt));
    const speed = Math.hypot(position.x - bx, position.z - bz) / Math.max(dt, 0.001);
    mops.forEach((m) => {
      m.position.set(position.x, 0, position.z);
      m.rotation.z = THREE.MathUtils.lerp(m.rotation.z, THREE.MathUtils.clamp((bx - position.x) * 2.4, -0.4, 0.4), 0.15);
      m.rotation.y += dt * Math.min(speed, 8) * 0.5;
    });

    const active = idle || (userAt >= 0 && time - userAt < 0.4);
    if (active && !done) {
      const at = new THREE.Vector2((position.x / ZONE + 0.5) * TEX, (position.z / ZONE + 0.5) * TEX);
      wipe(last ?? at, at);
      last = at;
    } else {
      last = null;
    }
    if (active && !reducedMotion && speed > 1.5 && Math.random() < 0.6) spray(position.x, position.z, 1);

    if (time - lastProbe > 0.25 && !done) {
      lastProbe = time;
      const next = Math.min(100, Math.round((1 - coverage() / initial) * 100));
      if (next !== percent) {
        percent = next;
        if (percent >= GOAL) {
          doneAt = time;
          percent = 100;
          if (!reducedMotion) for (let i = 0; i < foam.length; i++) spray(position.x, position.z, 3.2);
        }
        onProgress(percent);
      }
    }

    const since = done ? time - doneAt : 0;
    dirtMat.opacity = THREE.MathUtils.lerp(dirtMat.opacity, done ? 0 : 1, 0.05);
    wave.position.x = position.x;
    wave.position.z = position.z;
    wave.scale.setScalar(0.1 + since * 7);
    waveMat.opacity = done && !reducedMotion ? Math.max(0, 1 - since / 1.6) : 0;
    dustMat.opacity = THREE.MathUtils.lerp(dustMat.opacity, done ? 1 : 0.4, 0.05);
    dustMat.size = THREE.MathUtils.lerp(dustMat.size, done ? 0.13 : 0.07, 0.05);
    if (!reducedMotion) dustPoints.rotation.y = Math.sin(time * 0.06) * 0.2;
    blue.emissiveIntensity = THREE.MathUtils.lerp(blue.emissiveIntensity, done ? 1.8 : 0.9, 0.05);

    bars.forEach((pair, i) => {
      const t = reducedMotion ? 1 : THREE.MathUtils.clamp((time - 0.4 - i * 0.07) / 1, 0, 1);
      const back = 1 + 2.7 * Math.pow(t - 1, 3) + 1.7 * Math.pow(t - 1, 2);
      // Au repos les barres respirent ; à la fin elles ondulent.
      const ripple = reducedMotion ? 0 : Math.sin(time * 1.4 - i * 0.45) * 0.03 + (done ? Math.sin(since * 7 - i * 0.55) * 0.28 * Math.exp(-since * 0.9) : 0);
      pair.forEach((bar) => (bar.scale.y = Math.max(0.001, heights[i] * (back + ripple * t))));
    });
    if (!reducedMotion) {
      bubbles.forEach(({ mesh, speed: rise, phase, x }) => {
        mesh.position.y += rise * dt;
        mesh.position.x = x + Math.sin(time * 0.8 + phase) * 0.22;
        if (mesh.position.y > 5.6) mesh.position.y = 0.1;
      });
      foam.forEach((f) => {
        f.life -= dt * 0.55;
        f.mesh.visible = f.life > 0;
        if (!f.mesh.visible) return;
        f.velocity.multiplyScalar(1 - dt * 1.4);
        f.velocity.y += dt * 0.35;
        f.mesh.position.addScaledVector(f.velocity, dt);
        f.mesh.scale.setScalar(f.size * Math.min(1, (1 - f.life) * 6) * Math.min(1, f.life * 5));
      });
    }

    // Caméra : arrivée en plongée, suivi du regard, puis descente au ras du sol au défilement.
    const scroll = reducedMotion ? 0 : THREE.MathUtils.clamp((window.scrollY - hostTop) / Math.max(host.clientHeight, 1), 0, 1);
    const sway = reducedMotion ? 0 : 1;
    const orbit = done ? Math.sin(since * 0.35) * 1.3 * sway : 0;
    const ease = reducedMotion ? 1 : 0.06;
    camera.position.x += (look.x * 0.9 * sway + orbit + (1 - intro) * 7 - camera.position.x) * ease;
    camera.position.y += ((3.9 - look.y * 0.45 * sway + (1 - intro) * 6 - scroll * 3) * distance - camera.position.y) * ease;
    camera.position.z += ((9.4 + (1 - intro) * 5 - scroll * 4) * distance - camera.position.z) * ease;
    camera.lookAt(0, 0.75, -0.8);
    if (composer) composer.render();
    else renderer.render(scene, camera);
  };
  camera.position.set(reducedMotion ? 0 : 7, reducedMotion ? 3.9 : 10, 14);

  // La scène ne tourne que lorsqu'elle est visible.
  let visible = true;
  let ready = false;
  const play = () => {
    cancelAnimationFrame(frame);
    if (ready && visible && !document.hidden) {
      clock.getDelta();
      tick();
    }
  };
  const watcher = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    play();
  });
  watcher.observe(host);
  document.addEventListener("visibilitychange", play);
  // Les matières sont préparées en arrière-plan : la page ne se fige pas à l'arrivée.
  let disposed = false;
  const begin = () => {
    if (disposed) return;
    ready = true;
    measure();
    play();
    onReady();
  };
  if (composer) renderer.setRenderTarget(composer.renderTarget1);
  const compiled = renderer.compileAsync(scene, camera);
  renderer.setRenderTarget(null);
  compiled.then(begin, begin);

  return {
    reset() {
      grime = paintGrime();
      grimeCtx = grime.getContext("2d")!;
      grimeTex.image = grime;
      grimeTex.needsUpdate = true;
      percent = 0;
      doneAt = -1;
      userAt = time - 1;
      onProgress(0);
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(frame);
      watcher.disconnect();
      resizer.disconnect();
      document.removeEventListener("visibilitychange", play);
      scene.traverse((object) => {
        const mesh = object as THREE.Mesh;
        mesh.geometry?.dispose();
        const material = mesh.material;
        if (material) (Array.isArray(material) ? material : [material]).forEach((m) => m.dispose());
      });
      [tileTex, grimeTex, glowTex, env].forEach((texture) => texture.dispose());
      bloom.dispose();
      composer?.dispose();
      pmrem.dispose();
      renderer.dispose();
      canvas.remove();
    }
  };
}
