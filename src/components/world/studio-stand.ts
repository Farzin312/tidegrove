import * as THREE from "three";
import { canvasTexture, mesh, pivot, softDotTexture } from "./sanctuary-kit";

function compassEnamel() {
  return canvasTexture("studio:enamel", 768, 768, ink => {
    ink.fillStyle = "#163041";
    ink.fillRect(0, 0, 768, 768);
    ink.translate(384, 384);
    const circle = (r: number, colour: string, width: number) => {
      ink.strokeStyle = colour;
      ink.lineWidth = width;
      ink.beginPath();
      ink.arc(0, 0, r, 0, 2 * Math.PI);
      ink.stroke();
    };
    circle(298, "#254957", 152);
    circle(376, "#a9783c", 23);
    circle(371, "#f6d590", 6);
    circle(320, "#cdac65", 3);
    circle(303, "#a88e55", 2);
    circle(213, "#98743e", 4);
    for (let i = 0; i < 96; i++) {
      ink.fillStyle = i % 4 ? "#c79758" : "#fae2a7";
      ink.fillRect(-2, -357, 4, i % 4 ? 12 : 28);
      if (i % 6 === 0) {
        const length = i % 12 ? 192 : 285;
        for (const side of [-1, 1]) {
          ink.fillStyle = side < 0 ? "#7c683f" : "#d4af69";
          ink.beginPath();
          ink.moveTo(0, -length);
          ink.lineTo(side * 25, -93);
          ink.lineTo(0, -57);
          ink.fill();
        }
      }
      ink.rotate(Math.PI / 48);
    }
    circle(60, "#deb768", 6);
  });
}

/** A brass-rimmed platform for the mirror. The shadows stay at floor level
 * while the Wayfarer jumps, kneels or turns to show the back of the cloak. */
export function studioStand(stage: THREE.Scene) {
  const base = pivot(stage);
  const metal = new THREE.MeshLambertMaterial({ color: "#B98B52" });
  const bevel = new THREE.MeshLambertMaterial({ color: "#363242" });
  const top = new THREE.MeshBasicMaterial({ map: compassEnamel() });
  mesh(base, new THREE.CylinderGeometry(0.625, 0.6, 0.038, 80), bevel, [0, -0.029, 0], false);
  mesh(base, new THREE.CylinderGeometry(0.6, 0.59, 0.009, 80), metal, [0, -0.052, 0], false);
  mesh(base, new THREE.CylinderGeometry(0.626, 0.626, 0.015, 80), metal, [0, -0.009, 0], false);
  mesh(base, new THREE.CircleGeometry(0.626, 80).rotateX(-Math.PI / 2), top, [0, 0, 0], false);
  const shade = new THREE.MeshBasicMaterial({ map: softDotTexture(), color: "#0B0914", transparent: true, depthWrite: false });
  const patch = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  mesh(base, patch, shade, [0, 0.003, 0.01], false).scale.set(0.84, 1, 0.56);
  for (const side of [-1, 1]) {
    mesh(base, patch, shade, [side * 0.078, 0.004, 0.04], false).scale.set(0.2, 1, 0.32);
  }
  return (figure: THREE.Group, lift: number, wide: boolean) => {
    base.visible = wide;
    if (!wide) return;
    base.position.copy(figure.position);
    base.rotation.y = figure.rotation.y;
    base.scale.copy(figure.scale).multiplyScalar(1.16);
    shade.opacity = THREE.MathUtils.clamp(0.85 - lift, 0.28, 0.85);
  };
}
