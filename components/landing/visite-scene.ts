import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

/*
 * L'immeuble est le logo PCE, lame par lame : hauteurs relevées sur proclean-empire-logo.png (176 × 281 px).
 * Il arrive poussiéreux, le visiteur le nettoie ; au défilement il s'ouvre et laisse passer vers les chantiers.
 */
const UNIT = 1 / 28;
const WIDTH = 176 * UNIT;
const HEIGHT = 281 * UNIT;
const DEPTH = 2.4;
const BARS = Array.from({ length: 16 }, (_, i) => ({ x: i * 11.2, top: i < 7 ? 80 + 9.9 * i : 10 * (i - 7), side: i < 7 ? -1 : 1 }));
const GRID = 128;
const BACKDROP = 0xe6eefc;

/** Étapes de la visite, en part du défilement. */
export const STEPS = { open: 0.07, photos: 0.15, finale: 0.86 };

export type VisiteFrame = {
  /** Défilement lissé, de 0 à 1. */
  progress: number;
  /** Position dans la suite de photos : 1,5 = milieu de la deuxième. */
  photo: number;
  /** Part de l'immeuble nettoyée, de 0 à 1. */
  clean: number;
};

const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value));
const smooth = (a: number, b: number, value: number) => {
  const t = clamp((value - a) / (b - a));
  return t * t * (3 - 2 * t);
};

const NOISE = /* glsl */ `
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
`;

export function createVisite(
  stage: HTMLElement,
  host: HTMLElement,
  track: HTMLElement,
  photos: string[],
  { onFrame, onReady, onTooSlow }: { onFrame: (frame: VisiteFrame) => void; onReady: () => void; onTooSlow: () => void }
) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.setClearColor(BACKDROP);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.domElement.className = "block h-full w-full";
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(BACKDROP, 24, 62);
  const generator = new THREE.PMREMGenerator(renderer);
  const environment = generator.fromScene(new RoomEnvironment(), 0.04);
  generator.dispose();
  scene.environment = environment.texture;
  const sun = new THREE.DirectionalLight(0xffffff, 2.2);
  sun.position.set(-6, 12, 14);
  scene.add(sun);

  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 90);
  scene.add(camera);

  /* ---- L'immeuble ---- */
  const cells = new Uint8Array(GRID * GRID);
  const mask = new THREE.DataTexture(cells, GRID, GRID, THREE.RedFormat);
  mask.magFilter = mask.minFilter = THREE.LinearFilter;
  mask.needsUpdate = true;
  // Seules les cases posées sur une lame comptent dans le pourcentage.
  const counted: number[] = [];
  for (let row = 0; row < GRID; row++) {
    for (let column = 0; column < GRID; column++) {
      const bar = BARS[Math.min(15, Math.floor(((column + 0.5) / GRID) * 176 / 11.2))];
      if (((row + 0.5) / GRID) * 281 < 281 - bar.top) counted.push(row * GRID + column);
    }
  }

  const uniforms = { uMask: { value: mask }, uAll: { value: 0 }, uOpen: { value: 0 } };
  const steel = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide });
  steel.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec2 aBar;\nuniform float uOpen;\nvarying vec2 vLogo;")
      .replace(
        "#include <project_vertex>",
        /* glsl */ `
        vec4 mvPosition = instanceMatrix * vec4(transformed, 1.0);
        vLogo = mvPosition.xy;
        // Les deux tours s'écartent, les lames du milieu en premier.
        float go = clamp(uOpen * 1.6 - aBar.y * 0.6, 0.0, 1.0);
        mvPosition.x += aBar.x * go * go * (3.0 - 2.0 * go) * 10.0;
        mvPosition = modelViewMatrix * mvPosition;
        gl_Position = projectionMatrix * mvPosition;`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\nuniform sampler2D uMask;\nuniform float uAll;\nvarying vec2 vLogo;\n${NOISE}`)
      .replace(
        "#include <color_fragment>",
        /* glsl */ `
        vec2 spot = vLogo / vec2(${WIDTH.toFixed(4)}, ${HEIGHT.toFixed(4)});
        float grime = noise(vLogo * 2.3) * 0.6 + noise(vLogo * 9.0) * 0.4;
        float wiped = clamp(max(texture2D(uMask, spot).r, uAll), 0.0, 1.0);
        wiped = smoothstep(0.25, 0.75, wiped + (grime - 0.5) * 0.3 * (1.0 - uAll));
        vec3 dust = mix(vec3(0.13, 0.10, 0.065), vec3(0.36, 0.29, 0.19), grime);
        vec3 shine = vec3(0.045, 0.13, 0.40);
        diffuseColor.rgb = mix(dust, shine, wiped) + vec3(0.5) * wiped * (1.0 - wiped);`
      )
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = mix(1.0, 0.2, wiped);")
      .replace("#include <metalnessmap_fragment>", "float metalnessFactor = mix(0.0, 0.55, wiped);");
  };

  const box = new THREE.BoxGeometry(1, 1, 1);
  const order = new Float32Array(64);
  const tower = new THREE.InstancedMesh(box, steel, 32);
  const matrix = new THREE.Matrix4();
  BARS.forEach((bar, index) => {
    const put = (slot: number, width: number, height: number, depth: number) => {
      matrix.makeScale(width * UNIT, height * UNIT, depth);
      matrix.setPosition((bar.x + width / 2) * UNIT, (height * UNIT) / 2, 0);
      tower.setMatrixAt(slot, matrix);
      order[slot * 2] = bar.side;
      order[slot * 2 + 1] = index < 7 ? (6 - index) / 9 : (index - 7) / 9;
    };
    put(index * 2, 8, 281 - bar.top - 91, DEPTH);
    put(index * 2 + 1, 4, 281 - bar.top, DEPTH * 0.72);
  });
  box.setAttribute("aBar", new THREE.InstancedBufferAttribute(order, 2));
  tower.frustumCulled = false;
  tower.position.x = -WIDTH / 2;
  const mirror = new THREE.InstancedMesh(box, steel, 32);
  mirror.instanceMatrix = tower.instanceMatrix;
  mirror.frustumCulled = false;
  mirror.position.x = -WIDTH / 2;
  mirror.scale.y = -1;
  const building = new THREE.Group();
  building.add(tower, mirror);
  scene.add(building);

  // Sol laqué : le reflet de l'immeuble passe au travers.
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(200, 260), new THREE.MeshBasicMaterial({ color: BACKDROP, transparent: true, opacity: 0.8, toneMapped: false }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.z = -60;
  scene.add(floor);

  /* ---- L'allée : des lames de chaque côté, qui défilent pendant la visite ---- */
  const LANE = 72;
  const laneBox = new THREE.BoxGeometry(1, 1, 1);
  const laneSteel = new THREE.MeshStandardMaterial({ metalness: 0.55, roughness: 0.3 });
  const lane = new THREE.InstancedMesh(laneBox, laneSteel, LANE);
  lane.frustumCulled = false;
  const tints = [0x1e3a6e, 0x1d6fe0, 0xa9c2f0, 0xffffff].map((color) => new THREE.Color(color));
  for (let i = 0; i < LANE; i++) lane.setColorAt(i, tints[(i * 7) % 4]);
  scene.add(lane);

  /* ---- Poussière qui tombe sous la raclette ---- */
  const FLAKES = 180;
  const flakes = new Float32Array(FLAKES * 3).fill(-50);
  const speeds = new Float32Array(FLAKES * 3);
  const flakeGeometry = new THREE.BufferGeometry();
  flakeGeometry.setAttribute("position", new THREE.BufferAttribute(flakes, 3));
  const flakeMaterial = new THREE.PointsMaterial({ color: 0x9a8868, size: 0.09, transparent: true, opacity: 0.85 });
  const dust = new THREE.Points(flakeGeometry, flakeMaterial);
  dust.frustumCulled = false;
  building.add(dust);
  let flake = 0;

  /* ---- Les photos ---- */
  const sheet = new THREE.PlaneGeometry(1, 0.75, 24, 1);
  const panels = photos.map(() => {
    const material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uPhoto: { value: null }, uClean: { value: 0 }, uAlpha: { value: 0 }, uBend: { value: 0 } },
      vertexShader: /* glsl */ `
        uniform float uBend;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec3 p = position;
          p.z += sin(uv.x * 3.14159) * uBend;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D uPhoto;
        uniform float uClean, uAlpha;
        varying vec2 vUv;
        ${NOISE}
        void main() {
          vec2 q = abs(vUv - 0.5) * vec2(4.0, 3.0) - vec2(2.0, 1.5) + 0.16;
          float edge = length(max(q, 0.0)) - 0.16;
          float shape = 1.0 - smoothstep(-0.008, 0.008, edge);
          vec3 color = texture2D(uPhoto, vUv).rgb;
          // La mousse est retirée d'un coup de raclette, en biais.
          float line = uClean * 1.7 - 0.2 - (vUv.x + (1.0 - vUv.y) * 0.3);
          float foam = noise(vUv * vec2(14.0, 10.0)) * 0.6 + noise(vUv * vec2(50.0, 38.0)) * 0.4;
          float wiped = smoothstep(-0.03, 0.03, line + (foam - 0.5) * 0.05);
          color = mix(mix(color, vec3(0.95, 0.97, 1.0), 0.72 + foam * 0.24), color, wiped);
          color += vec3(0.5) * smoothstep(0.045, 0.0, abs(line - 0.02)) * step(0.01, uClean) * step(uClean, 0.99);
          gl_FragColor = vec4(color, shape * uAlpha);
        }`
    });
    const mesh = new THREE.Mesh(sheet, material);
    mesh.visible = false;
    mesh.renderOrder = 5;
    camera.add(mesh);
    return { mesh, material };
  });
  const loader = new THREE.TextureLoader();
  let disposed = false;
  photos.forEach((src, index) => {
    // Les premières d'abord : les suivantes ne retardent pas l'ouverture.
    window.setTimeout(() => {
      if (disposed) return;
      loader.load(src, (texture) => {
        if (disposed) return texture.dispose();
        texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
        panels[index].material.uniforms.uPhoto.value = texture;
        renderer.initTexture(texture);
      });
    }, 500 + index * 250);
  });

  /* ---- Cadrage ---- */
  let phone = false;
  let aspect = 1;
  let home = { x: 0, y: 0, z: 0, tower: 0 };
  const coarse = window.matchMedia("(pointer: coarse)").matches;
  const best = Math.min(window.devicePixelRatio || 1, coarse ? 1.75 : 2);
  let ratio = best;
  function resize() {
    const { width, height } = host.getBoundingClientRect();
    if (!width || !height) return;
    aspect = width / height;
    phone = aspect < 0.95;
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    home = phone ? { x: 0, y: 10.4, z: Math.max(35, 18 / aspect), tower: 0 } : { x: 0, y: 5.1, z: 23, tower: clamp(aspect * 3.2, 3.6, 6) };
    const near = phone ? 3.1 : 6.4;
    for (let i = 0; i < LANE; i++) {
      const side = i % 2 ? 1 : -1;
      const tall = 3 + ((i * 37) % 11) * 0.7;
      matrix.makeScale(0.28, tall, 1.5);
      matrix.setPosition(home.tower + side * (near + ((i * 53) % 7) * 0.45), tall / 2, -6 - i * 1.15);
      lane.setMatrixAt(i, matrix);
    }
    lane.instanceMatrix.needsUpdate = true;
  }
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  resize();

  /* ---- Le nettoyage ---- */
  const brush = coarse ? 1.5 : 1.05;
  let cleaned = 0;
  let finished = 0;
  const ray = new THREE.Raycaster();
  const inverse = new THREE.Matrix4();
  const point = new THREE.Vector2();
  let last: { x: number; y: number } | null = null;

  function wipe(x: number, y: number) {
    const cx = (x / WIDTH) * GRID;
    const cy = (y / HEIGHT) * GRID;
    const rx = (brush / WIDTH) * GRID;
    const ry = (brush / HEIGHT) * GRID;
    let fresh = 0;
    for (let row = Math.max(0, Math.floor(cy - ry)); row < Math.min(GRID, cy + ry); row++) {
      for (let column = Math.max(0, Math.floor(cx - rx)); column < Math.min(GRID, cx + rx); column++) {
        const far = Math.hypot((column - cx) / rx, (row - cy) / ry);
        if (far >= 1) continue;
        const value = Math.min(255, (1 - far) * 620);
        const cell = row * GRID + column;
        if (value > cells[cell]) {
          if (cells[cell] < 128 && value >= 128) fresh += 1;
          cells[cell] = value;
        }
      }
    }
    mask.needsUpdate = true;
    for (let n = Math.min(5, Math.ceil(fresh / 30)); n > 0; n--) {
      const at = (flake++ % FLAKES) * 3;
      flakes[at] = x - WIDTH / 2 + (Math.random() - 0.5) * brush;
      flakes[at + 1] = y + (Math.random() - 0.5) * brush;
      flakes[at + 2] = DEPTH / 2 + 0.15;
      speeds[at] = (Math.random() - 0.5) * 1.6;
      speeds[at + 1] = Math.random() * 1.2;
      speeds[at + 2] = 0.6 + Math.random() * 1.6;
    }
  }
  function stroke(x: number, y: number) {
    const from = last ?? { x, y };
    const count = Math.min(24, Math.ceil(Math.hypot(x - from.x, y - from.y) / (brush * 0.4))) || 1;
    for (let i = 1; i <= count; i++) wipe(from.x + ((x - from.x) * i) / count, from.y + ((y - from.y) * i) / count);
    last = { x, y };
    let total = 0;
    for (const cell of counted) if (cells[cell] >= 128) total += 1;
    cleaned = total / counted.length;
  }

  const look = { x: 0, y: 0 };
  function onMove(event: PointerEvent) {
    const rect = host.getBoundingClientRect();
    point.set(((event.clientX - rect.left) / rect.width) * 2 - 1, 1 - ((event.clientY - rect.top) / rect.height) * 2);
    if (event.pointerType === "mouse") Object.assign(look, { x: point.x, y: point.y });
    if (progress > STEPS.open || finished) return;
    ray.setFromCamera(point, camera);
    inverse.copy(tower.matrixWorld).invert();
    const line = ray.ray.clone().applyMatrix4(inverse);
    const distance = (DEPTH / 2 - line.origin.z) / line.direction.z;
    const x = line.origin.x + line.direction.x * distance;
    const y = line.origin.y + line.direction.y * distance;
    if (x < -1 || x > WIDTH + 1 || y < -1 || y > HEIGHT + 1) return void (last = null);
    demo = 2; // le visiteur a compris : la démonstration s'arrête
    stroke(x, y);
  }
  const lift = () => (last = null);
  stage.addEventListener("pointermove", onMove);
  stage.addEventListener("pointerdown", onMove);
  stage.addEventListener("pointerup", lift);
  stage.addEventListener("pointercancel", lift);
  stage.addEventListener("pointerleave", lift);

  /* ---- Boucle ---- */
  let progress = 0;
  let previous = 0;
  let demo = 0;
  let intro = 0;
  let time = 0;
  let sway = 0;
  let speed = 0;
  let visible = true;
  let handle = 0;
  let ready = false;

  // Fluidité : si l'appareil peine, on baisse la définition, puis on retire le reflet.
  let samples = 0;
  let spent = 0;
  let level = 0;
  const forced = new URLSearchParams(window.location.search).has("visite3d");
  function measure(seconds: number) {
    if (forced || time < 1.2 || seconds > 0.4) return;
    samples += 1;
    spent += seconds;
    if (spent < 0.8) return;
    const average = spent / samples;
    samples = spent = 0;
    if (average < 0.021) return;
    level += 1;
    if (level === 1) ratio = Math.min(ratio, 1.25);
    else if (level === 2) mirror.visible = false;
    else if (level === 3) ratio = 1;
    else if (average > 0.05 && progress < 0.02) return onTooSlow();
    else return;
    resize();
  }

  function frame(now: number) {
    handle = requestAnimationFrame(frame);
    const delta = previous ? (now - previous) / 1000 : 0.016;
    previous = now;
    measure(delta);
    const step = Math.min(delta, 0.05);
    time += step;

    const box3 = track.getBoundingClientRect();
    const target = clamp(-box3.top / Math.max(1, box3.height - window.innerHeight));
    const before = progress;
    progress += (target - progress) * (1 - Math.exp(-step * 8));
    speed += ((progress - before) / step - speed) * 0.15;

    intro = Math.min(1, intro + step / 1.4);
    const arrive = 1 - Math.pow(1 - intro, 4);

    // Un premier coup de raclette tout seul, pour montrer le geste.
    if (demo < 1 && intro > 0.75) {
      demo = Math.min(1, demo + step / 1.3);
      stroke(WIDTH * (0.42 + demo * 0.62), HEIGHT * (0.5 - demo * 0.14));
      if (demo === 1) last = null;
    }
    if (cleaned > 0.86 || finished) finished = Math.min(1, finished + step / 0.9);

    const open = smooth(0.03, 0.13, progress);
    const finale = progress > STEPS.finale - 0.03;
    uniforms.uAll.value = Math.max(finished, finale ? 1 : smooth(0.02, 0.06, progress));
    uniforms.uOpen.value = finale ? 1 - smooth(STEPS.finale, 0.95, progress) : open;

    // Trajet : on avance vers l'immeuble, entre les deux tours, puis dans l'allée.
    sway += (look.x - sway) * (1 - Math.exp(-step * 4));
    const enter = smooth(0.02, 0.14, progress);
    const walk = clamp((progress - 0.05) / (STEPS.finale - 0.05));
    const end = smooth(STEPS.finale - 0.02, 0.97, progress);
    const farZ = -46;
    const gap = (phone ? home.z : 21) * 1.02;
    camera.position.set(
      home.x + (home.tower - home.x) * enter * (1 - end) + sway * 0.35,
      THREE.MathUtils.lerp(THREE.MathUtils.lerp(home.y, 2.7, enter), home.y, end) + look.y * 0.15,
      home.z + 9 * (1 - arrive) - walk * (home.z + 46 - gap)
    );
    camera.rotation.set(0, -sway * 0.025, 0);
    building.position.set(home.tower, 0, finale ? farZ : 0);
    building.visible = finale || progress < 0.3;
    const rest = finale ? 1 : 1 - enter;
    building.rotation.y = rest * (-0.42 + Math.sin(time * 0.45) * 0.09 + sway * 0.16) - (1 - arrive) * 1.3;
    lane.visible = progress > 0.015 && progress < 0.935;
    lane.scale.y = Math.max(0.001, 1 - smooth(STEPS.finale - 0.03, 0.94, progress)); // à la fin, l'allée rentre dans le sol

    // Photos accrochées devant la caméra.
    const photo = ((progress - STEPS.photos) / (STEPS.finale - STEPS.photos)) * photos.length;
    const tall = 2 * 6 * Math.tan(THREE.MathUtils.degToRad(19));
    const wide = tall * aspect;
    const size = phone ? wide * 0.9 : Math.min(wide * 0.5, tall * 0.66 * 1.3333);
    panels.forEach(({ mesh, material }, index) => {
      const u = photo - index;
      mesh.visible = u > -0.45 && u < 1.2 && material.uniforms.uPhoto.value !== null;
      if (!mesh.visible) return;
      const come = smooth(-0.45, 0.16, u);
      const leave = smooth(0.8, 1.2, u);
      const turn = index % 2 ? -1 : 1;
      mesh.scale.setScalar(size);
      mesh.position.set(
        (phone ? 0 : wide * 0.2) + (1 - come) * turn * 5 + leave * wide * 0.9,
        (phone ? tall * 0.13 : 0) + Math.sin(time * 0.8 + index) * 0.03,
        -6 - (1 - come) * 26 + leave * 2.6
      );
      mesh.rotation.set(look.y * 0.05, (phone ? 0 : -0.16) - (1 - come) * turn * 1.1 - leave * 0.9 + sway * 0.1, (1 - come) * turn * 0.12);
      material.uniforms.uAlpha.value = smooth(-0.45, -0.1, u) * (1 - smooth(0.95, 1.2, u));
      material.uniforms.uClean.value = smooth(-0.02, 0.38, u);
      material.uniforms.uBend.value = clamp(speed * 0.35, -0.16, 0.16);
    });

    for (let i = 0; i < flakes.length; i += 3) {
      if (flakes[i + 1] < -1) continue;
      speeds[i + 1] -= step * 9;
      flakes[i] += speeds[i] * step;
      flakes[i + 1] += speeds[i + 1] * step;
      flakes[i + 2] += speeds[i + 2] * step;
      if (flakes[i + 1] < 0) flakes[i + 1] = -50;
    }
    flakeGeometry.attributes.position.needsUpdate = true;

    renderer.render(scene, camera);
    onFrame({ progress, photo, clean: finished ? 1 : cleaned });
    if (!ready) {
      ready = true;
      onReady();
    }
  }

  function toggle() {
    const run = visible && !document.hidden;
    if (run && !handle) {
      previous = 0;
      handle = requestAnimationFrame(frame);
    } else if (!run && handle) {
      cancelAnimationFrame(handle);
      handle = 0;
    }
  }
  // Hors de l'écran, plus rien ne tourne.
  const watcher = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    toggle();
  });
  watcher.observe(track);
  document.addEventListener("visibilitychange", toggle);
  toggle();

  return {
    /** Remet la poussière : le visiteur peut recommencer. */
    again() {
      cells.fill(0);
      mask.needsUpdate = true;
      cleaned = finished = 0;
      last = null;
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(handle);
      observer.disconnect();
      watcher.disconnect();
      document.removeEventListener("visibilitychange", toggle);
      stage.removeEventListener("pointermove", onMove);
      stage.removeEventListener("pointerdown", onMove);
      stage.removeEventListener("pointerup", lift);
      stage.removeEventListener("pointercancel", lift);
      stage.removeEventListener("pointerleave", lift);
      panels.forEach(({ material }) => {
        material.uniforms.uPhoto.value?.dispose();
        material.dispose();
      });
      [box, laneBox, sheet, flakeGeometry, floor.geometry].forEach((item) => item.dispose());
      [steel, laneSteel, flakeMaterial, floor.material].forEach((item) => item.dispose());
      mask.dispose();
      environment.dispose();
      tower.dispose();
      lane.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    }
  };
}
