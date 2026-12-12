export const FIREFLY_VERTEX = `
attribute float aSeed; uniform float uTime; uniform float uPx; uniform float uDensity; varying float vAlpha;
void main() {
  float t = uTime * (0.22 + aSeed * 0.3) + aSeed * 40.0;
  vec3 p = position;
  p.y = 0.35 + mod(position.y + t * 0.8, 5.6);
  p.x += sin(t * 1.3 + aSeed * 6.0) * 0.5; p.z += cos(t * 1.1 + aSeed * 9.0) * 0.5;
  vAlpha = smoothstep(0.35, 1.2, p.y) * (1.0 - smoothstep(4.4, 5.9, p.y)) * (0.55 + 0.45 * sin(t * 5.0 + aSeed * 30.0)) * (1.0 - smoothstep(uDensity, uDensity + 0.12, fract(aSeed * 7.31)));
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_PointSize = (0.14 + aSeed * 0.2) * uPx / -mv.z;
  gl_Position = projectionMatrix * mv;
}`;
export const SPARK_FRAGMENT = `
uniform float uGlow; uniform vec3 uTint; varying float vAlpha;
void main() {
  float a = smoothstep(0.5, 0.0, length(gl_PointCoord - 0.5));
  gl_FragColor = vec4(uTint * a * a * vAlpha * uGlow, 1.0);
}`;
export const STAR_VERTEX = `
attribute float aSeed; uniform float uTime; uniform float uPx; varying float vAlpha;
void main() {
  vAlpha = 0.5 + 0.5 * sin(uTime * (0.8 + aSeed * 2.6) + aSeed * 50.0);
  gl_PointSize = (1.6 + aSeed * 2.8) * uPx;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
export const RAIN_VERTEX = `
attribute float aSeed; attribute float aEnd; uniform float uTime; uniform float uWind; uniform vec3 uFocus; varying float vAlpha;
void main() {
  float t = fract(uTime * (0.95 + aSeed * 0.5) + aSeed * 17.0);
  vec3 slant = normalize(vec3(0.24 * uWind, -1.0, 0.09));
  vec3 p = vec3(position.x + uFocus.x, 11.5, position.z + uFocus.z) + slant * (t * 12.5 + aEnd * 0.6);
  vAlpha = (0.3 + 0.7 * aSeed) * smoothstep(0.0, 0.12, t) * (1.0 - smoothstep(0.86, 1.0, t)) * (1.0 - aEnd * 0.7);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`;
export const AURORA_VERTEX = `
uniform float uTime; varying vec2 vUv;
void main() {
  vUv = uv;
  vec3 p = position;
  float wave = sin(uv.x * 9.0 + uTime * 0.35) * 2.4 + sin(uv.x * 23.0 - uTime * 0.22) * 0.9;
  p.xz *= 1.0 + wave * uv.y / 60.0; p.y += sin(uv.x * 6.0 + uTime * 0.3) * 5.0;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`;
export const AURORA_FRAGMENT = `
uniform float uTime; uniform float uAlpha; uniform vec3 uTeal; uniform vec3 uViolet; varying vec2 vUv;
void main() {
  float ray = 0.5 + 0.5 * sin(vUv.x * 120.0 + sin(vUv.x * 17.0 + uTime * 0.4) * 3.0);
  float body = smoothstep(0.0, 0.22 + 0.14 * sin(vUv.x * 31.0 + uTime * 0.3) * sin(vUv.x * 11.0 - uTime * 0.17), vUv.y) * pow(1.0 - vUv.y, 1.9) * smoothstep(0.0, 0.14, vUv.x) * (1.0 - smoothstep(0.86, 1.0, vUv.x));
  vec3 col = mix(uTeal, uViolet, clamp(vUv.y * 1.25 + 0.25 * sin(vUv.x * 7.0 + uTime * 0.2), 0.0, 1.0));
  gl_FragColor = vec4(col * body * (0.55 + 0.45 * ray) * uAlpha, 1.0);
}`;
