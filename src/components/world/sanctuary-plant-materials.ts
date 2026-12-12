import * as THREE from "three";
import { toon } from "./sanctuary-kit";

// ───────────────────────── Soft-Toon Animated Materials ─────────────────────────

/** Canonical 4×4 Bayer ordered screen-door dither GLSL snippet (WebGL1 & WebGL2 safe). */
const BAYER_DISCARD_GLSL = `
float bayer4x4(vec2 fragCoord) {
  vec2 cell = floor(mod(fragCoord, 4.0));
  float x0 = mod(cell.x, 2.0);
  float x1 = floor(cell.x * 0.5);
  float y0 = mod(cell.y, 2.0);
  float y1 = floor(cell.y * 0.5);
  float b3 = mod(x0 + y0, 2.0);
  float b2 = y0;
  float b1 = mod(x1 + y1, 2.0);
  float b0 = y1;
  return (b3 * 8.0 + b2 * 4.0 + b1 * 2.0 + b0 + 0.5) / 16.0;
}
`;

export function createBotanicalMaterial(): THREE.MeshToonMaterial {
  const mat = toon("#FFFFFF", { vertexColors: true, side: THREE.DoubleSide });
  mat.customProgramCacheKey = () => "sanctuary-plant-toon-v1";
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = `
attribute vec3 aWoodTint;
attribute vec3 aFoliageTint;
attribute vec3 aAccentTint;
attribute vec4 aMotion;
attribute vec4 aCrownInfo;
varying vec2 vBotanical;
varying vec3 vWoodTint;
varying vec3 vFoliageTint;
varying vec3 vAccentTint;
varying float vThin;
varying float vAiGlow;
${shader.vertexShader}`
      .replace(
        "#include <uv_vertex>",
        `#include <uv_vertex>
        vBotanical = uv;
        vWoodTint = aWoodTint;
        vFoliageTint = aFoliageTint;
        vAccentTint = aAccentTint;
        vThin = aCrownInfo.x;
        vAiGlow = aCrownInfo.w;`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        float bFlex = uv.y;
        float bWeight = aCrownInfo.z > 0.5
          ? (aCrownInfo.y * aCrownInfo.y + bFlex * 0.12)
          : (bFlex * bFlex);
        vec2 totalDisp = (aMotion.xy + aMotion.zw) * bWeight;
        float leafMask = aCrownInfo.z > 0.5
          ? 0.85
          : smoothstep(0.18, 0.42, uv.x) * smoothstep(0.14, 0.55, bFlex);
        transformed.xz *= mix(1.0, 0.64, aCrownInfo.x * leafMask);
        transformed.xz += totalDisp;
        if (aCrownInfo.z < 0.5) {
          transformed.y -= 0.14 * dot(totalDisp, totalDisp);
        }`,
      );

    shader.fragmentShader = `
varying vec2 vBotanical;
varying vec3 vWoodTint;
varying vec3 vFoliageTint;
varying vec3 vAccentTint;
varying float vThin;
varying float vAiGlow;
${BAYER_DISCARD_GLSL}
${shader.fragmentShader}`
      .replace(
        "#include <clipping_planes_fragment>",
        `#include <clipping_planes_fragment>
        if (vThin > 0.02) {
          float fade = vThin * mix(0.24, 0.78, smoothstep(0.12, 0.7, vBotanical.y));
          if (fade > bayer4x4(gl_FragCoord.xy)) discard;
        }`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        float wWood = 1.0 - smoothstep(0.15, 0.35, vBotanical.x);
        float wAccent = smoothstep(0.65, 0.85, vBotanical.x);
        float wLeaf = clamp(1.0 - wWood - wAccent, 0.0, 1.0);
        diffuseColor.rgb *= (wWood * vWoodTint + wLeaf * vFoliageTint + wAccent * vAccentTint);`,
      )
      .replace(
        "#include <opaque_fragment>",
        `
        float viewDot = clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0);
        float fresnel = pow(1.0 - viewDot, 2.2);
        float rimAccent = smoothstep(0.65, 0.85, vBotanical.x);
        float rimLeaf = smoothstep(0.18, 0.4, vBotanical.x) * (1.0 - rimAccent);
        outgoingLight += diffuseColor.rgb * (0.14 * rimLeaf + 0.24 * rimAccent) * fresnel;
        outgoingLight += vAccentTint * (0.1 * rimAccent * smoothstep(0.35, 1.0, vBotanical.y));
        if (vAiGlow > 0.5) {
          outgoingLight += vec3(0.24, 0.62, 0.96) * (0.18 * fresnel + 0.06);
        }
        #include <opaque_fragment>`,
      );
  };
  return mat;
}

export function createCrystalMaterial(): THREE.MeshToonMaterial {
  const mat = toon("#D8F1FA", {
    vertexColors: true,
    emissive: "#488AA8",
    emissiveIntensity: 0.26,
  });
  mat.customProgramCacheKey = () => "sanctuary-crystal-toon-v1";
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = `
attribute float aCrystalThin;
varying vec2 vCrystalMeta;
varying float vCrystalThin;
${shader.vertexShader}`
      .replace(
        "#include <uv_vertex>",
        `#include <uv_vertex>
        vCrystalMeta = uv;
        vCrystalThin = aCrystalThin;`,
      );

    shader.fragmentShader = `
varying vec2 vCrystalMeta;
varying float vCrystalThin;
${BAYER_DISCARD_GLSL}
${shader.fragmentShader}`
      .replace(
        "#include <clipping_planes_fragment>",
        `#include <clipping_planes_fragment>
        if (vCrystalThin > 0.02) {
          float fade = vCrystalThin * mix(0.2, 0.72, smoothstep(0.1, 0.75, vCrystalMeta.y));
          if (fade > bayer4x4(gl_FragCoord.xy)) discard;
        }`,
      )
      .replace(
        "#include <opaque_fragment>",
        `
        float cDot = clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0);
        float cRim = pow(1.0 - cDot, 2.0);
        float prismMask = smoothstep(0.5, 0.85, vCrystalMeta.x);
        outgoingLight += vec3(0.72, 0.92, 1.0) * (0.34 * cRim * prismMask + 0.06 * prismMask);
        #include <opaque_fragment>`,
      );
  };
  return mat;
}
