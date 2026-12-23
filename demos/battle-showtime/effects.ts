// What a move draws on the field: dash trail, projectiles, lightning, the three-act finale, shockwave and burst.
import { AdditiveBlending, BoxGeometry, Color, CylinderGeometry, Group, IcosahedronGeometry, InstancedMesh, Object3D, RingGeometry, TetrahedronGeometry } from 'three';
import { random } from '../_kit/random';
import { flat, part } from './mesh';
import { clamp, type AttackId } from './timeline';

export interface Move {
  id: AttackId;
  side: 1 | -1;
  /** Seconds since the click. */
  t: number;
  hit: number;
  /** The ambiance's own burst colour. */
  moment: string;
}

const COUNT = 90;

export function effects(parent: Object3D) {
  const group = new Group();
  parent.add(group);
  const glowing = (color: string, opacity = 1) => {
    const material = flat(color, Math.min(opacity, 0.99));
    material.blending = AdditiveBlending;
    return material;
  };
  const sparks = new InstancedMesh(new TetrahedronGeometry(0.17), flat('#ffffff'), COUNT);
  const bits = new InstancedMesh(new TetrahedronGeometry(0.15), flat('#ffffff'), COUNT);
  const bolt = new InstancedMesh(new BoxGeometry(0.13, 1, 0.13), flat('#fff6a0'), 24);
  for (const mesh of [sparks, bits, bolt]) {
    mesh.frustumCulled = false;
    group.add(mesh);
  }
  const waves = [0, 1, 2].map(() => {
    const material = glowing('#ffffff', 0.8);
    const wave = part(group, new RingGeometry(0.86, 1, 40), material, [0, 0.06, 0], [1, 1, 1], [-Math.PI / 2, 0, 0]);
    wave.castShadow = wave.receiveShadow = false;
    return { mesh: wave, material };
  });
  const orb = part(group, new IcosahedronGeometry(1, 1), glowing('#ffe27a', 0.85));
  const beam = new Group();
  group.add(beam);
  part(beam, new CylinderGeometry(0.5, 0.22, 1, 9, 1, true), glowing('#ff9a20', 0.55)).castShadow = false;
  part(beam, new CylinderGeometry(0.2, 0.09, 1, 7, 1, true), glowing('#fff6d0', 0.95)).castShadow = false;
  orb.castShadow = false;
  const dummy = new Object3D();
  const color = new Color();
  const place = (mesh: InstancedMesh, i: number, x: number, y: number, z: number, scale: number, tint?: string) => {
    dummy.position.set(x, y, z);
    dummy.rotation.set(i, i * 2.3, 0);
    dummy.scale.setScalar(scale);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    if (tint) mesh.setColorAt(i, color.set(tint));
  };
  const done = (mesh: InstancedMesh) => {
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  };

  return {
    update(move: Move | null) {
      group.visible = !!move;
      if (!move) return;
      const { id, side, t, hit, moment } = move;
      const from = -3 * side;
      const to = 3 * side;
      const after = t - hit;
      sparks.visible = id === 'charge' || id === 'flames' || id === 'finale';
      bolt.visible = id === 'bolt' && after > -0.08 && after < 0.4 && Math.floor(after * 30) % 3 !== 1;
      orb.visible = id === 'finale' && t < hit;
      beam.visible = id === 'finale' && after > -0.35 && after < 0.6;

      if (sparks.visible) {
        const r = random(5);
        for (let i = 0; i < COUNT; i++) {
          const [a, b, c] = [r.next(), r.between(-1, 1), r.between(-1, 1)];
          let k = 0;
          let x = 0;
          let y = 0;
          let z = 0;
          if (id === 'flames') {
            // A stream of flames from the mouth to the target.
            k = clamp((t - 0.55 - a * 0.55) / 0.3, 0, 1);
            x = from + side * 1.6 + (to - from - side * 1.6) * k + b * 0.25 * k;
            y = 1.55 + (1.2 - 1.55) * k + Math.sin(k * Math.PI) * 0.7 + c * 0.35 * k;
            z = b * c * 0.9 * k;
          } else if (id === 'charge') {
            // Dust behind the dash.
            k = clamp((t - hit + 0.45 - a * 0.35) / 0.7, 0, 1);
            x = from + side * a * 4 + b * 0.3;
            y = 0.1 + Math.abs(c) * k * 0.9;
            z = c * 0.8;
          } else {
            // Act one: light gathered from all round into the orb.
            const loop = (t * 1.1 + a) % 1;
            k = t < hit - 0.4 ? loop : 0;
            const reach = 3.2 * (1 - loop);
            x = from + Math.cos(a * 40) * reach;
            y = 2.9 + b * reach * 0.6;
            z = Math.sin(a * 40) * reach;
          }
          place(sparks, i, x, y, z, k > 0 && k < 1 ? (id === 'flames' ? 0.45 + k * 0.85 : id === 'charge' ? 0.55 : 0.9) : 0, id === 'flames' ? (i % 3 ? '#ff7a18' : '#ffd24a') : id === 'charge' ? '#e8d8c0' : '#fff0a8');
        }
        done(sparks);
      }

      if (bolt.visible) {
        const r = random(Math.floor(after * 14) + 3);
        let x = to + r.between(-1, 1);
        let y = 12;
        let z = r.between(-1, 1);
        for (let i = 0; i < 24; i++) {
          const nx = i === 23 ? to : x + (to - x) / (24 - i) + r.between(-0.45, 0.45);
          const ny = y - 11 / 24;
          const nz = i === 23 ? 0 : z - z / (24 - i) + r.between(-0.45, 0.45);
          dummy.position.set((x + nx) / 2, (y + ny) / 2, (z + nz) / 2);
          dummy.lookAt(nx, ny, nz);
          dummy.rotateX(Math.PI / 2);
          dummy.scale.set(1, Math.hypot(nx - x, ny - y, nz - z) * 1.1, 1);
          dummy.updateMatrix();
          bolt.setMatrixAt(i, dummy.matrix);
          [x, y, z] = [nx, ny, nz];
        }
        done(bolt);
      }

      orb.position.set(from, 2.9, 0);
      orb.scale.setScalar(0.15 + clamp(t / (hit - 0.4), 0, 1) * 0.75 + Math.sin(t * 22) * 0.03);
      if (beam.visible) {
        const reach = clamp((after + 0.35) / 0.35, 0, 1);
        const [tx, ty] = [from + (to - from) * reach, 2.9 + (1.1 - 2.9) * reach];
        beam.position.set((from + tx) / 2, (2.9 + ty) / 2, 0);
        const width = (1 - clamp((after - 0.3) / 0.3, 0, 1)) * (1 + Math.sin(t * 60) * 0.12);
        beam.scale.set(width, Math.hypot(tx - from, ty - 2.9), width);
        beam.rotation.set(0, 0, Math.atan2(ty - 2.9, tx - from) - Math.PI / 2);
      }

      waves.forEach(({ mesh: wave, material }, i) => {
        const k = (after - i * 0.12) / 0.55;
        wave.visible = k > 0 && k < 1 && (i === 0 || id === 'finale');
        wave.position.x = to;
        wave.scale.setScalar(0.3 + (1 - (1 - clamp(k, 0, 1)) ** 2) * (id === 'finale' ? 7 : 3.6));
        material.opacity = (1 - clamp(k, 0, 1)) * 0.85;
      });

      bits.visible = after > 0 && after < 1.1;
      if (bits.visible) {
        const r = random(9);
        const own = { charge: '#f4ead8', flames: '#ff9a2a', bolt: '#fff6a0', finale: '#ffe27a' }[id];
        for (let i = 0; i < COUNT; i++) {
          const angle = r.between(0, Math.PI * 2);
          const speed = r.between(1.5, id === 'finale' ? 8 : 5);
          const up = r.between(0.5, 6);
          place(bits, i, to + Math.cos(angle) * speed * after, Math.max(0.05, 1.2 + up * after - 6 * after * after), Math.sin(angle) * speed * after, (1.1 - after) * (i < 40 ? 0.8 : 0.55), i < 40 ? moment : own);
        }
        done(bits);
      }
    },
  };
}
