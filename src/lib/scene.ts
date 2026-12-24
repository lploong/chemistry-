import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/examples/jsm/renderers/CSS2DRenderer.js';
import { getElement } from './elements';
import type { MoleculeDef } from './molecules';
import { getTimeline, type Timeline } from './formation';

export type FocusType = 'all' | 'sigma' | 'pi-local' | 'pi-delocalized';

export interface SceneOptions {
  showLabels: boolean;
  showCloud: boolean;
  focus: FocusType;
  autoRotate: boolean;
}

export const BOND_COLORS = {
  sigma: '#F2B34B',
  piLocal: '#E2618F',
  piDeloc: '#8E7BFF',
} as const;

interface AtomNode {
  group: THREE.Group;
  core: THREE.Mesh;
  halo: THREE.Mesh;
  cloud: THREE.Mesh;
  coreMat: THREE.MeshStandardMaterial;
  haloMat: THREE.ShaderMaterial;
  cloudMat: THREE.ShaderMaterial;
  label: CSS2DObject;
  base: THREE.Vector3;
  dir: THREE.Vector3;
}

interface SigmaNode {
  mesh: THREE.Mesh;
  quat: THREE.Quaternion;
  mid: THREE.Vector3;
  len: number;
}

interface CloudNode {
  mesh: THREE.Mesh;
  basePos: THREE.Vector3;
  baseScale: THREE.Vector3;
  baseQuat: THREE.Quaternion;
  kind: 'pi-local' | 'pi-delocalized';
}

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);
const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

function glowMaterial(color: string, power: number, intensity: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uPower: { value: power },
      uIntensity: { value: intensity },
    },
    vertexShader: /* glsl */ `
      varying vec3 vN;
      varying vec3 vV;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal);
        vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uPower;
      uniform float uIntensity;
      varying vec3 vN;
      varying vec3 vV;
      void main() {
        float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), uPower);
        gl_FragColor = vec4(uColor, f * uIntensity);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
}

function perpendicularTo(axis: THREE.Vector3): THREE.Vector3 {
  const ref = Math.abs(axis.z) < 0.9 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(1, 0, 0);
  return new THREE.Vector3().crossVectors(axis, ref).normalize();
}

export class MoleculeScene {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private labelRenderer: CSS2DRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private root: THREE.Group;
  private atomGroup: THREE.Group;
  private sigmaGroup: THREE.Group;
  private cloudGroup: THREE.Group;

  private atoms: AtomNode[] = [];
  private sigmas: SigmaNode[] = [];
  private clouds: CloudNode[] = [];
  private sigmaMat: THREE.MeshStandardMaterial | null = null;
  private piMat: THREE.MeshStandardMaterial | null = null;
  private delocMat: THREE.MeshStandardMaterial | null = null;

  private unitSphere = new THREE.SphereGeometry(1, 32, 24);
  private unitCylinder = new THREE.CylinderGeometry(1, 1, 1, 20, 1, false);

  private mol: MoleculeDef | null = null;
  private timeline: Timeline | null = null;
  private progress = 1;
  private options: SceneOptions = { showLabels: true, showCloud: true, focus: 'all', autoRotate: false };

  private raf = 0;
  private lastTime = 0;
  private disposed = false;
  private resizeObserver: ResizeObserver;
  private cameraTween: { from: THREE.Vector3; to: THREE.Vector3; t: number } | null = null;

  constructor(container: HTMLElement) {
    this.container = container;
    const width = container.clientWidth || 800;
    const height = container.clientHeight || 600;

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height);
    this.renderer.domElement.style.display = 'block';
    container.appendChild(this.renderer.domElement);

    this.labelRenderer = new CSS2DRenderer();
    this.labelRenderer.setSize(width, height);
    const labelDom = this.labelRenderer.domElement;
    labelDom.style.position = 'absolute';
    labelDom.style.inset = '0';
    labelDom.style.pointerEvents = 'none';
    container.appendChild(labelDom);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 300);
    this.camera.position.set(0, 1.6, 6);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.rotateSpeed = 0.85;
    this.controls.enablePan = false;
    this.controls.minDistance = 1.5;
    this.controls.maxDistance = 40;
    this.controls.autoRotateSpeed = 0.7;

    this.scene.add(new THREE.AmbientLight(0xffffff, 0.85));
    this.scene.add(new THREE.HemisphereLight(0xa8dbe4, 0x0a1418, 0.55));
    const key = new THREE.DirectionalLight(0xffffff, 1.5);
    key.position.set(4, 6, 8);
    this.scene.add(key);
    const fill = new THREE.DirectionalLight(0x6fd3e0, 0.55);
    fill.position.set(-7, -3, -6);
    this.scene.add(fill);
    const warm = new THREE.PointLight(0xffd7a0, 12, 30);
    warm.position.set(0, 1.5, 4);
    this.scene.add(warm);

    this.root = new THREE.Group();
    this.scene.add(this.root);
    this.atomGroup = new THREE.Group();
    this.sigmaGroup = new THREE.Group();
    this.cloudGroup = new THREE.Group();
    this.root.add(this.atomGroup, this.sigmaGroup, this.cloudGroup);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    this.loop();
  }

  /* ---------------------------- public API ---------------------------- */

  setMolecule(mol: MoleculeDef): void {
    this.disposeContent();
    this.mol = mol;
    this.timeline = getTimeline(mol);

    const centroid = new THREE.Vector3();
    mol.atoms.forEach((a) => centroid.add(new THREE.Vector3(a.pos[0], a.pos[1], a.pos[2])));
    centroid.divideScalar(mol.atoms.length || 1);

    const basePositions: THREE.Vector3[] = mol.atoms.map((a) =>
      new THREE.Vector3(a.pos[0], a.pos[1], a.pos[2]).sub(centroid),
    );

    /* 原子 */
    let maxRadius = 1;
    mol.atoms.forEach((atom, i) => {
      const info = getElement(atom.el);
      maxRadius = Math.max(maxRadius, basePositions[i].length());
      const group = new THREE.Group();
      group.position.copy(basePositions[i]);

      const coreMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(info.color),
        roughness: 0.36,
        metalness: 0.18,
        emissive: new THREE.Color(info.color),
        emissiveIntensity: 0.14,
      });
      const core = new THREE.Mesh(this.unitSphere, coreMat);
      core.scale.setScalar(info.radius);
      group.add(core);

      const haloMat = glowMaterial(info.color, 2.6, 0.85);
      const halo = new THREE.Mesh(this.unitSphere, haloMat);
      halo.scale.setScalar(info.radius * 1.65);
      halo.renderOrder = 1;
      group.add(halo);

      const cloudMat = glowMaterial(info.color, 1.6, 0.5);
      const cloud = new THREE.Mesh(this.unitSphere, cloudMat);
      cloud.scale.setScalar(info.radius * 2.5);
      cloud.renderOrder = 1;
      cloud.visible = this.options.showCloud;
      group.add(cloud);

      const el = document.createElement('div');
      el.className = 'mol-label';
      const symbol = document.createElement('span');
      symbol.textContent = atom.el;
      el.appendChild(symbol);
      if (atom.charge) {
        const charge = document.createElement('i');
        charge.textContent = atom.charge;
        el.appendChild(charge);
      }
      const label = new CSS2DObject(el);
      label.position.set(0, info.radius + 0.32, 0);
      label.visible = this.options.showLabels;
      group.add(label);

      this.atomGroup.add(group);
      const dir = basePositions[i].clone();
      if (dir.length() < 0.25) dir.set(0, 1, 0);
      dir.normalize();

      this.atoms.push({
        group,
        core,
        halo,
        cloud,
        coreMat,
        haloMat,
        cloudMat,
        label,
        base: basePositions[i].clone(),
        dir,
      });
    });

    /* 共享材质 */
    this.sigmaMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(BOND_COLORS.sigma),
      emissive: new THREE.Color(BOND_COLORS.sigma),
      emissiveIntensity: 0.55,
      roughness: 0.4,
      metalness: 0.1,
      transparent: true,
      opacity: 1,
    });
    this.piMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(BOND_COLORS.piLocal),
      emissive: new THREE.Color(BOND_COLORS.piLocal),
      emissiveIntensity: 0.7,
      roughness: 0.45,
      metalness: 0.05,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    });
    this.delocMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(BOND_COLORS.piDeloc),
      emissive: new THREE.Color(BOND_COLORS.piDeloc),
      emissiveIntensity: 0.75,
      roughness: 0.45,
      metalness: 0.05,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });

    /* σ 键 */
    mol.bonds.forEach((bond) => {
      const a = basePositions[bond.a];
      const b = basePositions[bond.b];
      if (!a || !b) return;
      const axis = b.clone().sub(a);
      const len = axis.length();
      if (len < 1e-4) return;
      const quat = new THREE.Quaternion().setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        axis.clone().normalize(),
      );
      const mesh = new THREE.Mesh(this.unitCylinder, this.sigmaMat as THREE.Material);
      mesh.quaternion.copy(quat);
      mesh.position.copy(a).add(b).multiplyScalar(0.5);
      const radius = Math.min(0.11, 0.075 + len * 0.022);
      mesh.scale.set(radius, len, radius);
      this.sigmaGroup.add(mesh);
      this.sigmas.push({ mesh, quat, mid: mesh.position.clone(), len });

      /* 定域 π 键：肩并肩重叠的双瓣电子云 */
      const piCount = bond.pi ?? 0;
      if (piCount > 0) {
        const xAxis = axis.clone().normalize();
        for (let k = 0; k < piCount; k += 1) {
          const raw = bond.piNormals?.[k] ?? (k === 0 ? undefined : bond.piNormals?.[0]);
          let normal: THREE.Vector3;
          if (raw) {
            normal = new THREE.Vector3(raw[0], raw[1], raw[2]);
          } else {
            normal = perpendicularTo(xAxis);
          }
          normal.addScaledVector(xAxis, -normal.dot(xAxis));
          if (normal.lengthSq() < 1e-5) normal = perpendicularTo(xAxis);
          normal.normalize();
          if (k > 0) normal.applyAxisAngle(xAxis, Math.PI / 2);
          const zAxis = new THREE.Vector3().crossVectors(xAxis, normal).normalize();
          const quatLobe = new THREE.Quaternion().setFromRotationMatrix(
            new THREE.Matrix4().makeBasis(xAxis, normal, zAxis),
          );
          const offset = 0.4 * len + 0.08;
          const mid = a.clone().add(b).multiplyScalar(0.5);
          for (const sign of [1, -1]) {
            const mesh = new THREE.Mesh(this.unitSphere, this.piMat as THREE.Material);
            mesh.position.copy(mid).addScaledVector(normal, sign * offset);
            mesh.quaternion.copy(quatLobe);
            const scale = new THREE.Vector3(0.42 * len, 0.2 + 0.02 * len, 0.3 + 0.02 * len);
            mesh.scale.copy(scale);
            mesh.renderOrder = 2;
            this.cloudGroup.add(mesh);
            this.clouds.push({
              mesh,
              basePos: mesh.position.clone(),
              baseScale: scale.clone(),
              baseQuat: quatLobe.clone(),
              kind: 'pi-local',
            });
          }
        }
      }
    });

    /* 离域 π 键 */
    (mol.delocalized ?? []).forEach((d) => {
      const pts = d.atoms.map((i) => basePositions[i]).filter(Boolean);
      if (pts.length < 2) return;
      const center = new THREE.Vector3();
      pts.forEach((p) => center.add(p));
      center.divideScalar(pts.length);
      const normal = d.normal
        ? new THREE.Vector3(d.normal[0], d.normal[1], d.normal[2]).normalize()
        : new THREE.Vector3(0, 0, 1);

      if (d.kind === 'ring') {
        let radius = 0;
        pts.forEach((p) => {
          radius += p.distanceTo(center);
        });
        radius /= pts.length;
        const geom = new THREE.TorusGeometry(radius, 0.15, 14, 80);
        const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);
        for (const sign of [1, -1]) {
          const mesh = new THREE.Mesh(geom, this.delocMat as THREE.Material);
          mesh.position.copy(center).addScaledVector(normal, sign * 0.62);
          mesh.quaternion.copy(quat);
          mesh.scale.setScalar(1);
          mesh.renderOrder = 2;
          this.cloudGroup.add(mesh);
          this.clouds.push({
            mesh,
            basePos: mesh.position.clone(),
            baseScale: new THREE.Vector3(1, 1, 1),
            baseQuat: quat.clone(),
            kind: 'pi-delocalized',
          });
        }
      } else {
        // 链状共轭体系：沿共轭骨架上下两侧铺开的 π 电子云带
        let farA = pts[0];
        let farB = pts[1];
        let maxD = -1;
        for (let i = 0; i < pts.length; i += 1) {
          for (let j = i + 1; j < pts.length; j += 1) {
            const dd = pts[i].distanceToSquared(pts[j]);
            if (dd > maxD) {
              maxD = dd;
              farA = pts[i];
              farB = pts[j];
            }
          }
        }
        const xAxis = farB.clone().sub(farA).normalize();
        let n = normal.clone().addScaledVector(xAxis, -normal.dot(xAxis));
        if (n.lengthSq() < 1e-5) n = perpendicularTo(xAxis);
        n.normalize();

        // 沿骨架排序，两端各延伸一小段，形成连续的 π 电子云带
        const ordered = [...pts].sort(
          (p, q) => p.clone().sub(center).dot(xAxis) - q.clone().sub(center).dot(xAxis),
        );
        const head = ordered[0];
        const tail = ordered[ordered.length - 1];
        const headDir = head.clone().sub(ordered[1]).normalize();
        const tailDir = tail.clone().sub(ordered[ordered.length - 2]).normalize();
        const spine = [
          head.clone().addScaledVector(headDir, 0.3),
          ...ordered,
          tail.clone().addScaledVector(tailDir, 0.3),
        ];

        for (const sign of [1, -1]) {
          const curvePts = spine.map((p) => p.clone().addScaledVector(n, sign * 0.55));
          const curve = new THREE.CatmullRomCurve3(curvePts, false, 'catmullrom', 0.35);
          const geom = new THREE.TubeGeometry(curve, ordered.length * 14, 0.21, 12, false);
          const mesh = new THREE.Mesh(geom, this.delocMat as THREE.Material);
          mesh.renderOrder = 2;
          this.cloudGroup.add(mesh);
          this.clouds.push({
            mesh,
            basePos: new THREE.Vector3(0, 0, 0),
            baseScale: new THREE.Vector3(1, 1, 1),
            baseQuat: new THREE.Quaternion(),
            kind: 'pi-delocalized',
          });
        }
      }
    });

    /* 相机自适应 */
    const fitRadius = Math.max(maxRadius + 0.6, 1.2);
    const dist = Math.max(4.4, fitRadius * 3.5);
    this.controls.minDistance = Math.max(1.5, dist * 0.35);
    this.controls.maxDistance = dist * 2.2;
    this.camera.position.set(0.6, dist * 0.26, dist);
    this.controls.target.set(0, 0, 0);
    this.controls.update();
    this.cameraTween = null;

    this.applyOptions();
    this.setProgress(this.progress);
  }

  setOptions(next: Partial<SceneOptions>): void {
    this.options = { ...this.options, ...next };
    this.applyOptions();
  }

  setProgress(p: number): void {
    this.progress = clamp01(p);
    const p2 = this.progress;
    if (!this.mol || !this.timeline) return;
    const tl = this.timeline;

    /* 原子靠近：从 1.05 倍的间距收缩到成键位置 */
    const approach = easeInOutCubic(clamp01(p2 / (tl.sigmaFrom - 0.02)));
    const spread = (1 - approach) * 1.05;
    this.atoms.forEach((a) => {
      a.group.position.copy(a.base).addScaledVector(a.dir, spread);
    });

    /* σ 键生长 */
    const sigmaGrowth = easeOutCubic(clamp01((p2 - (tl.sigmaFrom - 0.04)) / (tl.sigmaTo - tl.sigmaFrom + 0.04)));
    this.sigmas.forEach((s) => {
      const visible = sigmaGrowth > 0.001;
      s.mesh.visible = visible;
      if (!visible) return;
      const radius = Math.min(0.11, 0.075 + s.len * 0.022);
      s.mesh.position.copy(s.mid);
      s.mesh.scale.set(radius, s.len * sigmaGrowth, radius);
    });
    if (this.sigmaMat) {
      this.sigmaMat.emissiveIntensity = 0.45 + 0.85 * sigmaGrowth;
    }

    /* 定域 π 与离域 π 的生长 */
    const piGrowth = easeOutCubic(clamp01((p2 - tl.piFrom) / (tl.piTo - tl.piFrom)));
    this.clouds.forEach((c) => {
      const g = piGrowth;
      c.mesh.visible = g > 0.001;
      if (g <= 0.001) return;
      c.mesh.scale.copy(c.baseScale).multiplyScalar(0.35 + 0.65 * g);
      c.mesh.position.copy(c.basePos);
    });

    this.applyFocus();
  }

  setView(preset: 'front' | 'top' | 'side'): void {
    const dist = this.camera.position.distanceTo(this.controls.target) || 6;
    const target =
      preset === 'top'
        ? new THREE.Vector3(0, dist, 0.001)
        : preset === 'side'
          ? new THREE.Vector3(dist, dist * 0.12, 0.001)
          : new THREE.Vector3(0.4, dist * 0.16, dist);
    this.cameraTween = { from: this.camera.position.clone(), to: target, t: 0 };
  }

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.resizeObserver.disconnect();
    this.disposeContent();
    this.unitSphere.dispose();
    this.unitCylinder.dispose();
    this.controls.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
    if (this.labelRenderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.labelRenderer.domElement);
    }
  }

  /* ---------------------------- internals ---------------------------- */

  private disposeContent(): void {
    const clear = (group: THREE.Group) => {
      for (let i = group.children.length - 1; i >= 0; i -= 1) {
        const child = group.children[i];
        child.traverse((obj) => {
          const mesh = obj as THREE.Mesh;
          if (mesh.geometry && mesh.geometry !== this.unitSphere && mesh.geometry !== this.unitCylinder) {
            mesh.geometry.dispose();
          }
          if (mesh.material) {
            const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
            mats.forEach((m) => {
              if (m !== this.sigmaMat && m !== this.piMat && m !== this.delocMat) m.dispose();
            });
          }
          if (obj instanceof CSS2DObject && obj.element.parentNode) {
            obj.element.parentNode.removeChild(obj.element);
          }
        });
        group.remove(child);
      }
    };
    clear(this.atomGroup);
    clear(this.sigmaGroup);
    clear(this.cloudGroup);
    this.sigmaMat?.dispose();
    this.piMat?.dispose();
    this.delocMat?.dispose();
    this.sigmaMat = null;
    this.piMat = null;
    this.delocMat = null;
    this.atoms = [];
    this.sigmas = [];
    this.clouds = [];
  }

  private applyOptions(): void {
    this.atoms.forEach((a) => {
      a.label.visible = this.options.showLabels;
      a.cloud.visible = this.options.showCloud;
    });
    this.controls.autoRotate = this.options.autoRotate;
    this.applyFocus();
  }

  private applyFocus(): void {
    const focus = this.options.focus;
    const dim = 0.12;
    const sigmaFactor = focus === 'all' || focus === 'sigma' ? 1 : dim;
    const piFactor = focus === 'all' || focus === 'pi-local' ? 1 : dim;
    const delocFactor = focus === 'all' || focus === 'pi-delocalized' ? 1 : dim;

    if (this.sigmaMat) this.sigmaMat.opacity = sigmaFactor;
    if (this.piMat) this.piMat.opacity = 0.62 * piFactor;
    if (this.delocMat) this.delocMat.opacity = 0.55 * delocFactor;

    const atomDim = focus === 'all' ? 1 : 0.45;
    this.atoms.forEach((a) => {
      a.coreMat.emissiveIntensity = 0.14 * atomDim;
      a.haloMat.uniforms.uIntensity.value = 0.85 * atomDim;
      a.cloudMat.uniforms.uIntensity.value = 0.5 * atomDim;
    });
  }

  private handleResize(): void {
    const width = this.container.clientWidth || 800;
    const height = this.container.clientHeight || 600;
    this.renderer.setSize(width, height);
    this.labelRenderer.setSize(width, height);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  private loop = (): void => {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.loop);
    const now = performance.now();
    const dt = Math.min((now - this.lastTime) / 1000, 0.05);
    this.lastTime = now;

    if (this.cameraTween) {
      this.cameraTween.t = Math.min(1, this.cameraTween.t + dt / 0.55);
      const e = easeInOutCubic(this.cameraTween.t);
      this.camera.position.lerpVectors(this.cameraTween.from, this.cameraTween.to, e);
      if (this.cameraTween.t >= 1) this.cameraTween = null;
    }

    // 完成后电子云的呼吸感
    if (this.progress >= 0.999) {
      const pulse = 0.5 + 0.5 * Math.sin(now * 0.0015);
      if (this.piMat) this.piMat.emissiveIntensity = 0.62 + 0.22 * pulse;
      if (this.delocMat) this.delocMat.emissiveIntensity = 0.68 + 0.25 * pulse;
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
    this.labelRenderer.render(this.scene, this.camera);
  };
}
