// Small helpers to build the low-polygon scene: one material factory with a rim light, and every object disposable.
import { Color, Mesh, MeshBasicMaterial, MeshStandardMaterial, type BufferGeometry, type ColorRepresentation, type Object3D } from 'three';

/** Colour of the rim light, shared by every lit material and changed with the ambiance. */
export const rim = { value: new Color('#ffffff') };

export function lit(color: ColorRepresentation, options: { glow?: ColorRepresentation; rough?: number; rimmed?: boolean } = {}) {
  const material = new MeshStandardMaterial({
    color, flatShading: true, roughness: options.rough ?? 0.85, metalness: 0,
    emissive: options.glow ?? '#000000',
  });
  if (options.rimmed) {
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uRim = rim;
      shader.fragmentShader = `uniform vec3 uRim;\n${shader.fragmentShader}`.replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\ntotalEmissiveRadiance += uRim * pow(1.0 - saturate(dot(normalize(vViewPosition), normal)), 3.0) * 0.55;',
      );
    };
  }
  return material;
}

export const flat = (color: ColorRepresentation, opacity = 1) =>
  new MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthWrite: opacity >= 1 });

export function part(
  parent: Object3D, geometry: BufferGeometry, material: Mesh['material'],
  at: readonly [number, number, number] = [0, 0, 0], scale: readonly [number, number, number] = [1, 1, 1], turn: readonly [number, number, number] = [0, 0, 0],
) {
  const mesh = new Mesh(geometry, material);
  mesh.position.set(...at);
  mesh.scale.set(...scale);
  mesh.rotation.set(...turn);
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

export function dispose(root: Object3D) {
  root.traverse((object) => {
    const mesh = object as Mesh & { isInstancedMesh?: boolean; dispose?: () => void };
    mesh.geometry?.dispose();
    for (const material of [mesh.material].flat()) material?.dispose();
    if (mesh.isInstancedMesh) mesh.dispose?.();
  });
}
