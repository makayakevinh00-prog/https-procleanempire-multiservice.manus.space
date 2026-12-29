import * as THREE from "three";
import { createGovernor } from "@/components/landing/quality";
import type { Room } from "@/components/landing/rooms";

const TAN_V = 0.6; // demi-ouverture verticale supposée des photos
const OVERSCAN = 1.1; // marge autour du cadre, pour pouvoir déplacer le regard
const FADE = 0.24; // part de chaque étape où l'on passe dans la pièce suivante

const vertexShader = /* glsl */ `
  uniform sampler2D uDepth;
  uniform vec2 uTan;
  varying vec2 vUv;
  varying float vNear;
  void main() {
    vec2 p = position.xy * 2.0; // -1..1 dans la photo, au-delà sur le bord prolongé
    vUv = clamp(p * 0.5 + 0.5, 0.001, 0.999);
    vNear = texture2D(uDepth, vUv).r;
    float z = 1.0 / mix(0.2, 0.95, vNear);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p * uTan * z, -z, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  uniform sampler2D uPhoto;
  uniform float uOpacity;
  uniform float uClean;
  varying vec2 vUv;
  varying float vNear;
  void main() {
    vec3 color = texture2D(uPhoto, vUv).rgb;
    // Le passage : la pièce est terne, puis la netteté gagne du premier plan vers le fond.
    float front = mix(1.25, -0.25, uClean);
    float done = smoothstep(front - 0.16, front + 0.16, vNear + (vUv.x - 0.5) * 0.12);
    float grey = dot(color, vec3(0.3, 0.59, 0.11));
    vec3 dull = mix(vec3(grey), color, 0.35) * vec3(0.66, 0.64, 0.6) + vec3(0.07, 0.065, 0.055);
    color = mix(dull, color, done);
    color += vec3(0.75, 0.88, 1.0) * done * (1.0 - done) * 0.5;
    gl_FragColor = vec4(color, uOpacity);
  }
`;

/** Grille de points ; son tour est étiré : aucun bord vide quand la caméra bouge. */
function grid(columns: number, rows: number) {
  const geometry = new THREE.PlaneGeometry(1, 1, columns, rows);
  const points = geometry.attributes.position;
  for (let i = 0; i < points.count; i++) {
    if (Math.abs(points.getX(i)) > 0.4999) points.setX(i, points.getX(i) * 1.7);
    if (Math.abs(points.getY(i)) > 0.4999) points.setY(i, points.getY(i) * 1.7);
  }
  return geometry;
}

type Loaded = { group: THREE.Group; uniforms: Record<string, THREE.IUniform>; dispose: () => void };

export type RoomScene = { dispose: () => void };

/**
 * Visite de vraies photos : chaque photo est mise en relief avec sa carte de profondeur,
 * et la caméra y avance. Une seule pièce : mouvement lent. Plusieurs : la visite suit le défilement de `track`.
 */
export function createRoomScene(
  host: HTMLElement,
  rooms: Room[],
  { track, onRoom, onReady }: { track?: HTMLElement; onRoom?: (index: number) => void; onReady: () => void }
): RoomScene {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // les couleurs de la photo passent telles quelles
  renderer.setClearColor(0x0b1730);
  renderer.domElement.className = "block h-full w-full";
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, 1, 0.05, 20);
  // Finesse du relief : moyenne au départ, réduite d'elle-même si l'appareil peine.
  let geometry = window.innerWidth < 768 ? grid(150, 100) : grid(270, 180);
  const loader = new THREE.TextureLoader();
  const loaded: (Loaded | undefined)[] = [];
  let disposed = false;

  async function load(index: number) {
    const room = rooms[index];
    const [photo, depth] = await Promise.all([loader.loadAsync(room.src), loader.loadAsync(room.depth)]);
    if (disposed) {
      photo.dispose();
      depth.dispose();
      return;
    }
    photo.anisotropy = 4;
    depth.generateMipmaps = false;
    depth.minFilter = THREE.LinearFilter;
    renderer.initTexture(photo);
    renderer.initTexture(depth);
    const uniforms = {
      uPhoto: { value: photo },
      uDepth: { value: depth },
      uTan: { value: new THREE.Vector2(TAN_V * room.aspect, TAN_V) },
      uOpacity: { value: 1 },
      uClean: { value: 0 }
    };
    const shared = { uniforms, vertexShader, fragmentShader, side: THREE.DoubleSide, transparent: true };
    // Première passe : la profondeur seule, pour que le fondu ne montre pas ce qui est caché.
    const mask = new THREE.ShaderMaterial({ ...shared, colorWrite: false });
    const paint = new THREE.ShaderMaterial({ ...shared, depthFunc: THREE.LessEqualDepth });
    const group = new THREE.Group();
    [mask, paint].forEach((material, order) => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.frustumCulled = false;
      mesh.renderOrder = order;
      group.add(mesh);
    });
    group.visible = false;
    scene.add(group);
    loaded[index] = {
      group,
      uniforms,
      dispose: () => [photo, depth, mask, paint].forEach((item) => item.dispose())
    };
  }

  let light = false;
  let width = 1;
  let height = 1;
  const resize = () => {
    width = Math.max(host.clientWidth, 1);
    height = Math.max(host.clientHeight, 1);
    renderer.setSize(width, height, false);
  };
  const governor = createGovernor((ratio, slow) => {
    if (slow && !light) {
      // Appareil modeste : un relief plus simple avant de perdre en netteté.
      light = true;
      geometry.dispose();
      geometry = grid(110, 74);
      scene.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) (child as THREE.Mesh).geometry = geometry;
      });
    }
    renderer.setPixelRatio(ratio);
    resize();
  });
  renderer.setPixelRatio(governor.ratio);

  let top = 0;
  let travel = 1;
  const measure = () => {
    const box = (track ?? host).getBoundingClientRect();
    top = box.top + window.scrollY;
    travel = Math.max(track ? box.height - window.innerHeight : box.height, 1);
  };

  const pointer = { x: 0, y: 0 };
  const look = { x: 0, y: 0 };
  const onPointer = (event: PointerEvent) => {
    if (event.pointerType !== "mouse") return;
    pointer.x = (event.clientX / window.innerWidth) * 2 - 1;
    pointer.y = (event.clientY / window.innerHeight) * 2 - 1;
  };
  window.addEventListener("pointermove", onPointer, { passive: true });

  /** Place la caméra dans une pièce ; `u` va de 0 (on entre) à 1 (on sort). */
  function aim(room: Room, u: number, time: number) {
    const aspect = width / height;
    const tanV = Math.min(TAN_V, (TAN_V * room.aspect) / aspect) / OVERSCAN;
    camera.aspect = aspect;
    camera.fov = THREE.MathUtils.radToDeg(Math.atan(tanV) * 2);
    camera.updateProjectionMatrix();
    // Jeu disponible à gauche et à droite : large sur téléphone, où la caméra balaie la pièce.
    const slack = Math.max(TAN_V * room.aspect - tanV * aspect, 0);
    const pan = THREE.MathUtils.clamp(room.focus * 0.6 + (u - 0.5) * 0.7 + look.x * 0.25, -0.75, 0.75);
    // Le cadre glisse dans la photo sans pivoter : les murs restent droits et les bords hors champ.
    camera.projectionMatrix.elements[8] = (pan * slack) / (tanV * aspect);
    const eased = u * u * (3 - 2 * u);
    camera.position.set(look.x * 0.05 + Math.sin(time * 0.35) * 0.018, -look.y * 0.03 + Math.sin(time * 0.5) * 0.008, -eased * room.push);
  }

  const clock = new THREE.Clock();
  let time = 0;
  let step = 0;
  let shown = -1;
  let started = false;
  renderer.autoClear = false;

  function draw(index: number, u: number, opacity: number) {
    const item = loaded[index];
    if (!item) return;
    aim(rooms[index], u, time);
    item.uniforms.uOpacity.value = opacity;
    item.group.children[0].visible = opacity < 1; // passe de profondeur utile au seul fondu
    // La première pièce se nettoie toute seule à l'arrivée ; les suivantes, à mesure que l'on avance.
    item.uniforms.uClean.value = index === 0 ? THREE.MathUtils.smoothstep(time, 0.3, 2.6) : THREE.MathUtils.smoothstep(u, 0.16, 0.6);
    item.group.visible = true;
    renderer.clearDepth();
    renderer.render(scene, camera);
    item.group.visible = false;
  }

  function tick() {
    const elapsed = clock.getDelta();
    governor.frame(elapsed);
    const dt = Math.min(elapsed, 0.2);
    time += dt;
    const ease = 1 - Math.exp(-dt * 5);
    look.x += (pointer.x - look.x) * ease;
    look.y += (pointer.y - look.y) * ease;
    const progress = THREE.MathUtils.clamp((window.scrollY - top) / travel, 0, 1);
    renderer.clear();
    if (rooms.length === 1) {
      step += (progress - step) * ease;
      draw(0, Math.min(0.3 + Math.sin(time * 0.12 - 0.6) * 0.3 + step * 0.6, 1), 1);
      return;
    }
    const target = progress * rooms.length;
    step = started ? step + (target - step) * (1 - Math.exp(-dt * 7)) : target;
    started = true;
    const index = Math.min(Math.floor(step), rooms.length - 1);
    const local = (at: number) => (at === 0 ? step : THREE.MathUtils.clamp((step - at + FADE) / (1 + FADE), 0, 1));
    draw(index, local(index), 1);
    const fade = THREE.MathUtils.smoothstep(step - index, 1 - FADE, 1);
    const next = index + 1;
    if (fade > 0 && next < rooms.length) draw(next, local(next), fade);
    const current = fade > 0.5 && next < rooms.length ? next : index;
    if (current !== shown) {
      shown = current;
      onRoom?.(current);
    }
  }

  let visible = true;
  let ready = false;
  const play = () => {
    clock.getDelta();
    renderer.setAnimationLoop(ready && visible && !document.hidden ? tick : null);
  };
  const resizer = new ResizeObserver(() => {
    resize();
    measure();
  });
  resizer.observe(host);
  resizer.observe(document.body);
  const watcher = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    play();
  });
  watcher.observe(host);
  document.addEventListener("visibilitychange", play);

  load(0)
    .then(async () => {
      if (disposed) return;
      ready = true;
      resize();
      measure();
      play();
      onReady();
      for (let i = 1; i < rooms.length; i++) await load(i);
    })
    .catch(() => {}); // La photo simple reste affichée.

  return {
    dispose() {
      disposed = true;
      renderer.setAnimationLoop(null);
      resizer.disconnect();
      watcher.disconnect();
      window.removeEventListener("pointermove", onPointer);
      document.removeEventListener("visibilitychange", play);
      loaded.forEach((item) => item?.dispose());
      geometry.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    }
  };
}
