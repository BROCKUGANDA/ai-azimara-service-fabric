import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

export interface AmbientLoomCanvasProps {
  colorA: string;
  colorB: string;
  colorC: string;
  speed: number;
  amplitude: number;
  nodeOpacity: number;
  intensity: number; // 0..1 visual prominence (higher on public landing, subdued in focus/console)
  lightMode: boolean;
  enabled: boolean;
}

// Pre-allocated math helpers (zero GC inside animation loop)
const _dummy = new THREE.Object3D();
const _targetA = new THREE.Color();
const _targetB = new THREE.Color();
const _targetC = new THREE.Color();
const _targetBg = new THREE.Color();
const _nodeColor = new THREE.Color();

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2') ||
      document.createElement('canvas').getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

const VEIL_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uAmplitude;
  varying vec2 vUv;
  varying float vElev;

  void main() {
    vUv = uv;
    vec3 p = position;
    float w1 = sin(p.x * 0.28 + uTime * 0.65) * cos(p.y * 0.22 - uTime * 0.42);
    float w2 = sin((p.x + p.y) * 0.16 - uTime * 0.50);
    float elev = (w1 * 0.72 + w2 * 0.48) * uAmplitude;
    p.z += elev;
    vElev = elev;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;

const VEIL_FRAG = /* glsl */ `
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  uniform vec3 uColorC;
  uniform float uOpacity;
  varying vec2 vUv;
  varying float vElev;

  void main() {
    float edgeX = smoothstep(0.0, 0.24, vUv.x) * smoothstep(1.0, 0.76, vUv.x);
    float edgeY = smoothstep(0.0, 0.28, vUv.y) * smoothstep(1.0, 0.72, vUv.y);
    float ridge = smoothstep(-0.35, 0.85, vElev);
    vec3 col = mix(uColorB, uColorA, ridge);
    float band = smoothstep(0.58, 0.96, sin(vUv.x * 18.0 + vUv.y * 6.0) * 0.5 + 0.5);
    col = mix(col, uColorC, band * 0.16 * ridge);
    float alpha = edgeX * edgeY * (0.10 + ridge * 0.20) * uOpacity;
    gl_FragColor = vec4(col, alpha);
  }
`;

const STRAND_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uAmplitude;
  attribute float aPhase;
  varying float vProgress;
  varying float vLift;

  void main() {
    vProgress = uv.x;
    vec3 p = position;
    float w = sin(p.x * 0.30 + uTime * 0.72 + aPhase) * 0.65
            + cos(p.y * 0.34 - uTime * 0.48 + aPhase * 0.7) * 0.38;
    p.z += w * uAmplitude;
    vLift = w * 0.5 + 0.5;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;

const STRAND_FRAG = /* glsl */ `
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  uniform float uOpacity;
  varying float vProgress;
  varying float vLift;

  void main() {
    float fade = smoothstep(0.0, 0.18, vProgress) * smoothstep(1.0, 0.82, vProgress);
    vec3 col = mix(uColorB, uColorA, clamp(vLift, 0.0, 1.0));
    gl_FragColor = vec4(col, fade * (0.18 + vLift * 0.36) * uOpacity);
  }
`;

/**
 * Architectural Three.js / WebGL "Optical Signal Loom" background.
 * Renders a flowing woven fiber field and instanced signal nodes that respond
 * smoothly to pointer parallax and the user's live Adaptive Posture.
 * Automatically paces rendering via fenceSync on software WebGL (SwiftShader)
 * and falls back gracefully to a layered CSS gradient when WebGL is disabled.
 */
export const AmbientLoomCanvas: React.FC<AmbientLoomCanvasProps> = (props) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const propsRef = useRef(props);
  propsRef.current = props;
  const [fallbackMode, setFallbackMode] = useState(false);

  useEffect(() => {
    if (!props.enabled) {
      document.documentElement.classList.remove('software-gl');
      return;
    }

    const container = mountRef.current;
    if (!container) return;

    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    const isSoftwareGl = detectSoftwareGl();
    if (isSoftwareGl) {
      // Used strictly to skip expensive backdrop-filter compositing over software WebGL
      document.documentElement.classList.add('software-gl');
    } else {
      document.documentElement.classList.remove('software-gl');
    }

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setFallbackMode(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = false;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const initialBg = propsRef.current.lightMode ? '#EEF3F5' : '#050A0F';
    const currentBg = new THREE.Color(initialBg);
    scene.background = currentBg;
    const fog = new THREE.FogExp2(initialBg, 0.042);
    scene.fog = fog;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    const camera = new THREE.PerspectiveCamera(44, width / Math.max(1, height), 0.1, 100);
    camera.position.set(0, -1.8, 13.5);
    camera.lookAt(0, 0.2, 0);
    renderer.setSize(width, height, false);

    // Warm/cool balanced lighting for instanced diamond signal nodes
    const hemi = new THREE.HemisphereLight('#8EC5FC', '#08131B', 0.9);
    scene.add(hemi);
    const key = new THREE.DirectionalLight('#FFF3DC', 1.25);
    key.position.set(8, 10, 12);
    scene.add(key);

    // Root woven loom plane tilted gracefully in architectural 3/4 space
    const loomGroup = new THREE.Group();
    loomGroup.rotation.x = -0.58;
    loomGroup.rotation.z = -0.14;
    loomGroup.position.set(0.6, -0.4, -1.5);
    scene.add(loomGroup);

    const currentA = new THREE.Color(propsRef.current.colorA);
    const currentB = new THREE.Color(propsRef.current.colorB);
    const currentC = new THREE.Color(propsRef.current.colorC);

    // 1. Atmospheric optical silk veil plane
    const veilGeo = new THREE.PlaneGeometry(34, 22, 48, 32);
    const veilMat = new THREE.ShaderMaterial({
      vertexShader: VEIL_VERT,
      fragmentShader: VEIL_FRAG,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.NormalBlending,
      uniforms: {
        uTime: { value: 0 },
        uAmplitude: { value: propsRef.current.amplitude },
        uColorA: { value: currentA },
        uColorB: { value: currentB },
        uColorC: { value: currentC },
        uOpacity: { value: propsRef.current.intensity },
      },
    });
    const veilMesh = new THREE.Mesh(veilGeo, veilMat);
    veilMesh.position.z = -0.35;
    loomGroup.add(veilMesh);

    // 2. Woven warp & weft optical fiber strands (32 strands total)
    const disposables: Array<{ dispose: () => void }> = [veilGeo, veilMat];
    const strandMat = new THREE.ShaderMaterial({
      vertexShader: STRAND_VERT,
      fragmentShader: STRAND_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uAmplitude: { value: propsRef.current.amplitude },
        uColorA: { value: currentA },
        uColorB: { value: currentB },
        uOpacity: { value: propsRef.current.intensity * 0.95 },
      },
    });
    disposables.push(strandMat);

    const buildStrand = (isHorizontal: boolean, index: number, total: number) => {
      const segs = 64;
      const positions = new Float32Array((segs + 1) * 3);
      const uvs = new Float32Array((segs + 1) * 2);
      const phases = new Float32Array(segs + 1);
      const tNorm = index / Math.max(1, total - 1) - 0.5;
      const phase = index * 0.42 + (isHorizontal ? 0 : 1.7);

      for (let i = 0; i <= segs; i++) {
        const s = i / segs;
        const span = (s - 0.5) * (isHorizontal ? 34 : 22);
        const cross = tNorm * (isHorizontal ? 19 : 30);
        positions[i * 3] = isHorizontal ? span : cross;
        positions[i * 3 + 1] = isHorizontal ? cross : span;
        positions[i * 3 + 2] = 0;
        uvs[i * 2] = s;
        uvs[i * 2 + 1] = tNorm + 0.5;
        phases[i] = phase;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
      disposables.push(geo);
      return new THREE.Line(geo, strandMat);
    };

    const warpCount = 18;
    const weftCount = 14;
    for (let i = 0; i < warpCount; i++) loomGroup.add(buildStrand(true, i, warpCount));
    for (let i = 0; i < weftCount; i++) loomGroup.add(buildStrand(false, i, weftCount));

    // 3. Instanced octahedral signal nodes floating on woven intersections
    const NODE_COUNT = 78;
    const nodeGeo = new THREE.OctahedronGeometry(0.11, 0);
    const nodeMat = new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      emissive: '#3CE3BE',
      emissiveIntensity: 0.65,
      metalness: 0.35,
      roughness: 0.3,
      transparent: true,
      opacity: propsRef.current.nodeOpacity * propsRef.current.intensity,
    });
    disposables.push(nodeGeo, nodeMat);

    const nodesMesh = new THREE.InstancedMesh(nodeGeo, nodeMat, NODE_COUNT);
    nodesMesh.frustumCulled = false;

    const nodeSeeds = new Float32Array(NODE_COUNT * 4);
    for (let i = 0; i < NODE_COUNT; i++) {
      // Deterministic golden-angle lattice placement
      const gx = ((i * 7) % 13) / 12 - 0.5;
      const gy = Math.floor((i * 5) % 9) / 8 - 0.5;
      const jitterX = Math.sin(i * 12.9898) * 0.9;
      const jitterY = Math.cos(i * 78.233) * 0.8;
      nodeSeeds[i * 4] = gx * 26 + jitterX;
      nodeSeeds[i * 4 + 1] = gy * 15 + jitterY;
      nodeSeeds[i * 4 + 2] = i * 0.618 * Math.PI * 2;
      nodeSeeds[i * 4 + 3] = 0.65 + (i % 5) * 0.16;
    }
    loomGroup.add(nodesMesh);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Pointer parallax state
    const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
    const onPointerMove = (e: PointerEvent) => {
      pointer.x = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      pointer.y = -(e.clientY / Math.max(1, window.innerHeight)) * 2 + 1;
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / Math.max(1, h);
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    window.addEventListener('resize', onResize);

    let disposed = false;
    let frameId = 0;
    let simTime = 1.8;
    let lastNow = performance.now();
    let curAmp = propsRef.current.amplitude;
    let curIntensity = propsRef.current.intensity;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext();
      if ('fenceSync' in gl) {
        const gl2 = gl as WebGL2RenderingContext;
        const sync = gl2.fenceSync(gl2.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl2.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl2.deleteSync(sync);
            return;
          }
          const status = sync && gl2.getSyncParameter(sync, gl2.SYNC_STATUS);
          if (status === gl2.UNSIGNALED) {
            frameId = window.setTimeout(poll, 8);
          } else {
            if (sync) gl2.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 8);
      } else {
        frameId = window.setTimeout(cb, 120);
      }
    };

    const renderFrame = (dt: number) => {
      const p = propsRef.current;
      simTime += dt * p.speed;

      // Smoothly damp posture colors, amplitude, intensity, and background
      const lerpAlpha = 1 - Math.exp(-2.8 * dt);
      _targetA.set(p.colorA);
      _targetB.set(p.colorB);
      _targetC.set(p.colorC);
      _targetBg.set(p.lightMode ? '#EEF3F5' : '#050A0F');

      currentA.lerp(_targetA, lerpAlpha);
      currentB.lerp(_targetB, lerpAlpha);
      currentC.lerp(_targetC, lerpAlpha);
      currentBg.lerp(_targetBg, lerpAlpha);
      fog.color.copy(currentBg);
      fog.density = p.lightMode ? 0.055 : 0.04;

      curAmp = THREE.MathUtils.damp(curAmp, p.amplitude, 3.0, dt);
      curIntensity = THREE.MathUtils.damp(curIntensity, p.intensity, 3.0, dt);

      strandMat.blending = p.lightMode ? THREE.NormalBlending : THREE.AdditiveBlending;
      veilMat.uniforms.uTime.value = simTime;
      veilMat.uniforms.uAmplitude.value = curAmp;
      veilMat.uniforms.uOpacity.value = curIntensity * (p.lightMode ? 0.45 : 1.0);
      strandMat.uniforms.uTime.value = simTime;
      strandMat.uniforms.uAmplitude.value = curAmp;
      strandMat.uniforms.uOpacity.value = curIntensity * (p.lightMode ? 0.36 : 0.92);

      nodeMat.emissive.copy(currentA);
      nodeMat.emissiveIntensity = p.lightMode ? 0.25 : 0.72;
      nodeMat.opacity = Math.min(0.95, p.nodeOpacity * curIntensity * (p.lightMode ? 0.48 : 1.0));

      // Update instanced diamond nodes along the wave surface
      for (let i = 0; i < NODE_COUNT; i++) {
        const bx = nodeSeeds[i * 4];
        const by = nodeSeeds[i * 4 + 1];
        const phase = nodeSeeds[i * 4 + 2];
        const baseScale = nodeSeeds[i * 4 + 3];
        const wz =
          (Math.sin(bx * 0.3 + simTime * 0.72 + phase * 0.25) * 0.65 +
            Math.cos(by * 0.34 - simTime * 0.48) * 0.38) *
            curAmp +
          0.16;
        const breathe = 0.85 + Math.sin(simTime * 1.4 + phase) * 0.18;
        _dummy.position.set(bx, by, wz);
        _dummy.rotation.set(simTime * 0.35 + phase, simTime * 0.5 + phase * 0.4, 0.3);
        _dummy.scale.setScalar(baseScale * breathe);
        _dummy.updateMatrix();
        nodesMesh.setMatrixAt(i, _dummy.matrix);

        const mixT = (i % 3) / 2;
        _nodeColor.copy(currentA).lerp(mixT > 0.6 ? currentC : currentB, mixT);
        nodesMesh.setColorAt(i, _nodeColor);
      }
      nodesMesh.instanceMatrix.needsUpdate = true;
      if (nodesMesh.instanceColor) nodesMesh.instanceColor.needsUpdate = true;

      // Subtle camera parallax damping
      pointer.sx = THREE.MathUtils.damp(pointer.sx, pointer.x, 2.4, dt);
      pointer.sy = THREE.MathUtils.damp(pointer.sy, pointer.y, 2.4, dt);
      camera.position.x = pointer.sx * 1.15;
      camera.position.y = -1.8 + pointer.sy * 0.65;
      camera.lookAt(0, 0.15, 0);

      renderer.render(scene, camera);
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.08, Math.max(0.004, (now - lastNow) / 1000));
      lastNow = now;
      if (document.visibilityState === 'visible') {
        renderFrame(dt);
      }
      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = window.requestAnimationFrame(tick);
      }
    };

    // Always render initial frame cleanly
    renderFrame(0.016);
    if (!reducedMotion) {
      if (isSoftwareGl) afterDraw(tick);
      else frameId = window.requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('resize', onResize);
      for (const d of disposables) d.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [props.enabled]);

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-0 pointer-events-none overflow-hidden"
    >
      {props.enabled && !fallbackMode && (
        <div ref={mountRef} className="w-full h-full" />
      )}
      {/* Atmospheric multi-stop radial depth veil (also acts as crisp fallback when WebGL is paused) */}
      <div className={props.lightMode ? 'loom-aura-overlay-light' : 'loom-aura-overlay-dark'} />
    </div>
  );
};
