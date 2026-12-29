import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { createGovernor } from "@/components/landing/quality";
import { createSoapMaterial } from "@/components/landing/soap";
import type { PageTheme } from "@/components/landing/page-theme";

/*
 * En-tête 3D des pages intérieures : un objet du métier arrive sale, une ligne de lumière le nettoie.
 * Toutes les formes sont calculées ici : aucun modèle à télécharger.
 */

type Kit = ReturnType<typeof createKit>;

/** Rend une matière « salissable » : sous la hauteur `clean`, elle est couverte de crasse. */
function soil(material: THREE.MeshStandardMaterial, clean: { value: number }) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uClean = clean;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vSoil;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvSoil = (modelMatrix * vec4(position, 1.0)).xyz;");
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec3 vSoil; uniform float uClean;
        float soilHash(vec3 p) { return fract(sin(dot(p, vec3(12.99, 78.23, 37.72))) * 43758.55); }
        float soilNoise(vec3 p) {
          vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(mix(soilHash(i), soilHash(i + vec3(1,0,0)), f.x), mix(soilHash(i + vec3(0,1,0)), soilHash(i + vec3(1,1,0)), f.x), f.y),
            mix(mix(soilHash(i + vec3(0,0,1)), soilHash(i + vec3(1,0,1)), f.x), mix(soilHash(i + vec3(0,1,1)), soilHash(i + vec3(1,1,1)), f.x), f.y), f.z);
        }`
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        float soilY = abs(vSoil.y);
        float dirty = smoothstep(uClean + 0.05, uClean - 0.05, soilY);
        if (dirty > 0.002) { // surface propre : aucun calcul
        float spots = soilNoise(vSoil * 3.2) * 0.6 + soilNoise(vSoil * 11.0) * 0.4;
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.06, 0.038, 0.02), vec3(0.27, 0.2, 0.12), spots), dirty * (0.84 + spots * 0.14));
        }`
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        totalEmissiveRadiance *= 1.0 - dirty * 0.88;
        totalEmissiveRadiance += vec3(0.4, 0.68, 1.0) * smoothstep(0.09, 0.0, abs(soilY - uClean)) * 2.2;`
      );
  };
  return material;
}

function createKit(clean: { value: number }) {
  const std = (options: THREE.MeshStandardMaterialParameters) => soil(new THREE.MeshStandardMaterial(options), clean);
  const mat = {
    white: std({ color: "#eef3ff", roughness: 0.38 }),
    soft: std({ color: "#c3d7fb", roughness: 0.85 }),
    blue: std({ color: "#1d6fe0", roughness: 0.28, metalness: 0.15 }),
    navy: std({ color: "#27477f", roughness: 0.4, metalness: 0.2 }),
    chrome: std({ color: "#f2f6ff", roughness: 0.18, metalness: 0.9 }),
    dark: std({ color: "#101f3d", roughness: 0.55 }),
    light: std({ color: "#8fbcff", emissive: "#5b9bff", emissiveIntensity: 1.1, roughness: 0.4 }),
    warm: std({ color: "#ffe2ae", emissive: "#ffc56b", emissiveIntensity: 1, roughness: 0.5 }),
    leaf: std({ color: "#3f9b78", roughness: 0.7 }),
    glass: std({ color: "#a9ccff", roughness: 0.05, metalness: 0.3, transparent: true, opacity: 0.36, depthWrite: false, side: THREE.DoubleSide })
  };
  type Mat = keyof typeof mat;
  const group = new THREE.Group();
  const add = (geometry: THREE.BufferGeometry, material: Mat, x: number, y: number, z: number, parent: THREE.Object3D = group) => {
    const mesh = new THREE.Mesh(geometry, mat[material]);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };
  return {
    group,
    mat,
    /** Pavé aux arêtes douces ; y est la hauteur de sa base. */
    box: (w: number, h: number, d: number, x: number, y: number, z: number, material: Mat, parent?: THREE.Object3D) =>
      add(new RoundedBoxGeometry(w, h, d, 3, Math.min(w, h, d) * 0.18), material, x, y + h / 2, z, parent),
    tube: (top: number, bottom: number, h: number, x: number, y: number, z: number, material: Mat, parent?: THREE.Object3D) =>
      add(new THREE.CylinderGeometry(top, bottom, h, 40), material, x, y + h / 2, z, parent),
    ball: (r: number, x: number, y: number, z: number, material: Mat, parent?: THREE.Object3D) =>
      add(new THREE.SphereGeometry(r, 32, 20), material, x, y, z, parent),
    /** Pièce composée : ses éléments arrivent ensemble. */
    part: (x = 0, y = 0, z = 0) => {
      const part = new THREE.Group();
      part.position.set(x, y, z);
      group.add(part);
      return part;
    }
  };
}

const LOGO = [2.2, 2, 1.83, 1.66, 1.49, 1.32, 1.15, 0.98, 3.5, 3.32, 3.12, 2.92, 2.72, 2.52, 2.32, 2.12, 1.92];
type Animate = (time: number) => void;

const builders: Record<PageTheme, (kit: Kit) => Animate | void> = {
  logo({ box }) {
    LOGO.forEach((h, i) => box(0.15, h, 0.15, (i - 8) * 0.24, 0, 0, i >= 8 ? "blue" : "chrome"));
  },
  bureau({ box, tube, ball, part }) {
    box(3.6, 0.12, 1.6, 0, 1.25, 0, "white");
    [-1.6, 1.6].forEach((x) => box(0.12, 1.25, 1.4, x, 0, 0, "navy"));
    const screen = part(-0.25, 1.37, -0.3);
    tube(0.3, 0.34, 0.05, 0, 0, 0, "chrome", screen);
    box(0.1, 0.4, 0.08, 0, 0, 0, "chrome", screen);
    box(1.7, 1.05, 0.08, 0, 0.32, 0, "dark", screen);
    LOGO.forEach((h, i) => box(0.045, h * 0.2, 0.03, (i - 8) * 0.072, 0.48, 0.06, "light", screen));
    box(1.1, 0.05, 0.36, -0.25, 1.37, 0.4, "soft");
    tube(0.12, 0.1, 0.24, 0.8, 1.37, 0.35, "blue");
    const plant = part(1.35, 1.37, -0.3);
    tube(0.2, 0.15, 0.3, 0, 0, 0, "white", plant);
    [[0, 0.5, 0, 0.24], [-0.17, 0.42, 0.08, 0.17], [0.16, 0.46, 0.06, 0.18], [0.02, 0.72, -0.03, 0.16]].forEach(([x, y, z, r]) => ball(r, x, y, z, "leaf", plant));
    const chair = part(-0.2, 0, 1.45);
    chair.rotation.y = 0.5;
    tube(0.45, 0.5, 0.06, 0, 0, 0, "chrome", chair);
    tube(0.05, 0.05, 0.7, 0, 0.05, 0, "chrome", chair);
    box(0.95, 0.16, 0.9, 0, 0.72, 0, "blue", chair);
    box(0.9, 0.95, 0.13, 0, 0.98, 0.42, "blue", chair);
  },
  logement({ box, tube, part }) {
    box(3, 1.7, 0.16, 0, 0, -1.35, "navy");
    box(2.8, 0.35, 2.9, 0, 0.12, 0.1, "navy");
    box(2.7, 0.42, 2.8, 0, 0.45, 0.1, "white");
    box(2.82, 0.24, 1.75, 0, 0.72, 0.68, "soft");
    box(2.86, 0.14, 0.55, 0, 0.9, -0.1, "blue");
    [-0.66, 0.66].forEach((x) => {
      const pillow = box(1.1, 0.3, 0.6, x, 0.9, -0.85, "white");
      pillow.rotation.x = 0.45;
    });
    [-1.95, 1.95].forEach((x) => {
      const side = part(x, 0, -1);
      box(0.65, 0.7, 0.65, 0, 0, 0, "white", side);
      tube(0.04, 0.12, 0.35, 0, 0.7, 0, "chrome", side);
      tube(0.17, 0.28, 0.36, 0, 1.02, 0, "warm", side);
    });
  },
  boutique({ box, part }) {
    box(3.9, 0.16, 1.9, 0, 0, 0, "navy");
    box(3.9, 2.7, 0.14, 0, 0.16, -0.85, "white");
    [-1.85, 1.85].forEach((x) => box(0.16, 2.7, 1.75, x, 0.16, 0, "white"));
    box(3.9, 0.6, 1.8, 0, 2.86, 0, "navy");
    LOGO.forEach((h, i) => box(0.05, h * 0.1, 0.05, (i - 8) * 0.09, 2.98, 0.93, "light"));
    box(2.1, 1.9, 0.05, -0.65, 0.4, 0.84, "glass");
    const door = part(0.55, 0.16, 0.86);
    box(1.15, 2.1, 0.06, 0.6, 0, 0, "glass", door);
    box(0.05, 0.6, 0.08, 0.2, 0.75, 0.06, "chrome", door);
    [0.75, 1.4].forEach((y) => {
      box(1.9, 0.06, 0.4, -0.65, y, -0.5, "soft");
      [-1.3, -0.85, -0.4, 0.05].forEach((x, i) => box(0.24, 0.28, 0.2, x, y + 0.06, -0.5, i % 2 ? "blue" : "light"));
    });
    const awning = part(0, 2.75, 0.95);
    awning.rotation.x = 0.5;
    for (let i = 0; i < 9; i++) box(0.43, 0.06, 1, -1.72 + i * 0.43, 0, 0.45, i % 2 ? "white" : "blue", awning);
  },
  voiture({ box, tube, ball, part }) {
    box(4, 0.62, 1.7, 0, 0.42, 0, "blue");
    box(2.2, 0.66, 1.46, -0.15, 1, 0, "glass");
    box(1.95, 0.1, 1.42, -0.15, 1.6, 0, "blue");
    [-1.18, -0.15, 0.88].forEach((x) => box(0.09, 0.62, 1.48, x, 1.02, 0, "blue"));
    [0.35, -0.75].forEach((x) => box(0.45, 0.6, 1.1, x, 0.95, 0, "soft"));
    [-0.55, 0.55].forEach((z) => {
      ball(0.15, 1.95, 0.8, z, "warm");
      box(0.08, 0.16, 0.34, -1.98, 0.74, z, "light");
    });
    box(0.1, 0.16, 1.7, 2, 0.42, 0, "chrome");
    const wheels = [-1.25, 1.25].flatMap((x) => [-0.82, 0.82].map((z) => {
      const wheel = part(x, 0.42, z);
      wheel.rotation.x = Math.PI / 2;
      tube(0.42, 0.42, 0.28, 0, -0.14, 0, "dark", wheel);
      tube(0.24, 0.24, 0.3, 0, -0.15, 0, "chrome", wheel);
      [0, 1, 2].forEach((i) => (box(0.5, 0.32, 0.06, 0, -0.16, 0, "navy", wheel).rotation.y = (i * Math.PI) / 3));
      return wheel;
    }));
    return (time) => wheels.forEach((wheel) => (wheel.rotation.y = time * 0.7));
  },
  vitre({ box, part }) {
    [-1.5, 0, 1.5].forEach((x) => box(0.14, 3.3, 0.18, x, 0.1, 0, "white"));
    [0, 1.62, 3.25].forEach((y) => box(3.14, 0.14, 0.18, 0, y, 0, "white"));
    [-0.75, 0.75].forEach((x) => [0.12, 1.74].forEach((y) => box(1.4, 1.52, 0.04, x, y, 0, "glass")));
    box(3.6, 0.12, 0.7, 0, -0.02, 0.2, "navy");
    const squeegee = part(0, 1.8, 0.22);
    box(1.1, 0.08, 0.1, 0, 0, 0, "dark", squeegee);
    box(1.0, 0.1, 0.12, 0, -0.08, 0.02, "chrome", squeegee);
    box(0.13, 0.95, 0.13, 0, -1, 0.05, "blue", squeegee);
    return (time) => {
      squeegee.position.x = Math.sin(time * 0.9) * 0.9;
      squeegee.rotation.z = Math.cos(time * 0.9) * -0.25;
    };
  },
  restaurant({ box, tube, ball, part }) {
    tube(0.6, 0.7, 0.08, 0, 0, 0, "navy");
    tube(0.08, 0.08, 1.3, 0, 0, 0, "chrome");
    tube(1.45, 1.45, 0.1, 0, 1.3, 0, "white");
    [-0.75, 0.75].forEach((x) => {
      const seat = part(x, 1.4, 0.1);
      tube(0.42, 0.34, 0.05, 0, 0, 0, "soft", seat);
      box(0.04, 0.03, 0.5, -0.52, 0, 0, "chrome", seat);
      box(0.04, 0.03, 0.5, 0.52, 0, 0, "chrome", seat);
      tube(0.12, 0.1, 0.03, 0.1, 0, -0.65, "chrome", seat);
      tube(0.015, 0.015, 0.3, 0.1, 0, -0.65, "chrome", seat);
      tube(0.15, 0.08, 0.3, 0.1, 0.3, -0.65, "glass", seat);
    });
    const dome = part(0, 1.4, -0.15);
    tube(0.36, 0.36, 0.04, 0, 0, 0, "chrome", dome);
    ball(0.3, 0, 0.06, 0, "chrome", dome).scale.y = 0.85;
    ball(0.05, 0, 0.36, 0, "blue", dome);
    [-1, 1].forEach((side) => {
      const chair = part(side * 1.85, 0, 0.1);
      box(0.8, 0.12, 0.8, 0, 0.75, 0, "blue", chair);
      box(0.1, 1, 0.8, side * 0.38, 0.85, 0, "blue", chair);
      [-0.32, 0.32].forEach((x) => [-0.32, 0.32].forEach((z) => box(0.07, 0.75, 0.07, x, 0, z, "chrome", chair)));
    });
    const lamp = part(0, 2.75, 0);
    tube(0.015, 0.015, 1.4, 0, 0.35, 0, "chrome", lamp);
    tube(0.12, 0.45, 0.36, 0, 0, 0, "warm", lamp);
  },
  immeuble({ box, part, mat }) {
    const towers = [
      [-1.75, -0.5, 1, 1.7, 1, "white"],
      [-0.6, -0.7, 1.05, 2.6, 1.05, "navy"],
      [0.6, -0.6, 1.05, 3.5, 1.05, "blue"],
      [1.75, -0.5, 0.95, 2.2, 0.95, "white"],
      [-1.15, 0.75, 1.05, 1.05, 0.9, "soft"],
      [1.2, 0.8, 1.15, 1.3, 0.9, "navy"]
    ] as const;
    const pane = new THREE.BoxGeometry(0.15, 0.18, 0.04);
    towers.forEach(([x, z, w, h, d, material]) => {
      const tower = part(x, 0, z);
      box(w, h, d, 0, 0, 0, material, tower);
      const columns = 4;
      const rows = Math.floor((h - 0.25) / 0.34);
      const windows = new THREE.Mesh(pane, mat.light);
      for (let r = 0; r < rows; r++)
        for (let c = 0; c < columns; c++) {
          const front = windows.clone();
          front.position.set(((c + 0.5) / columns - 0.5) * w * 0.86, 0.28 + r * 0.34, d / 2);
          const right = windows.clone();
          right.position.set(w / 2, front.position.y, ((c + 0.5) / columns - 0.5) * d * 0.86);
          right.rotation.y = Math.PI / 2;
          tower.add(front, right);
        }
    });
    box(4.8, 0.08, 3, 0, 0, 0, "dark");
  },
  chantier({ box, tube, ball, part }) {
    const bucket = part(-0.9, 0, 0.2);
    tube(0.92, 0.7, 1.35, 0, 0, 0, "blue", bucket);
    tube(0.98, 0.98, 0.12, 0, 1.3, 0, "white", bucket);
    for (let i = 0; i < 46; i++) ball(0.11 + (i % 5) * 0.03, Math.cos(i * 2.4) * Math.sqrt(i / 46) * 0.8, 1.42 + (1 - i / 46) * 0.42 + (i % 3) * 0.05, Math.sin(i * 2.4) * Math.sqrt(i / 46) * 0.8, "white", bucket);
    const spray = part(1, 0, 0.55);
    tube(0.42, 0.45, 1.15, 0, 0, 0, "light", spray);
    tube(0.15, 0.4, 0.3, 0, 1.15, 0, "light", spray);
    box(0.34, 0.24, 0.3, 0, 1.45, 0, "white", spray);
    box(0.4, 0.13, 0.16, -0.32, 1.54, 0, "white", spray);
    box(0.07, 0.3, 0.12, -0.2, 1.22, 0, "navy", spray).rotation.z = -0.35;
    const mop = part(0.5, 0, -0.9);
    mop.rotation.z = -0.2;
    tube(0.06, 0.06, 3.1, 0, 0.2, 0, "chrome", mop);
    box(1.3, 0.16, 0.45, 0, 0.05, 0, "soft", mop);
    [0, 1, 2].forEach((i) => box(0.8, 0.13, 0.6, 1.95, i * 0.14, -0.1, i % 2 ? "white" : "blue"));
  },
  contact({ box, ball, part }) {
    const phone = part(-0.55, 0.15, 0);
    box(1.6, 3.1, 0.2, 0, 0, 0, "dark", phone);
    box(1.44, 2.86, 0.04, 0, 0.12, 0.1, "white", phone);
    LOGO.forEach((h, i) => box(0.04, h * 0.17, 0.03, (i - 8) * 0.062, 2.05, 0.14, "blue", phone));
    [[-0.15, 1.45, "soft"], [0.15, 1.02, "blue"], [-0.15, 0.59, "soft"]].forEach(([x, y, m]) => box(0.95, 0.3, 0.04, x as number, y as number, 0.13, m as "soft" | "blue", phone));
    const talk = part(1.35, 1.75, 0.35);
    box(1.6, 0.95, 0.26, 0, 0, 0, "blue", talk);
    const tail = box(0.34, 0.34, 0.2, -0.5, -0.17, 0, "blue", talk);
    tail.rotation.z = Math.PI / 4;
    const dots = [-0.4, 0, 0.4].map((x) => ball(0.12, x, 0.48, 0.15, "white", talk));
    dots.forEach((dot) => (dot.userData.live = true));
    return (time) => {
      dots.forEach((dot, i) => (dot.position.y = 0.48 + Math.max(0, Math.sin(time * 3.2 - i * 0.7)) * 0.13));
      talk.rotation.z = Math.sin(time * 0.9) * 0.05;
    };
  }
};

/** Fond en une seule forme par matière tout ce qui bouge ensemble : bien moins de dessins par image. */
function weld(world: THREE.Group) {
  const loose = world.children.filter((child) => (child as THREE.Mesh).isMesh);
  if (loose.length > LOGO.length) {
    for (let i = 0; i < loose.length; i += 5) {
      const bucket = new THREE.Group();
      bucket.add(...loose.slice(i, i + 5));
      world.add(bucket);
    }
  }
  world.children.forEach((part) => {
    if ((part as THREE.Mesh).isMesh) return;
    const byMaterial = new Map<THREE.Material, THREE.Mesh[]>();
    part.children.forEach((child) => {
      if (child.userData.live) return;
      const mesh = child as THREE.Mesh;
      const material = mesh.material as THREE.Material;
      byMaterial.set(material, [...(byMaterial.get(material) ?? []), mesh]);
    });
    byMaterial.forEach((meshes, material) => {
      if (meshes.length < 2) return;
      const pieces = meshes.map((mesh) => {
        mesh.updateMatrix();
        const piece = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
        return piece.applyMatrix4(mesh.matrix);
      });
      const merged = mergeGeometries(pieces);
      pieces.forEach((piece) => piece.dispose());
      if (!merged) return;
      meshes.forEach((mesh) => {
        part.remove(mesh);
        mesh.geometry.dispose();
      });
      part.add(new THREE.Mesh(merged, material));
    });
  });
}

export function createPageScene(host: HTMLElement, theme: PageTheme, reducedMotion: boolean, onReady: () => void): { dispose: () => void } {
  const coarse = window.matchMedia("(pointer: coarse)").matches;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  const canvas = renderer.domElement;
  canvas.style.cssText = "display:block;width:100%;height:100%;touch-action:pan-y";
  canvas.setAttribute("aria-hidden", "true");
  host.appendChild(canvas);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = env;
  scene.environmentIntensity = 0.6;
  const key = new THREE.DirectionalLight("#ffffff", 2.2);
  key.position.set(4, 7, 6);
  const rim = new THREE.PointLight("#1d6fe0", 40, 14);
  rim.position.set(-3, 3, -4);
  scene.add(key, rim);
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 50);

  const clean = { value: -0.2 };
  const kit = createKit(clean);
  const animate = builders[theme](kit);
  const world = kit.group;
  weld(world);
  const top = new THREE.Box3().setFromObject(world).max.y;
  const parts = world.children.map((object, i) => ({ object, y: object.position.y, delay: 0.1 + (i / world.children.length) * 0.9 }));

  // Reflet : les mêmes objets, retournés, vus à travers un sol translucide.
  const stage = new THREE.Group();
  const mirror = world.clone();
  const mirrored = new THREE.Group();
  mirrored.scale.y = -1;
  mirrored.add(mirror);
  stage.add(world, mirrored);
  scene.add(stage);
  const twins: [THREE.Object3D, THREE.Object3D][] = [];
  const pair = (a: THREE.Object3D, b: THREE.Object3D) => {
    twins.push([a, b]);
    a.children.forEach((child, i) => pair(child, b.children[i]));
  };
  if (animate) pair(world, mirror);
  else world.children.forEach((child, i) => twins.push([child, mirror.children[i]]));

  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(9, 64),
    new THREE.ShaderMaterial({
      transparent: true,
      vertexShader: "varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `varying vec2 vP;
        void main() {
          float r = length(vP);
          vec2 g = abs(fract(vP * 0.8) - 0.5);
          float line = smoothstep(0.485, 0.5, max(g.x, g.y)) * smoothstep(6.5, 1.0, r) * 0.3;
          gl_FragColor = vec4(mix(vec3(0.043, 0.09, 0.188), vec3(0.45, 0.66, 1.0), line), 0.8 * smoothstep(8.8, 3.2, r));
        }`
    })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.renderOrder = 1;
  scene.add(floor);

  const soap = createSoapMaterial();
  const sphere = new THREE.SphereGeometry(1, 28, 18);
  const bubbles = Array.from({ length: coarse ? 9 : 20 }, (_, i) => {
    const mesh = new THREE.Mesh(sphere, soap);
    const x = Math.sin(i * 12.9) * 3.6;
    mesh.position.set(x, ((i * 0.77) % 1) * 4.6, Math.cos(i * 7.3) * 2.2);
    mesh.scale.setScalar(0.06 + Math.abs(Math.sin(i * 4.7)) * 0.2);
    mesh.renderOrder = 3;
    scene.add(mesh);
    return { mesh, x, speed: 0.16 + Math.abs(Math.sin(i * 3.1)) * 0.28 };
  });
  const foam = Array.from({ length: coarse ? 18 : 40 }, () => {
    const mesh = new THREE.Mesh(sphere, soap);
    mesh.visible = false;
    mesh.renderOrder = 3;
    scene.add(mesh);
    return { mesh, velocity: new THREE.Vector3(), life: 0, size: 0 };
  });
  let foamIndex = 0;
  const spray = (y: number, power: number) => {
    const f = foam[foamIndex++ % foam.length];
    const angle = Math.random() * 6.28;
    f.mesh.position.set(Math.cos(angle) * 1.7, y, Math.sin(angle) * 1.1);
    f.velocity.set(Math.cos(angle) * power, 0.3 + Math.random() * power, Math.sin(angle) * power);
    f.size = 0.04 + Math.random() * 0.1;
    f.life = 1;
  };

  const look = new THREE.Vector2();
  let time = 0;
  let sweepAt = 1.5;
  const move = (event: PointerEvent) => {
    if (event.pointerType !== "mouse") return;
    look.set((event.clientX / window.innerWidth) * 2 - 1, (event.clientY / window.innerHeight) * 2 - 1);
  };
  window.addEventListener("pointermove", move, { passive: true });
  // Un clic ou un toucher resalit l'objet, qui se nettoie de nouveau.
  const again = () => {
    if (!reducedMotion && time > sweepAt + 2.6) sweepAt = time + 0.35;
  };
  canvas.addEventListener("click", again);

  const resize = () => {
    const width = host.clientWidth || 1;
    const height = host.clientHeight || 1;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    const distance = Math.max(10.2, 11.6 / camera.aspect);
    camera.position.set(0, distance * 0.27 + 0.6, distance);
    camera.lookAt(0, 1.45, 0);
    camera.updateProjectionMatrix();
  };
  const governor = createGovernor((ratio) => {
    renderer.setPixelRatio(ratio);
    resize();
  });
  renderer.setPixelRatio(governor.ratio);
  resize();

  let frame = 0;
  let hostTop = 0; // position dans la page, relevée hors de la boucle d'images
  const measure = () => {
    hostTop = host.getBoundingClientRect().top + window.scrollY;
  };
  const clock = new THREE.Clock();
  const draw = () => {
    const sweep = reducedMotion ? 1 : THREE.MathUtils.clamp((time - sweepAt) / 2.4, 0, 1);
    const eased = sweep * sweep * (3 - 2 * sweep);
    clean.value = THREE.MathUtils.lerp(top + 0.25, -0.25, eased);
    parts.forEach(({ object, y, delay }) => {
      const t = reducedMotion ? 1 : THREE.MathUtils.clamp((time - delay) / 0.7, 0, 1);
      const back = 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2);
      object.position.y = y + (1 - back) * 5;
    });
    animate?.(reducedMotion ? 0 : time);
    twins.forEach(([a, b]) => {
      b.position.copy(a.position);
      b.rotation.copy(a.rotation);
    });
    renderer.render(scene, camera);
  };
  const tick = () => {
    frame = requestAnimationFrame(tick);
    const elapsed = clock.getDelta();
    governor.frame(elapsed);
    const dt = Math.min(elapsed, 0.05);
    time += dt;
    const scroll = THREE.MathUtils.clamp((window.scrollY - hostTop) / Math.max(host.clientHeight, 1), 0, 1);
    const turn = -0.5 + Math.sin(time * 0.35) * 0.22 + look.x * 0.45 + scroll * 1.6;
    stage.rotation.y += (turn - stage.rotation.y) * 0.06;
    stage.rotation.x += (look.y * 0.05 - stage.rotation.x) * 0.06;
    if (time > sweepAt && time < sweepAt + 2.4 && Math.random() < 0.4) spray(Math.max(0.1, clean.value), 0.8);
    bubbles.forEach(({ mesh, x, speed }) => {
      mesh.position.y += speed * dt;
      mesh.position.x = x + Math.sin(time * 0.8 + x) * 0.2;
      if (mesh.position.y > 5) mesh.position.y = 0;
    });
    foam.forEach((f) => {
      f.life -= dt * 0.6;
      f.mesh.visible = f.life > 0;
      if (!f.mesh.visible) return;
      f.velocity.multiplyScalar(1 - dt * 1.2);
      f.mesh.position.addScaledVector(f.velocity, dt);
      f.mesh.scale.setScalar(f.size * Math.min(1, (1 - f.life) * 6) * Math.min(1, f.life * 5));
    });
    draw();
  };

  let visible = true;
  let ready = false;
  const play = () => {
    cancelAnimationFrame(frame);
    if (!ready) return;
    if (reducedMotion) {
      stage.rotation.y = -0.5;
      draw();
    } else if (visible && !document.hidden) {
      clock.getDelta();
      tick();
    }
  };
  stage.rotation.y = -1.6;
  const resizer = new ResizeObserver(() => {
    resize();
    measure();
    if (reducedMotion && ready) draw();
  });
  resizer.observe(host);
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
  renderer.compileAsync(scene, camera).then(begin, begin);

  return {
    dispose() {
      disposed = true;
      cancelAnimationFrame(frame);
      watcher.disconnect();
      resizer.disconnect();
      document.removeEventListener("visibilitychange", play);
      window.removeEventListener("pointermove", move);
      scene.traverse((object) => {
        const mesh = object as THREE.Mesh;
        mesh.geometry?.dispose();
        if (mesh.material) (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).forEach((m) => m.dispose());
      });
      env.dispose();
      pmrem.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    }
  };
}
