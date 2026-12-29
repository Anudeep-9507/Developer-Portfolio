/**
 * The surface is a height map. Each instance is one block; its height comes from a data texture (red is the height,
 * green is how far the block is hushed because there is text in front of it), and every wall
 * is cut to exactly the part that shows above its neighbour, so nothing hidden is ever drawn.
 *
 * Colour lives on the walls, not the tops: one pigment per direction. Tops stay plain and only pick up colour
 * reflected from the walls next to them, so colour appears when something moves or when the camera turns.
 */

const shared = /* glsl */ `
precision highp float;
precision highp int;
precision highp sampler2D;

/** Each pair is the mood being left and the mood arriving. */
uniform vec3 uPaper[2];
uniform vec3 uFar[2];
uniform vec3 uCrest[2];
uniform vec2 uRingOrigin;
uniform float uRingRadius;
uniform float uView;

/** 0 where the old mood still holds, 1 where the ring has brought the new one. */
float passedAt(vec2 xz) {
  return 1.0 - smoothstep(uRingRadius - 12.0, uRingRadius, distance(floor(xz) + 0.5, uRingOrigin));
}

/** The still surface. It deepens towards the top of the screen, which reads as distance. */
vec3 paperAt(float passed) {
  float away = smoothstep(0.38, 0.94, gl_FragCoord.y / uView);
  return mix(mix(uPaper[0], uFar[0], away), mix(uPaper[1], uFar[1], away), passed);
}

vec3 finish(vec3 c) {
  float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
  return c + grain / 200.0;
}
`;

export const blockVertex = /* glsl */ `
precision highp float;
precision highp int;
precision highp sampler2D;

uniform sampler2D uHeight;
uniform ivec2 uGrid;

in float aFace;

out vec3 vWorld;
out vec2 vCellUv;
flat out ivec2 vCell;
flat out int vFace;
flat out float vTop;
flat out float vBottom;

float heightAt(ivec2 c) {
  if (c.x < 0 || c.y < 0 || c.x >= uGrid.x || c.y >= uGrid.y) return 0.0;
  return texelFetch(uHeight, c, 0).r;
}

void main() {
  ivec2 cell = ivec2(gl_InstanceID % uGrid.x, gl_InstanceID / uGrid.x);
  int face = int(aFace + 0.5);
  float top = heightAt(cell);
  float bottom = top;
  if (face == 1) bottom = min(top, heightAt(cell + ivec2(1, 0)));
  if (face == 2) bottom = min(top, heightAt(cell + ivec2(-1, 0)));
  if (face == 3) bottom = min(top, heightAt(cell + ivec2(0, 1)));

  // Blocks overlap by a hair, so no gap ever opens between two of them.
  vec3 p = position * 1.004;
  p.y = mix(top - bottom > 0.0 ? bottom - 0.02 : bottom, top, position.y);
  p.x += float(cell.x) - float(uGrid.x) * 0.5 + 0.5;
  p.z += float(cell.y) - float(uGrid.y) * 0.5 + 0.5;

  vWorld = p;
  vCell = cell;
  vFace = face;
  vTop = top;
  vBottom = bottom;
  vCellUv = position.xz + 0.5;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
`;

export const blockFragment = /* glsl */ `
${shared}

uniform sampler2D uHeight;
uniform sampler2D uTint;
uniform ivec2 uGrid;
uniform vec3 uRight;
uniform vec3 uLeft;
uniform vec3 uFront;
/** How far walls take their own block's colour instead of the pigment for their direction. */
uniform float uOwn;

in vec3 vWorld;
in vec2 vCellUv;
flat in ivec2 vCell;
flat in int vFace;
flat in float vTop;
flat in float vBottom;

out vec4 outColor;

const vec2 LIGHT = vec2(-0.72, -0.69);
const float LIGHT_RISE = 1.05;

float heightAt(ivec2 c) {
  if (c.x < 0 || c.y < 0 || c.x >= uGrid.x || c.y >= uGrid.y) return 0.0;
  return texelFetch(uHeight, c, 0).r;
}

float shadowAt(vec3 p) {
  vec2 g = p.xz + vec2(uGrid) * 0.5;
  float shade = 0.0;
  for (int i = 1; i <= 11; i++) {
    float s = float(i) * 0.9;
    float over = heightAt(ivec2(floor(g + LIGHT * s))) - (p.y + s * LIGHT_RISE);
    shade = max(shade, clamp(over / (0.35 + s * 0.22), 0.0, 1.0));
  }
  return shade;
}

/** How much of the wall standing on one side can be seen from here, fading with distance. */
float wallSeen(ivec2 dir, float edge, float y) {
  float seen = 0.0;
  for (int k = 1; k <= 4; k++) {
    float rise = max(0.0, heightAt(vCell + dir * k) - y);
    float d = edge + float(k - 1);
    seen = max(seen, rise / (rise + d * 1.7 + 0.7) * exp(-d * 0.42));
  }
  return seen;
}

void main() {
  float passed = passedAt(vec2(vCell) - vec2(uGrid) * 0.5 + 0.5);
  // Water: the higher a block rides, the more it takes the colour of the crest.
  vec3 paper = mix(paperAt(passed), mix(uCrest[0], uCrest[1], passed), smoothstep(0.2, 7.5, vTop) * 0.9);
  vec4 tint = texelFetch(uTint, vCell, 0);
  // Behind text, a block gives up its colour as well as its height.
  tint.a *= 1.0 - texelFetch(uHeight, vCell, 0).g;
  vec3 base = mix(paper, tint.rgb, tint.a);

  if (vFace == 0) {

    float r = wallSeen(ivec2(1, 0), 1.0 - vCellUv.x, vTop);
    float l = wallSeen(ivec2(-1, 0), vCellUv.x, vTop);
    float b = wallSeen(ivec2(0, -1), vCellUv.y, vTop);
    float f = wallSeen(ivec2(0, 1), 1.0 - vCellUv.y, vTop);

    // Seen from here, the block to the right shows its left wall, and so on round.
    float seen = r + l + b;
    vec3 hue = (uLeft * r + uRight * l + uFront * b) / max(seen, 0.0001);
    float amount = clamp(seen, 0.0, 1.0);

    float shade = shadowAt(vWorld + vec3(0.0, 0.01, 0.0));
    vec3 lit = base * mix(vec3(1.0), vec3(0.66, 0.69, 0.80), shade);
    lit *= mix(vec3(1.0), hue * 0.9 + 0.22, amount * 0.72);
    lit *= 1.0 - f * 0.10;

    // Bevels, only where a block differs from its neighbour, so a still surface is seamless.
    float dr = abs(heightAt(vCell + ivec2(1, 0)) - vTop);
    float dl = abs(heightAt(vCell + ivec2(-1, 0)) - vTop);
    float df = abs(heightAt(vCell + ivec2(0, 1)) - vTop);
    float db = abs(heightAt(vCell + ivec2(0, -1)) - vTop);
    vec2 px = fwidth(vCellUv) * 1.1 + 0.018;
    float detail = clamp(0.32 / max(px.x, px.y), 0.0, 1.0);
    float seamR = (1.0 - smoothstep(0.0, px.x, 1.0 - vCellUv.x)) * clamp(dr * 2.0, 0.0, 1.0);
    float seamF = (1.0 - smoothstep(0.0, px.y, 1.0 - vCellUv.y)) * clamp(df * 2.0, 0.0, 1.0);
    float rimL = (1.0 - smoothstep(0.0, px.x, vCellUv.x)) * clamp(dl * 2.0, 0.0, 1.0);
    float rimB = (1.0 - smoothstep(0.0, px.y, vCellUv.y)) * clamp(db * 2.0, 0.0, 1.0);
    float line = max(
      1.0 - smoothstep(0.0, px.x, min(vCellUv.x, 1.0 - vCellUv.x)),
      1.0 - smoothstep(0.0, px.y, min(vCellUv.y, 1.0 - vCellUv.y))
    );
    lit = mix(lit, lit * 0.80, max(seamR, seamF) * detail);
    lit += 0.07 * max(rimL, rimB) * detail;
    lit -= line * clamp(vTop * 0.5, 0.0, 1.0) * detail * 0.035;

    outColor = vec4(finish(lit), 1.0);
    return;
  }

  vec3 pigment = vFace == 1 ? uRight : (vFace == 2 ? uLeft : uFront);
  pigment = mix(pigment, base * (vFace == 3 ? 0.66 : 0.8), uOwn * tint.a);
  float span = max(vTop - vBottom, 0.001);
  float up = clamp((vWorld.y - vBottom) / span, 0.0, 1.0);
  float ground = clamp((vWorld.y - vBottom) / 2.6, 0.0, 1.0);
  vec3 wall = pigment * mix(0.74, 1.04, ground);
  wall = mix(wall, mix(wall, vec3(1.0), 0.16), smoothstep(0.82, 1.0, up) * clamp(span, 0.0, 1.0));
  // A tiny step blends into its own top, so it never shows as a stray line.
  wall = mix(base, wall, smoothstep(0.02, 0.9, span));
  outColor = vec4(finish(wall), 1.0);
}
`;

export const groundVertex = /* glsl */ `
out vec3 vWorld;
void main() {
  vWorld = position;
  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
}
`;

export const groundFragment = /* glsl */ `
${shared}
in vec3 vWorld;
out vec4 outColor;
void main() {
  outColor = vec4(finish(paperAt(passedAt(vWorld.xz))), 1.0);
}
`;
