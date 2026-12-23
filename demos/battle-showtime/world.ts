// Sky, arena, lights, the scenery of each ambiance and its particles.
import {
  AdditiveBlending, BackSide, BoxGeometry, BufferGeometry, CircleGeometry, Color, ConeGeometry, CylinderGeometry, DirectionalLight,
  DodecahedronGeometry, Float32BufferAttribute, Fog, Group, HemisphereLight, IcosahedronGeometry, InstancedMesh, Matrix4, Mesh,
  Object3D, Quaternion, RingGeometry, Scene, ShaderMaterial, SphereGeometry, TetrahedronGeometry, Vector3,
} from 'three';
import { random } from '../_kit/random';
import type { Ambiance, Drift, Scenery } from './ambiances';
import { flat, lit, part, rim } from './mesh';

interface Particles {
  update(time: number): void;
}

/** Instanced flecks looping inside a box round the arena. */
function drift(parent: Object3D, spec: Drift, seed: number): Particles {
  const r = random(seed);
  const material = flat(spec.color, spec.glow ? 0.9 : 0.8);
  if (spec.glow) material.blending = AdditiveBlending;
  const mesh = new InstancedMesh(new TetrahedronGeometry(spec.size), material, spec.count);
  mesh.frustumCulled = false;
  parent.add(mesh);
  const seeds = Array.from({ length: spec.count }, () => [r.between(-13, 13), r.between(0, spec.height), r.between(-13, 13), r.between(0.6, 1.4)]);
  const matrix = new Matrix4();
  const at = new Vector3();
  const scale = new Vector3();
  const along = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), new Vector3(...spec.fall).normalize());
  const spin = new Quaternion();
  const axis = new Vector3(0.6, 0.8, 0);
  const wrap = (value: number, min: number, size: number) => ((((value - min) % size) + size) % size) + min;
  return {
    update(time) {
      seeds.forEach(([x, y, z, speed], i) => {
        at.set(
          wrap(x + spec.fall[0] * time * speed, -13, 26) + Math.sin(time * speed + i) * 0.15,
          wrap(y + spec.fall[1] * time * speed, 0, spec.height),
          wrap(z + spec.fall[2] * time * speed, -13, 26),
        );
        scale.set(speed, speed * (spec.stretch ?? 1), speed);
        mesh.setMatrixAt(i, matrix.compose(at, spec.stretch ? along : spin.setFromAxisAngle(axis, time * speed * 3 + i), scale));
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

/** Many copies of one shape, placed once. */
function scatter(parent: Object3D, geometry: BufferGeometry, material: Mesh['material'], places: readonly (readonly number[])[], shadows = true) {
  const mesh = new InstancedMesh(geometry, material, places.length);
  const dummy = new Object3D();
  places.forEach(([x, y, z, sx, sy = sx, sz = sx, turn = 0, tilt = 0], i) => {
    dummy.position.set(x, y, z);
    dummy.scale.set(sx, sy, sz);
    dummy.rotation.set(0, turn, tilt);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  });
  mesh.castShadow = mesh.receiveShadow = shadows;
  parent.add(mesh);
  return mesh;
}

/** Points on a ring round the arena. */
function round(seed: number, count: number, from: number, to: number) {
  const r = random(seed);
  return Array.from({ length: count }, (_, i) => {
    const angle = (i / count) * Math.PI * 2 + r.between(-0.2, 0.2);
    const radius = r.between(from, to);
    return { x: Math.cos(angle) * radius, z: Math.sin(angle) * radius, angle, size: r.between(0.7, 1.35), turn: r.between(0, 6), r };
  });
}

interface Decor extends Particles {
  group: Group;
}

function sakura(): Decor {
  const group = new Group();
  const trees = round(3, 17, 14, 21);
  scatter(group, new CylinderGeometry(0.22, 0.42, 1, 6), lit('#4a2c2a'), trees.map((t) => [t.x, 1.5 * t.size, t.z, t.size, 3 * t.size, t.size]));
  const r = random(8);
  const blossoms = trees.flatMap((t) => Array.from({ length: 6 }, () => [t.x + r.between(-1.6, 1.6), 3.2 * t.size + r.between(-0.5, 1.1), t.z + r.between(-1.6, 1.6), r.between(0.8, 1.5), r.between(0.6, 1), r.between(0.8, 1.5), r.between(0, 3)]));
  scatter(group, new IcosahedronGeometry(1, 0), lit('#f29bb4', { glow: '#3a0f1c' }), blossoms, false);

  const lanterns = new InstancedMesh(new CylinderGeometry(0.22, 0.17, 0.42, 6), flat('#ffc476'), 16);
  lanterns.frustumCulled = false;
  group.add(lanterns);
  const spots = round(21, 16, 9, 19).map((p) => [p.x, p.r.between(0, 12), p.z, p.size]);
  const dummy = new Object3D();

  const sparks = new InstancedMesh(new TetrahedronGeometry(0.16), flat('#ffd060'), 60);
  sparks.frustumCulled = false;
  group.add(sparks);
  const colors = ['#ff6a8a', '#ffd060', '#7ad8ff', '#ffffff'].map((c) => new Color(c));
  return {
    group,
    update(time) {
      spots.forEach(([x, y, z, size], i) => {
        dummy.position.set(x + Math.sin(time * 0.4 + i) * 0.4, ((y + time * 0.35) % 12) + 1.5, z);
        dummy.scale.setScalar(size);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        lanterns.setMatrixAt(i, dummy.matrix);
      });
      const burst = Math.floor(time / 4);
      const t = (time % 4) / 1.6;
      const at = random(burst + 40);
      const [bx, by, bz] = [at.between(-18, 18), at.between(8, 13), at.between(-30, -22)];
      for (let i = 0; i < 60; i++) {
        const lat = at.between(-1.2, 1.4);
        const lon = at.between(0, Math.PI * 2);
        const reach = 4.5 * (1 - (1 - Math.min(1, t)) ** 3);
        dummy.position.set(bx + Math.cos(lat) * Math.cos(lon) * reach, by + Math.sin(lat) * reach - t * t, bz + Math.cos(lat) * Math.sin(lon) * reach);
        dummy.scale.setScalar(t < 1 ? 1.4 - t : 0);
        dummy.updateMatrix();
        sparks.setMatrixAt(i, dummy.matrix);
      }
      sparks.material.color.copy(colors[burst % colors.length]);
      lanterns.instanceMatrix.needsUpdate = sparks.instanceMatrix.needsUpdate = true;
    },
  };
}

function storm(): Decor {
  const group = new Group();
  const rocks = round(5, 26, 11.5, 19);
  scatter(group, new DodecahedronGeometry(1), lit('#3c4146'), rocks.map((p) => [p.x, 0.2, p.z, p.size * 1.1, p.size * (p.size > 1.1 ? 3.2 : 1), p.size, p.turn, 0.15]));
  const r = random(9);
  const clouds = Array.from({ length: 46 }, () => [r.between(-30, 30), r.between(10, 14), r.between(-32, 14), r.between(2.5, 5), r.between(0.8, 1.4), r.between(2, 4), r.between(0, 3)]);
  const sky = new Group();
  scatter(sky, new IcosahedronGeometry(1, 0), lit('#45424f'), clouds, false);
  group.add(sky);
  return { group, update: (time) => void (sky.position.x = Math.sin(time * 0.05) * 6) };
}

function inferno(): Decor {
  const group = new Group();
  const volcano = new Group();
  volcano.position.set(-12, 0, -30);
  part(volcano, new CylinderGeometry(3, 13, 11, 9, 1, true), lit('#2a1412'), [0, 5.5, 0]);
  part(volcano, new CircleGeometry(3, 9), flat('#ff7a10'), [0, 10.9, 0], [1, 1, 1], [-Math.PI / 2, 0, 0]);
  for (let i = 0; i < 4; i++) part(volcano, new BoxGeometry(0.5, 1, 0.2), flat('#ff5a10'), [(i - 1.5) * 1.6, 8 - (i % 2), 4.6 + (i % 2) * 0.9], [1, 4 + (i % 3), 1], [-0.72, 0, (i - 1.5) * 0.12]);
  group.add(volcano);
  const rocks = round(11, 30, 11.5, 18);
  scatter(group, new ConeGeometry(1, 2.4, 5), lit('#241514'), rocks.map((p) => [p.x, p.size * 0.8, p.z, p.size * 0.8, p.size, p.size * 0.8, p.turn, 0.1]));
  // Glowing veins spreading over the ground.
  const r = random(13);
  const veins: number[][] = [];
  for (let branch = 0; branch < 14; branch++) {
    let angle = r.between(0, Math.PI * 2);
    let x = Math.cos(angle) * 2;
    let z = Math.sin(angle) * 2;
    for (let i = 0; i < 7; i++) {
      angle += r.between(-0.8, 0.8);
      const nx = x + Math.cos(angle) * 1.1;
      const nz = z + Math.sin(angle) * 1.1;
      veins.push([(x + nx) / 2, 0.012, (z + nz) / 2, 1.16, 1, 0.09 * (1 - i / 9), -angle]);
      x = nx;
      z = nz;
    }
  }
  const glow = flat('#ff5a10');
  scatter(group, new BoxGeometry(1, 0.01, 1), glow, veins, false);
  const low = new Color('#a82a04');
  const high = new Color('#ffb040');
  return { group, update: (time) => void glow.color.lerpColors(low, high, 0.5 + Math.sin(time * 2.4) * 0.35) };
}

function spectral(): Decor {
  const group = new Group();
  part(group, new CircleGeometry(3, 20), new ShaderMaterial({ fragmentShader: 'void main() { gl_FragColor = vec4(0.84, 1.0, 0.89, 1.0); }' }), [-17, 11, -34], [1, 1, 1], [0.25, 0.45, 0]);
  const stones = round(17, 22, 11.5, 17);
  scatter(group, new BoxGeometry(0.9, 1.5, 0.3), lit('#38494a'), stones.map((p) => [p.x, 0.6 * p.size, p.z, p.size, p.size, p.size, -p.angle + Math.PI / 2, p.r.between(-0.2, 0.2)]));
  const candles = round(23, 11, 7.5, 13).map((p) => [p.x, p.r.between(1.2, 3.8), p.z]);
  const wax = scatter(group, new CylinderGeometry(0.09, 0.1, 0.5, 6), lit('#d8d2b8'), candles.map(([x, y, z]) => [x, y, z, 1]), false);
  const flames = scatter(group, new ConeGeometry(0.09, 0.26, 5), flat('#8affc8'), candles.map(([x, y, z]) => [x, y + 0.4, z, 1]), false);
  const mists = [0.25, 0.7, 1.2].map((y, i) => {
    const mist = part(group, new RingGeometry(4 + i * 2, 18 - i, 24), flat('#a6c8c0', 0.07), [0, y, 0], [1, 1, 1], [-Math.PI / 2, 0, 0]);
    mist.castShadow = mist.receiveShadow = false;
    return mist;
  });
  return {
    group,
    update(time) {
      wax.position.y = flames.position.y = Math.sin(time * 0.9) * 0.3;
      mists.forEach((mist, i) => mist.scale.setScalar(1 + Math.sin(time * 0.3 + i * 2) * 0.08));
    },
  };
}

function blizzard(): Decor {
  const group = new Group();
  const pines = round(29, 24, 11.5, 20);
  scatter(group, new CylinderGeometry(0.16, 0.24, 1, 5), lit('#5a4438'), pines.map((p) => [p.x, 0.5, p.z, p.size]));
  scatter(group, new ConeGeometry(1.3, 2, 6), lit('#4d7474'), pines.flatMap((p) => [0, 1, 2].map((i) => [p.x, (1.5 + i * 0.85) * p.size, p.z, p.size * (1 - i * 0.22)])));
  scatter(group, new ConeGeometry(0.75, 0.9, 6), lit('#f4f8ff'), pines.map((p) => [p.x, 3.9 * p.size, p.z, p.size * 0.75]));
  const shards = round(31, 14, 10, 13);
  scatter(group, new ConeGeometry(0.35, 1.6, 4), lit('#bfe4f4', { rough: 0.25 }), shards.map((p) => [p.x, 0.5 * p.size, p.z, p.size, p.size, p.size, p.turn, p.r.between(-0.45, 0.45)]));
  return { group, update: () => {} };
}

const BUILDERS: Record<Scenery, () => Decor> = { sakura, storm, inferno, spectral, blizzard };

export function world(scene: Scene) {
  const fog = new Fog('#000000', 10, 60);
  scene.fog = fog;
  const skyColors = { top: { value: new Color() }, horizon: { value: new Color() } };
  const sky = new Mesh(
    new SphereGeometry(70, 16, 10),
    new ShaderMaterial({
      side: BackSide, depthWrite: false, uniforms: skyColors,
      vertexShader: 'varying float h; void main() { h = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform vec3 top; uniform vec3 horizon; varying float h; void main() { gl_FragColor = vec4(mix(horizon, top, smoothstep(0.0, 0.42, h)), 1.0); \n#include <colorspace_fragment>\n }',
    }),
  );
  scene.add(sky);

  const hemisphere = new HemisphereLight();
  const sun = new DirectionalLight();
  sun.position.set(6, 11, 7);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 1, far: 30 });
  sun.shadow.radius = 4;
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.03;
  const back = new DirectionalLight();
  back.position.set(-5, 5, -9);
  scene.add(hemisphere, sun, back);

  // The arena: a plain, a raised disc of tiles, and the lines of the battle court.
  const groundMaterial = lit('#444444');
  const floorMaterial = lit('#888888');
  const lineMaterial = flat('#ffffff', 0.55);
  const plain = part(scene, new CircleGeometry(65, 40), groundMaterial, [0, -0.3, 0], [1, 1, 1], [-Math.PI / 2, 0, 0]);
  plain.castShadow = false;
  part(scene, new CylinderGeometry(9, 9.6, 0.3, 24), floorMaterial, [0, -0.155, 0]);
  const tiles: number[][] = [];
  const r = random(2);
  for (let ring = 0; ring < 4; ring++) {
    const count = 6 + ring * 8;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + ring * 0.2;
      const d = 1 + ring * 2.1;
      tiles.push([Math.cos(a) * d, -0.02 - r.next() * 0.015, Math.sin(a) * d, r.between(0.8, 1), 1, r.between(0.8, 1), r.between(0, 3)]);
    }
  }
  scatter(scene, new CylinderGeometry(0.82, 0.82, 0.04, 6), floorMaterial, tiles).castShadow = false;
  const flatRing = (inner: number, outer: number, x: number, segments = 48) => {
    const ring = part(scene, new RingGeometry(inner, outer, segments), lineMaterial, [x, 0.012, 0], [1, 1, 1], [-Math.PI / 2, 0, 0]);
    ring.castShadow = false;
  };
  flatRing(8.3, 8.45, 0);
  flatRing(1.55, 1.66, -3);
  flatRing(1.55, 1.66, 3);
  const line = new BufferGeometry();
  line.setAttribute('position', new Float32BufferAttribute([-0.05, 0, -8.3, -0.05, 0, 8.3, 0.05, 0, 8.3, -0.05, 0, -8.3, 0.05, 0, 8.3, 0.05, 0, -8.3], 3));
  line.computeVertexNormals();
  part(scene, line, lineMaterial, [0, 0.013, 0]).castShadow = false;

  const decors = new Map<Scenery, Decor & { drifts: Particles[] }>();
  let current: Scenery | null = null;
  const target = {
    top: new Color(), horizon: new Color(), ground: new Color(), floor: new Color(), line: new Color(), sun: new Color(), back: new Color(),
    fillSky: new Color(), fillGround: new Color(), near: 10, far: 60, sunStrength: 1, fillStrength: 1,
  };

  return {
    /** Changes the ambiance; colours and light slide to it unless `instant`. */
    set(ambiance: Ambiance, instant = false) {
      let decor = decors.get(ambiance.id);
      if (!decor) {
        decor = { ...BUILDERS[ambiance.id](), drifts: [] };
        decor.drifts = ambiance.drifts.map((spec, i) => drift(decor!.group, spec, 100 + i));
        decors.set(ambiance.id, decor);
        scene.add(decor.group);
      }
      for (const [id, other] of decors) other.group.visible = id === ambiance.id;
      current = ambiance.id;
      target.top.set(ambiance.top);
      target.horizon.set(ambiance.horizon);
      target.ground.set(ambiance.ground);
      target.floor.set(ambiance.floor);
      target.line.set(ambiance.line);
      target.sun.set(ambiance.sun.color);
      target.back.set(ambiance.rim);
      target.fillSky.set(ambiance.fill.sky);
      target.fillGround.set(ambiance.fill.ground);
      [target.near, target.far] = ambiance.fog;
      target.sunStrength = ambiance.sun.strength;
      target.fillStrength = ambiance.fill.strength;
      if (instant) this.update(0, 100);
    },
    /** `flash` is the light of a lightning strike or of a critical hit, 0 to 1. */
    update(time: number, seconds: number, flash = 0) {
      const k = Math.min(1, seconds * 3.5);
      skyColors.top.value.lerp(target.top, k);
      skyColors.horizon.value.lerp(target.horizon, k);
      fog.color.copy(skyColors.horizon.value);
      fog.near += (target.near - fog.near) * k;
      fog.far += (target.far - fog.far) * k;
      groundMaterial.color.lerp(target.ground, k);
      floorMaterial.color.lerp(target.floor, k);
      lineMaterial.color.lerp(target.line, k);
      sun.color.lerp(target.sun, k);
      back.color.lerp(target.back, k);
      rim.value.lerp(target.back, k);
      hemisphere.color.lerp(target.fillSky, k);
      hemisphere.groundColor.lerp(target.fillGround, k);
      sun.intensity += (target.sunStrength - sun.intensity) * k;
      back.intensity = 1.4;
      hemisphere.intensity = target.fillStrength + flash * 4;
      const decor = current && decors.get(current);
      if (decor) {
        decor.update(time);
        for (const particles of decor.drifts) particles.update(time);
      }
    },
  };
}
