import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

/*
 * L'immeuble est le logo PCE, lame par lame : hauteurs relevées sur proclean-empire-logo.png (176 × 281 px).
 * Il tourne quand on le touche ; au défilement il s'ouvre et laisse passer vers les chantiers.
 */
const UNIT = 1 / 28;
const WIDTH = 176 * UNIT;
const HEIGHT = 281 * UNIT;
const DEPTH = 2.4;
const BARS = Array.from({ length: 16 }, (_, i) => ({ x: i * 11.2, top: i < 7 ? 80 + 9.9 * i : 10 * (i - 7), side: i < 7 ? -1 : 1 }));
const BACKDROP = 0xf3f7fe;

/** Étapes de la visite, en part du défilement. */
export const STEPS = { open: 0.07, photos: 0.15, finale: 0.86 };

export type VisiteFrame = {
  /** Défilement lissé, de 0 à 1. */
  progress: number;
  /** Position dans la suite de photos : 1,5 = milieu de la deuxième. */
  photo: number;
  /** Le visiteur a déjà fait tourner l'immeuble. */
  touched: boolean;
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
  const uniforms = { uOpen: { value: 0 } };
  const steel = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.34, metalness: 0.25 });
  steel.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec2 aBar;\nuniform float uOpen;\nvarying float vSide;")
      .replace(
        "#include <project_vertex>",
        /* glsl */ `
        vec4 mvPosition = instanceMatrix * vec4(transformed, 1.0);
        vSide = aBar.x;
        mvPosition.z -= aBar.x * 0.55; // la tour bleue est un peu devant la grise
        // Les deux tours s'écartent, les lames du milieu en premier.
        float go = clamp(uOpen * 1.6 - aBar.y * 0.6, 0.0, 1.0);
        mvPosition.x += aBar.x * go * go * (3.0 - 2.0 * go) * 10.0;
        mvPosition = modelViewMatrix * mvPosition;
        gl_Position = projectionMatrix * mvPosition;`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vSide;")
      // Bleu vif à gauche, anthracite à droite.
      .replace("#include <color_fragment>", "diffuseColor.rgb = vSide < 0.0 ? vec3(0.002, 0.105, 0.72) : vec3(0.05, 0.06, 0.085);");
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
  const tints = [0x0b1730, 0x0c57d8, 0x8fbcff, 0x4a505c].map((color) => new THREE.Color(color));
  for (let i = 0; i < LANE; i++) lane.setColorAt(i, tints[(i * 7) % 4]);
  scene.add(lane);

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
  let aspect = 1;
  let home = { x: 0, y: 0, z: 0, tower: 0 };
  const coarse = window.matchMedia("(pointer: coarse)").matches;
  const best = Math.min(window.devicePixelRatio || 1, coarse ? 1.75 : 2);
  let ratio = best;
  function resize() {
    const { width, height } = host.getBoundingClientRect();
    if (!width || !height) return;
    aspect = width / height;
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    home = { x: 0, y: 4.3, z: 22.5 * Math.max(1, 0.78 / aspect), tower: 0 };
    const near = 2.2 + aspect * 2.2;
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

  /* ---- Le toucher : l'immeuble tourne et revient toujours de face ---- */
  const TURN = Math.PI * 2;
  let goal = 0;
  let spin = 0;
  let touched = false;
  let inside = false;
  let drag: number | null = null;
  const ray = new THREE.Raycaster();
  const volume = new THREE.Box3();
  const point = new THREE.Vector2();
  const look = { x: 0, y: 0 };

  function aim(event: PointerEvent) {
    const rect = host.getBoundingClientRect();
    point.set(((event.clientX - rect.left) / rect.width) * 2 - 1, 1 - ((event.clientY - rect.top) / rect.height) * 2);
    if (!building.visible || (progress > 0.03 && progress < 0.95)) return false;
    const { x, z } = building.position;
    volume.min.set(x - WIDTH / 2, 0, z - WIDTH / 2);
    volume.max.set(x + WIDTH / 2, HEIGHT, z + WIDTH / 2);
    ray.setFromCamera(point, camera);
    return ray.ray.intersectsBox(volume);
  }
  function turn(direction: number) {
    touched = true;
    if (Math.abs(goal - spin) < TURN) goal = (Math.round(goal / TURN) + direction) * TURN;
  }
  function onMove(event: PointerEvent) {
    const over = aim(event);
    if (event.pointerType === "mouse") Object.assign(look, { x: THREE.MathUtils.clamp(point.x, -1, 1), y: point.y });
    if (drag !== null) {
      goal += (event.clientX - drag) * 0.012;
      if (Math.abs(event.clientX - drag) > 1) touched = true;
      drag = event.clientX;
    } else if (over && !inside) turn(event.movementX < 0 ? -1 : 1);
    inside = over;
  }
  function onDown(event: PointerEvent) {
    if (!aim(event)) return;
    inside = true;
    if (event.pointerType === "mouse") drag = event.clientX;
    else turn(point.x < 0 ? 1 : -1);
  }
  function onUp() {
    if (drag !== null) goal = Math.round(goal / TURN + Math.sign(goal - spin) * 0.3) * TURN;
    drag = null;
    inside = false;
  }
  stage.addEventListener("pointermove", onMove);
  stage.addEventListener("pointerdown", onDown);
  window.addEventListener("pointerup", onUp);
  stage.addEventListener("pointercancel", onUp);
  stage.addEventListener("pointerleave", onUp);

  /* ---- Boucle ---- */
  let progress = 0;
  let previous = 0;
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

    const open = smooth(0.03, 0.13, progress);
    const finale = progress > STEPS.finale - 0.03;
    uniforms.uOpen.value = finale ? 1 - smooth(STEPS.finale, 0.95, progress) : open;

    // Trajet : on avance vers l'immeuble, entre les deux tours, puis dans l'allée.
    sway += (look.x - sway) * (1 - Math.exp(-step * 4));
    const enter = smooth(0.02, 0.14, progress);
    const walk = clamp((progress - 0.05) / (STEPS.finale - 0.05));
    const end = smooth(STEPS.finale - 0.02, 0.97, progress);
    const farZ = -46;
    const gap = home.z * 1.02;
    camera.position.set(
      home.x + (home.tower - home.x) * enter * (1 - end) + sway * 0.35,
      THREE.MathUtils.lerp(THREE.MathUtils.lerp(home.y, 2.7, enter), home.y, end) + look.y * 0.15,
      home.z + 9 * (1 - arrive) - walk * (home.z + 46 - gap)
    );
    camera.rotation.set(0, -sway * 0.025, 0);
    building.position.set(home.tower, 0, finale ? farZ : 0);
    building.visible = finale || progress < 0.3;
    spin += (goal - spin) * (1 - Math.exp(-step * 3.2));
    const rest = finale ? 1 : 1 - enter;
    building.rotation.y = rest * (-0.42 + Math.sin(time * 0.45) * 0.09 + sway * 0.16) - (1 - arrive) * 2.6 + (spin - Math.round(goal / TURN) * TURN) * rest;
    lane.visible = progress > 0.015 && progress < 0.935;
    lane.scale.y = Math.max(0.001, 1 - smooth(STEPS.finale - 0.03, 0.94, progress)); // à la fin, l'allée rentre dans le sol

    // Photos accrochées devant la caméra.
    const photo = ((progress - STEPS.photos) / (STEPS.finale - STEPS.photos)) * photos.length;
    const tall = 2 * 6 * Math.tan(THREE.MathUtils.degToRad(19));
    const wide = tall * aspect;
    const size = Math.min(wide * 0.86, tall * 0.84 * 1.3333);
    panels.forEach(({ mesh, material }, index) => {
      const u = photo - index;
      mesh.visible = u > -0.45 && u < 1.2 && material.uniforms.uPhoto.value !== null;
      if (!mesh.visible) return;
      const come = smooth(-0.45, 0.16, u);
      const leave = smooth(0.8, 1.2, u);
      const turn = index % 2 ? -1 : 1;
      mesh.scale.setScalar(size);
      mesh.position.set(
        (1 - come) * turn * 5 + leave * wide * 0.9,
        Math.sin(time * 0.8 + index) * 0.03,
        -6 - (1 - come) * 26 + leave * 2.6
      );
      mesh.rotation.set(look.y * 0.05, -0.13 - (1 - come) * turn * 1.1 - leave * 0.9 + sway * 0.1, (1 - come) * turn * 0.12);
      material.uniforms.uAlpha.value = smooth(-0.45, -0.1, u) * (1 - smooth(0.95, 1.2, u));
      material.uniforms.uClean.value = smooth(-0.02, 0.38, u);
      material.uniforms.uBend.value = clamp(speed * 0.35, -0.16, 0.16);
    });

    renderer.render(scene, camera);
    onFrame({ progress, photo, touched });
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
    dispose() {
      disposed = true;
      cancelAnimationFrame(handle);
      observer.disconnect();
      watcher.disconnect();
      document.removeEventListener("visibilitychange", toggle);
      stage.removeEventListener("pointermove", onMove);
      stage.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", onUp);
      stage.removeEventListener("pointercancel", onUp);
      stage.removeEventListener("pointerleave", onUp);
      panels.forEach(({ material }) => {
        material.uniforms.uPhoto.value?.dispose();
        material.dispose();
      });
      [box, laneBox, sheet, floor.geometry].forEach((item) => item.dispose());
      [steel, laneSteel, floor.material].forEach((item) => item.dispose());
      environment.dispose();
      tower.dispose();
      lane.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    }
  };
}
