import * as THREE from 'three';

export interface WaterShaderUniforms {
  uTime: { value: number };
  uRain: { value: number };
  uWinter: { value: number };
  uWind: { value: number };
  uDusk: { value: number };
  uSplashPos: { value: THREE.Vector2 };
  uSplashAge: { value: number };
}

function createWaterUniforms(): WaterShaderUniforms {
  return {
    uTime: { value: 0 },
    uRain: { value: 0 },
    uWinter: { value: 0 },
    uWind: { value: 0.25 },
    uDusk: { value: 0 },
    uSplashPos: { value: new THREE.Vector2(0, 0) },
    uSplashAge: { value: 99 },
  };
}

export function getWaterShaderUniforms(
  mat: THREE.Material | null | undefined,
): WaterShaderUniforms | null {
  if (!mat || !mat.userData) return null;
  const u = mat.userData.waterUniforms as WaterShaderUniforms | undefined;
  return u ?? null;
}

const WATER_UNIFORMS_DECL = `
  uniform float uTime;
  uniform float uRain;
  uniform float uWinter;
  uniform float uWind;
  uniform float uDusk;
  uniform vec2 uSplashPos;
  uniform float uSplashAge;
  varying vec3 vWaterWorldPos;
`;

const WATER_VERT_COMMON = `
  #include <common>
  varying vec3 vWaterWorldPos;
`;

const WATER_VERT_POS = `
  #include <begin_vertex>
  vWaterWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
`;

function bindWaterUniforms(
  mat: THREE.MeshStandardMaterial,
  uniforms: WaterShaderUniforms,
  cacheKey: string,
  fragBody: string,
): void {
  mat.userData.waterUniforms = uniforms;
  mat.customProgramCacheKey = () => cacheKey;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uRain = uniforms.uRain;
    shader.uniforms.uWinter = uniforms.uWinter;
    shader.uniforms.uWind = uniforms.uWind;
    shader.uniforms.uDusk = uniforms.uDusk;
    shader.uniforms.uSplashPos = uniforms.uSplashPos;
    shader.uniforms.uSplashAge = uniforms.uSplashAge;

    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', WATER_VERT_COMMON)
      .replace('#include <begin_vertex>', WATER_VERT_POS);

    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${WATER_UNIFORMS_DECL}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${fragBody}`);
  };
}

/**
 * Mirror Pond water material: soft teal-blue shallows, animated caustics,
 * shoreline ripple foam, raindrop rings, stone-skip concentric splash rings,
 * Fresnel grazing sky lift, winter ice glaze, and warm dusk reflections.
 */
export function createStorybookPondWaterMaterial(): THREE.MeshStandardMaterial {
  const uniforms = createWaterUniforms();
  const mat = new THREE.MeshStandardMaterial({
    color: '#5CA9BD',
    roughness: 0.14,
    metalness: 0.06,
    transparent: true,
    opacity: 0.88,
    envMapIntensity: 0.9,
  });

  bindWaterUniforms(
    mat,
    uniforms,
    'storybook_pond_water_v1',
    `
    {
      vec2 wz = vWaterWorldPos.xz;
      float t = uTime * (0.8 + uWind * 0.45) * (1.0 - uWinter * 0.85);
      // Gentle multi-wave caustics
      float w1 = sin(wz.x * 2.7 + t * 1.3) * cos(wz.y * 2.4 - t * 1.1);
      float w2 = sin((wz.x + wz.y) * 3.9 - t * 1.6);
      float caustics = smoothstep(0.35, 0.95, 0.5 + 0.35 * w1 + 0.25 * w2);

      // Analytic pond depth metric around center (0, 14.2)
      vec2 rel = (wz - vec2(0.0, 14.2)) / vec2(4.9, 3.1);
      float edgeDist = length(rel);
      float shallow = smoothstep(0.62, 1.02, edgeDist);
      vec3 deepCol = vec3(0.24, 0.53, 0.64);
      vec3 shallowCol = vec3(0.49, 0.78, 0.82);
      diffuseColor.rgb = mix(deepCol, shallowCol, shallow);
      diffuseColor.rgb += vec3(0.14, 0.18, 0.19) * caustics * (1.0 - uWinter * 0.8);

      // Shoreline lapping foam
      float foamBand = smoothstep(0.86, 0.98, edgeDist) * (0.55 + 0.45 * sin(edgeDist * 28.0 - t * 2.4));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.92, 0.96, 0.98), clamp(foamBand * 0.42, 0.0, 0.55));

      // Raindrop concentric rings
      if (uRain > 0.01) {
        vec2 cell = floor(wz * 1.75);
        vec2 local = fract(wz * 1.75) - 0.5;
        float seed = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453);
        float phase = fract(uTime * 1.1 + seed);
        float d = length(local);
        float ring = smoothstep(0.04, 0.0, abs(d - phase * 0.42)) * (1.0 - phase);
        diffuseColor.rgb += vec3(0.22, 0.25, 0.28) * ring * uRain;
      }

      // Pebble-skip splash ripples
      if (uSplashAge < 4.5) {
        float sDist = length(wz - uSplashPos);
        float waveR = uSplashAge * 2.1;
        float sRing = smoothstep(0.16, 0.0, abs(sDist - waveR)) * exp(-uSplashAge * 0.85);
        diffuseColor.rgb += vec3(0.28, 0.32, 0.34) * sRing;
      }

      // Fresnel grazing sky lift (ice-suppressed in winter)
      vec3 viewDirW = normalize(cameraPosition - vWaterWorldPos);
      float fresnel = pow(1.0 - clamp(abs(viewDirW.y), 0.0, 1.0), 3.0);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.76, 0.89, 0.95), fresnel * 0.42 * (1.0 - uWinter * 0.65));

      // Winter frost glaze & dusk lantern warmth
      vec3 iceCol = vec3(0.78, 0.88, 0.94);
      diffuseColor.rgb = mix(diffuseColor.rgb, iceCol, uWinter * 0.62);
      diffuseColor.rgb += vec3(0.14, 0.09, 0.03) * uDusk * (1.0 - uWinter * 0.5);
    }
    `,
  );

  return mat;
}

/**
 * Plaza fountain pale-blue water material (basin, lower bowl, upper tier):
 * concentric spout splash rings, wish-coin ripples, winter freeze glaze, and dusk glint.
 */
export function createStorybookFountainWaterMaterial(): THREE.MeshStandardMaterial {
  const uniforms = createWaterUniforms();
  const mat = new THREE.MeshStandardMaterial({
    color: '#BFE3EF',
    roughness: 0.12,
    metalness: 0.05,
    transparent: true,
    opacity: 0.88,
    envMapIntensity: 0.9,
  });

  bindWaterUniforms(
    mat,
    uniforms,
    'storybook_fountain_water_v2',
    `
    {
      vec2 rel = vWaterWorldPos.xz - vec2(0.0, 1.5);
      float r = length(rel);
      float t = uTime * (1.0 - uWinter * 0.85);

      float ripple = sin(r * 14.0 - t * 3.8) * 0.5 + 0.5;
      float ringSparkle = smoothstep(0.65, 0.98, ripple) * exp(-r * 0.35);

      // Depth-aware radial gradient: deeper teal-blue toward basin core, lighter pale shallows near rim
      float shallow = smoothstep(0.35, 1.85, r);
      vec3 deepCol = vec3(0.34, 0.65, 0.76);
      vec3 paleBase = vec3(0.60, 0.83, 0.90);
      vec3 waterCol = mix(deepCol, paleBase, shallow);
      diffuseColor.rgb = mix(waterCol, vec3(0.80, 0.93, 0.97), ringSparkle * 0.45);

      // Rain ripples
      if (uRain > 0.01) {
        float rainRing = sin(r * 22.0 - uTime * 5.0) * 0.5 + 0.5;
        diffuseColor.rgb += vec3(0.12, 0.15, 0.18) * rainRing * uRain;
      }

      // Coin-wish ripple
      if (uSplashAge < 4.0) {
        float sDist = length(vWaterWorldPos.xz - uSplashPos);
        float sWave = smoothstep(0.14, 0.0, abs(sDist - uSplashAge * 1.9)) * exp(-uSplashAge * 0.9);
        diffuseColor.rgb += vec3(0.32, 0.35, 0.36) * sWave;
      }

      // Fresnel grazing sky lift (ice-suppressed in winter)
      vec3 viewDirW = normalize(cameraPosition - vWaterWorldPos);
      float fresnel = pow(1.0 - clamp(abs(viewDirW.y), 0.0, 1.0), 3.0);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.82, 0.92, 0.97), fresnel * 0.38 * (1.0 - uWinter * 0.65));

      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.84, 0.91, 0.96), uWinter * 0.58);
      diffuseColor.rgb += vec3(0.15, 0.09, 0.03) * uDusk;
    }
    `,
  );

  return mat;
}

/**
 * Fountain cascade & spout jet stream material with scrolling aerated foam.
 */
export function createStorybookWaterStreamMaterial(): THREE.MeshStandardMaterial {
  const uniforms = createWaterUniforms();
  const mat = new THREE.MeshStandardMaterial({
    color: '#CBEAF2',
    roughness: 0.16,
    metalness: 0.02,
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  bindWaterUniforms(
    mat,
    uniforms,
    'storybook_water_stream_v1',
    `
    {
      float flow = sin(vWaterWorldPos.y * 16.0 + uTime * 7.5 * (1.0 - uWinter * 0.85));
      float streak = smoothstep(-0.2, 0.85, flow);
      diffuseColor.rgb = mix(vec3(0.68, 0.88, 0.94), vec3(0.95, 0.98, 1.0), streak * 0.65);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.88, 0.94, 0.98), uWinter * 0.5);
      diffuseColor.rgb += vec3(0.10, 0.06, 0.02) * uDusk;
    }
    `,
  );

  return mat;
}
