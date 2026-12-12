import * as THREE from "three";

/** A cool edge on the shadow side keeps dark hair, antlers and hems legible
 * against the pool. Only the rigs created for this scene receive the light. */
export function moonRim(root: THREE.Object3D) {
  root.traverse((part) => {
    if (!(part instanceof THREE.Mesh) || !(part.material instanceof THREE.MeshToonMaterial)) return;
    part.material.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace("#include <opaque_fragment>", `
        float edge = 1.0 - saturate(dot(normal, normalize(vViewPosition)));
        float lit = smoothstep(-0.55, 0.92, normal.y + normal.x * 0.42);
        outgoingLight += vec3(0.19, 0.43, 0.78) * (0.18 + lit * 0.82) * pow(edge, 2.35);
        #include <opaque_fragment>
      `);
    };
  });
}

/** Frees every texture and kit-shared geometry a tree touched; shared ones simply re-upload for any other canvas still using them. */
export function releaseShared(root: THREE.Object3D): void {
  const textures = new Set<THREE.Texture>(), shared = new Set<THREE.BufferGeometry>();
  const keep = (value: unknown) => { if (value instanceof THREE.Texture && !value.isRenderTargetTexture) textures.add(value); };
  root.traverse((o) => {
    const m = o as Partial<Pick<THREE.Mesh, "geometry" | "material">>;
    if (m.geometry?.userData.shared) shared.add(m.geometry);
    for (const mat of Array.isArray(m.material) ? m.material : m.material ? [m.material] : []) {
      Object.values(mat as unknown as Record<string, unknown>).forEach(keep);
      if (mat instanceof THREE.ShaderMaterial) Object.values(mat.uniforms).forEach((u) => keep(u.value));
    }
  });
  textures.forEach((t) => t.dispose());
  shared.forEach((g) => g.dispose());
}
