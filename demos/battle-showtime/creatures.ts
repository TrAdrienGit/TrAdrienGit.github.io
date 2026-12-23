// Two invented creatures and their trainers, built from primitives. They look towards +x.
import { BoxGeometry, ConeGeometry, CylinderGeometry, Group, IcosahedronGeometry, OctahedronGeometry } from 'three';
import { flat, lit, part } from './mesh';

export interface Act {
  /** Seconds of ambient time, for breathing. */
  time: number;
  /** 0 to 1: gathering strength, dashing forward, thrown back, coming out of its ball. */
  charge: number;
  lunge: number;
  recoil: number;
  appear: number;
}

export interface Creature {
  group: Group;
  pose(act: Act): void;
}

const ball = () => new IcosahedronGeometry(1, 1);
const gem = () => new IcosahedronGeometry(1, 0);
const spike = (sides = 5) => new ConeGeometry(1, 1, sides);
const rod = (top: number, bottom: number) => new CylinderGeometry(top, bottom, 1, 6);

/** A heavy four-legged beast with a forge in its chest: horns, back plates and a burning tail. */
export function braisoc(): Creature {
  const group = new Group();
  const body = new Group();
  group.add(body);
  const hide = lit('#c9462c', { rimmed: true });
  const dark = lit('#4a1f22', { rimmed: true });
  const belly = lit('#f0a04a', { rimmed: true });
  const horn = lit('#f4e2c4', { rimmed: true });
  const ember = lit('#ffb020', { glow: '#ff6a00' });

  const torso = new Group();
  torso.position.y = 1.05;
  body.add(torso);
  part(torso, ball(), hide, [0, 0, 0], [1.05, 0.72, 0.74]);
  part(torso, ball(), hide, [0.55, 0.16, 0], [0.7, 0.72, 0.76]);
  part(torso, ball(), belly, [0.35, -0.28, 0], [0.82, 0.45, 0.6]);
  for (let i = 0; i < 4; i++) part(torso, spike(4), dark, [0.55 - i * 0.42, 0.78 - i * 0.07, 0], [0.22, 0.62 - i * 0.08, 0.09], [0, 0, 0.35]);

  const head = new Group();
  head.position.set(1.25, 0.42, 0);
  torso.add(head);
  part(head, gem(), hide, [0.1, 0, 0], [0.48, 0.44, 0.45]);
  part(head, new BoxGeometry(1, 1, 1), dark, [0.5, -0.12, 0], [0.45, 0.24, 0.42]);
  for (const side of [-1, 1]) {
    part(head, spike(), horn, [0, 0.45, side * 0.38], [0.14, 0.75, 0.14], [side * 0.7, 0, -0.5]);
    part(head, gem(), ember, [0.45, 0.08, side * 0.26], [0.08, 0.07, 0.07]);
  }

  for (const [x, z] of [[0.62, 0.52], [0.62, -0.52], [-0.66, 0.5], [-0.66, -0.5]]) {
    part(body, rod(0.26, 0.16), hide, [x, 0.56, z], [1, 0.8, 1]);
    part(body, gem(), dark, [x + 0.07, 0.15, z], [0.27, 0.16, 0.25]);
  }

  const tail = new Group();
  tail.position.set(-0.9, 0.05, 0);
  torso.add(tail);
  part(tail, rod(0.09, 0.2), hide, [-0.36, 0.2, 0], [1, 0.95, 1], [0, 0, 1.05]);
  part(tail, rod(0.06, 0.09), dark, [-0.84, 0.66, 0], [1, 0.6, 1], [0, 0, 0.55]);
  const flame = new Group();
  const tongues = new Group();
  tongues.scale.setScalar(0.72);
  flame.add(tongues);
  flame.position.set(-1.02, 0.96, 0);
  tail.add(flame);
  part(tongues, spike(5), lit('#ff5a14', { glow: '#b32400' }), [0, 0.2, 0], [0.2, 0.46, 0.2]);
  part(tongues, spike(4), ember, [0.13, 0.12, 0.05], [0.11, 0.3, 0.11], [0, 0, -0.45]);
  part(tongues, spike(4), ember, [-0.11, 0.1, -0.05], [0.1, 0.26, 0.1], [0, 0, 0.5]);
  part(tongues, gem(), ember, [0, 0.02, 0], [0.18, 0.14, 0.18]);

  return {
    group,
    pose({ time, charge, lunge, recoil, appear }) {
      const breath = Math.sin(time * 2.1);
      torso.scale.set(1, 1 + breath * 0.025, 1 + breath * 0.02);
      torso.position.y = 1.05 + breath * 0.03 - charge * 0.14;
      head.rotation.z = -charge * 0.45 + recoil * 0.55 + Math.sin(time * 2.1 - 0.8) * 0.04;
      tail.rotation.y = Math.sin(time * 1.4) * 0.3;
      flame.scale.set(1 + charge * 0.3, 1 + Math.sin(time * 11) * 0.14 + charge * 0.7, 1 + charge * 0.3);
      flame.rotation.y = time * 3;
      body.position.x = lunge * 1 - recoil * 0.7 - charge * 0.3;
      body.position.y = Math.sin(lunge * Math.PI) * 0.35;
      body.rotation.z = recoil * 0.22 + charge * 0.06;
      group.scale.setScalar(Math.max(0.001, appear));
    },
  };
}

/** A tall wader of pale frost: long neck, crest, two wings and a fan tail. */
export function galerne(): Creature {
  const group = new Group();
  const body = new Group();
  group.add(body);
  const feather = lit('#7fd0cc', { rimmed: true });
  const pale = lit('#e8f6ee', { rimmed: true });
  const deep = lit('#1f6b78', { rimmed: true });
  const beak = lit('#f2b83c', { rimmed: true });
  const eye = lit('#1a0d14');

  const torso = new Group();
  torso.position.y = 1.45;
  body.add(torso);
  part(torso, ball(), feather, [0, 0, 0], [0.82, 0.55, 0.52], [0, 0, 0.3]);
  part(torso, ball(), pale, [0.24, -0.12, 0], [0.56, 0.42, 0.44], [0, 0, 0.3]);
  for (let i = -2; i <= 2; i++) part(torso, spike(4), i % 2 ? pale : deep, [-1.05, 0.02 + Math.abs(i) * -0.05, i * 0.17], [0.13, 1.05, 0.05], [i * 0.3, 0, 1.75]);

  const neck = new Group();
  neck.position.set(0.55, 0.3, 0);
  torso.add(neck);
  part(neck, rod(0.13, 0.22), feather, [0.14, 0.4, 0], [1, 0.9, 1], [0, 0, -0.35]);
  part(neck, rod(0.11, 0.13), feather, [0.24, 1.02, 0], [1, 0.6, 1], [0, 0, 0.05]);
  const head = new Group();
  head.position.set(0.27, 1.36, 0);
  neck.add(head);
  part(head, gem(), pale, [0.05, 0, 0], [0.32, 0.26, 0.26]);
  part(head, spike(4), beak, [0.56, -0.07, 0], [0.11, 0.66, 0.11], [0, 0, -1.72]);
  for (let i = 0; i < 3; i++) part(head, spike(4), deep, [-0.28 - i * 0.06, 0.26 - i * 0.13, 0], [0.09, 0.7 - i * 0.12, 0.04], [0, 0, 0.9 + i * 0.35]);
  for (const side of [-1, 1]) part(head, gem(), eye, [0.18, 0.05, side * 0.23], [0.06, 0.06, 0.05]);

  const wings = [-1, 1].map((side) => {
    const wing = new Group();
    wing.position.set(0.1, 0.16, side * 0.46);
    torso.add(wing);
    part(wing, new OctahedronGeometry(1), deep, [-0.35, -0.04, side * 0.1], [0.82, 0.3, 0.09], [0, side * 0.18, 0.22]);
    for (let i = 0; i < 4; i++) part(wing, spike(4), i % 2 ? feather : pale, [-0.72 - i * 0.14, -0.12 - i * 0.11, side * 0.12], [0.1, 0.8, 0.035], [0, 0, 1.85 + i * 0.17]);
    return wing;
  });

  for (const side of [-1, 1]) {
    part(body, rod(0.055, 0.045), beak, [0.02, 0.78, side * 0.24], [1, 0.62, 1], [0, 0, 0.3]);
    part(body, rod(0.045, 0.055), beak, [0, 0.3, side * 0.24], [1, 0.55, 1], [0, 0, -0.3]);
    part(body, spike(3), beak, [0.24, 0.06, side * 0.24], [0.11, 0.45, 0.11], [0, 0, -1.57]);
  }

  return {
    group,
    pose({ time, charge, lunge, recoil, appear }) {
      const breath = Math.sin(time * 1.7 + 1.4);
      torso.position.y = 1.45 + breath * 0.045 + charge * 0.15;
      neck.rotation.z = Math.sin(time * 1.7) * 0.05 + charge * 0.35 - lunge * 0.55 + recoil * 0.4;
      head.rotation.z = -charge * 0.3 + lunge * 0.3;
      wings.forEach((wing, i) => {
        const side = i ? 1 : -1;
        wing.rotation.x = -side * (0.08 + breath * 0.05 + charge * 1.15 + Math.sin(lunge * Math.PI) * 0.9 + recoil * 0.6);
      });
      body.position.x = lunge * 1 - recoil * 0.7;
      body.position.y = Math.sin(lunge * Math.PI) * 0.8 + charge * 0.1;
      body.rotation.z = recoil * 0.25 - lunge * 0.12;
      group.scale.setScalar(Math.max(0.001, appear));
    },
  };
}

/** A small blocky trainer, holding a red orb. */
export function trainer(coat: string, hair: string): Group {
  const group = new Group();
  const cube = () => new BoxGeometry(1, 1, 1);
  const cloth = lit(coat, { rimmed: true });
  const skin = lit('#d9a47c', { rimmed: true });
  const dark = lit('#2a2028');
  for (const side of [-1, 1]) {
    part(group, cube(), dark, [0, 0.36, side * 0.14], [0.22, 0.72, 0.22]);
    part(group, cube(), cloth, [0, 1.04, side * 0.36], [0.2, 0.64, 0.18], [side * -0.12, 0, 0]);
  }
  part(group, cube(), cloth, [0, 1.07, 0], [0.3, 0.72, 0.52]);
  part(group, cube(), skin, [0, 1.66, 0], [0.4, 0.4, 0.4]);
  part(group, cube(), lit(hair, { rimmed: true }), [-0.04, 1.9, 0], [0.48, 0.16, 0.48]);
  part(group, gem(), flat('#e8453c'), [0.12, 0.66, 0.42], [0.1, 0.1, 0.1]);
  return group;
}
