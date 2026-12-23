import { describe, expect, it } from 'vitest';
import { activeObjects, initialState, run } from '../../../demos/drap-physique/commands';
import {
  arrange, basis, buildCloth, collider, corners, drawnLinks, linkCount, mesh, OBJECTS, pickFront, ray, restiffen, side, toObj, type Camera,
} from '../../../demos/drap-physique/scene';

const setup = () => ({ state: initialState(), cloth: buildCloth(12, 'canvas') });
const held = (cloth: ReturnType<typeof buildCloth>) => [...cloth.fixed].filter(Boolean).length;

describe('Drap_Physique demo console', () => {
  it('locks the four corners, and only two of them for a side', () => {
    const { state, cloth } = setup();
    expect(run('lockCorner', state, cloth).lines).toEqual(['Corner locked']);
    expect(corners(cloth).map((i) => cloth.fixed[i])).toEqual([1, 1, 1, 1]);
    run('unlockCorner', state, cloth);
    expect(held(cloth)).toBe(0);
    run('lockSide', state, cloth);
    expect(held(cloth)).toBe(2);
    expect(side(cloth).every((i) => cloth.fixed[i])).toBe(true);
    run('unlockSide', state, cloth);
    expect(held(cloth)).toBe(0);
  });

  it('fixes a vertex from its grid position and refuses one outside', () => {
    const { state, cloth } = setup();
    run('  fixVertex 3 2 ', state, cloth);
    expect(cloth.fixed[cloth.index(3, 2)]).toBe(1);
    run('unlockVertex 3 2', state, cloth);
    expect(held(cloth)).toBe(0);
    expect(run('fixVertex 12 0', state, cloth).lines).toEqual(['getIndex: indices (x, y) OOB.']);
    expect(run('fixVertex 1', state, cloth).lines).toEqual(['Usage: fixVertex <i> <j>']);
    expect(held(cloth)).toBe(0);
  });

  it('enables and disables features and objects with the answers of the original', () => {
    const { state, cloth } = setup();
    expect(run('enable selfCollision', state, cloth).lines).toEqual(['selfCollision set to enabled']);
    expect(state.flags.selfCollision).toBe(true);
    run('disable sphere', state, cloth);
    run('enable cone', state, cloth);
    run('enable box', state, cloth);
    expect(activeObjects(state)).toEqual(['box', 'cone']);
    expect(run('enable teapot', state, cloth).lines).toEqual(['Unknown flag: teapot']);
    expect(run('disable toString', state, cloth).lines).toEqual(['Unknown flag: toString']);
  });

  it('toggles pauses and recording, and names the effects left to the screen', () => {
    const { state, cloth } = setup();
    run('pause', state, cloth);
    run('pauseCamera', state, cloth);
    expect([state.paused, state.cameraPaused]).toEqual([true, true]);
    run('pause', state, cloth);
    expect(state.paused).toBe(false);
    run('startRecording', state, cloth);
    expect(state.recording).toBe(true);
    expect(run('stopRecording', state, cloth).effect).toBe('stopRecording');
    expect(state.recording).toBe(false);
    expect(run('resetPos', state, cloth).effect).toBe('reset');
    expect(run('deleteRecords', state, cloth).effect).toBe('clearRecords');
    expect(run('exit', state, cloth).effect).toBe('exit');
  });

  it('lists the commands and reports an unknown one', () => {
    const { state, cloth } = setup();
    expect(run('help', state, cloth).lines.join('\n')).toContain('fixVertex <i> <j>');
    expect(run('jump', state, cloth).lines).toEqual(['[Unknown command]: jump']);
    expect(run('', state, cloth).lines).toEqual([]);
  });
});

describe('Drap_Physique demo scene', () => {
  const camera: Camera = { yaw: 0.4, pitch: 0.5, distance: 7, target: [0, 0.6, 0], fov: 0.56, aspect: 1.6, lift: 0.1 };

  it('lets the cloth fall on the object without going through it or the floor', () => {
    const cloth = buildCloth(24, 'canvas');
    cloth.colliders = arrange(['sphere']).map(collider);
    for (let i = 0; i < 180; i++) cloth.step(1 / 60);
    let inside = 0;
    let lowest = Infinity;
    let highest = -Infinity;
    for (let i = 0; i < cloth.count; i++) {
      const [x, y, z] = cloth.positions.subarray(i * 3, i * 3 + 3);
      if (Math.hypot(x, y - 0.75, z) < 0.74) inside++;
      lowest = Math.min(lowest, y);
      highest = Math.max(highest, y);
    }
    expect(inside).toBe(0);
    expect(lowest).toBeGreaterThan(-0.02);
    expect(highest).toBeGreaterThan(1.45);
  });

  it('keeps the shape and the pins when the stiffness changes', () => {
    const cloth = buildCloth(10, 'canvas');
    cloth.pin(3);
    for (let i = 0; i < 30; i++) cloth.step(1 / 60);
    const next = restiffen(cloth, 'soft');
    expect([...next.positions]).toEqual([...cloth.positions]);
    expect(next.fixed[3]).toBe(1);
  });

  it('counts the springs of the engine and draws neighbours and diagonals', () => {
    expect(linkCount(3, 3)).toBe(26);
    const { pairs, rest } = drawnLinks(buildCloth(3, 'canvas'));
    expect(rest).toHaveLength(20);
    expect(pairs).toHaveLength(40);
  });

  it('takes the point nearest to the eye among those under the pointer', () => {
    const points = Float32Array.from([0, 0, -5, 0, 0.02, -3, 2, 0, -1, 0, 0, 4]);
    expect(pickFront(points, [0, 0, 0], [0, 0, -1], 0.1)).toBe(1);
    expect(pickFront(points, [0, 0, 0], [0, 1, 0], 0.1)).toBe(-1);
  });

  it('aims a ray through the target at the centre of the lifted picture', () => {
    const { forward, eye } = basis(camera);
    ray(camera, 0, camera.lift).forEach((v, c) => expect(v).toBeCloseTo(forward[c]));
    expect(Math.hypot(eye[0], eye[1] - 0.6, eye[2])).toBeCloseTo(7);
  });

  it('writes an OBJ file with faces counted from 1', () => {
    const text = toObj(Float32Array.from([0, 0, 0, 1, 0, 0, 0, 1.5, 0]), Uint32Array.from([0, 1, 2]));
    expect(text).toBe('v 0 0 0\nv 1 0 0\nv 0 1.5 0\nf 1 2 3\n');
  });

  it('builds closed solids with unit normals', () => {
    for (const kind of OBJECTS) {
      const { positions, normals, indices } = mesh(kind);
      expect(Math.max(...indices)).toBeLessThan(positions.length / 3);
      for (let i = 0; i < normals.length; i += 3) expect(Math.hypot(...normals.subarray(i, i + 3))).toBeCloseTo(1);
    }
  });
});
