import * as THREE from "three";
import { damp, smooth } from "./battle-fx";

export const FOV = 36, HALF_FOV = Math.tan(THREE.MathUtils.degToRad(FOV / 2));

/** Turn the duel into depth on a phone. Allow space for a raised staff, the
 * opponent's crown, and a planted front boot between the HUD and caption. */
export function arenaLayout(width: number, height: number) {
  const aspect = width / height;
  const portrait = smooth((1.34 - aspect) / 0.88);
  const span = Math.max(4.92 + portrait * 1.38, 3.52 / aspect);
  const gap = THREE.MathUtils.clamp(span * aspect * (0.265 - 0.046 * portrait), 0.84, 3.22);
  const near = 1.04 + portrait * 0.87, far = -0.88 - portrait * 0.83;
  const dist = span / (2 * HALF_FOV);
  return { width, height, portrait, gap, near, far, dist, heightAtEye: 2.8 + portrait * 1.48, target: 1.02 - portrait * 0.14 };
}

type Lens = { shake: number; focus: number; punch: number; drop: number; lift: number };

/** Bound the dolly by the actual actors and tool, in camera space. Shift the
 * frustum only as far as needed, without stretching the reflection or rigs. */
export function arenaCamera(camera: THREE.PerspectiveCamera) {
  const point = new THREE.Vector3();
  const base = new THREE.Vector3();
  let left = 0, right = 0, top = 0, bottom = 0;
  let previous = 0, lastZoom = 1, offsetX = 0, offsetY = 0;
  const include = (at: THREE.Vector3, y: number, radius: number) => {
    point.copy(at);
    point.y += y;
    point.applyMatrix4(camera.matrixWorldInverse);
    const factor = 0.5 / (-point.z * HALF_FOV);
    left = Math.min(left, (point.x - radius) * factor);
    right = Math.max(right, (point.x + radius) * factor);
    top = Math.max(top, point.y * factor);
    bottom = Math.min(bottom, point.y * factor);
  };
  return (layout: ReturnType<typeof arenaLayout>, lens: Lens, elapsed: number, calm: boolean,
    hero: THREE.Vector3, tip: THREE.Vector3, foe: THREE.Vector3, muzzle: THREE.Vector3, wing: number, crown: number) => {
    const { width, height, portrait } = layout;
    const drift = calm ? 0 : 1, jolt = lens.shake * 0.08 * drift;
    const focus = lens.focus * drift, push = lens.punch * drift, lift = lens.lift * drift;
    const pan = focus * (0.61 - portrait * 0.47);
    camera.position.set(
      Math.sin(elapsed * 0.21) * 0.1 * drift - pan * 1.35 + Math.sin(elapsed * 71) * jolt,
      layout.heightAtEye + Math.sin(elapsed * 0.17 + 1) * 0.05 * drift - lens.drop * 0.34 * drift - push * 0.44 + Math.cos(elapsed * 93) * jolt,
      layout.dist * (1 - push * (0.11 - portrait * 0.075) + lift * 0.055),
    );
    camera.lookAt(pan, layout.target - lens.drop * 0.16 * drift + lift * 0.25, -focus * 0.32);
    camera.rotateZ(pan * 0.035 + jolt * 0.13);
    camera.updateMatrixWorld();
    left = right = top = bottom = 0;
    if (calm) {
      // Use fixed bounds so the breathing and casting poses cannot move the lens.
      base.set(-layout.gap * 0.85, 0, layout.near);
      include(base, -0.15, 0.62);
      include(base, 2.86, 0.62);
      base.set(layout.gap, 0, layout.far);
      include(base, 0, wing);
      include(base, crown + 0.26, wing);
    } else {
      include(hero, -0.12, 0.49);
      include(hero, 2.22, 0.56);
      include(tip, 0.21, 0.2);
      include(foe, 0, wing);
      include(foe, crown, wing);
      include(muzzle, 0.18, 0.23);
    }
    const short = height < 215 && width / height > 3;
    const hud = short ? 0.1 : Math.min(0.5, 90 / height);
    const caption = short ? 0.07 : 0.225;
    const room = 1 - hud - caption;
    const aspect = width / height;
    // Give a fast-moving tip room immediately, but ease back in after it falls.
    const ease = calm ? 1 : damp(6, elapsed - previous);
    previous = elapsed;
    const zoom = Math.min(lastZoom + (1 - lastZoom) * ease, (0.94 * aspect) / (right - left), room / (top - bottom));
    offsetX = THREE.MathUtils.clamp(offsetX * (1 - ease), right * zoom - aspect * 0.47, left * zoom + aspect * 0.47);
    offsetY = THREE.MathUtils.clamp(offsetY * (1 - ease), top * zoom + hud - 0.5, bottom * zoom + 0.5 - caption);
    lastZoom = camera.zoom = zoom;
    camera.setViewOffset(width, height, offsetX * height, -offsetY * height, width, height);
  };
}
