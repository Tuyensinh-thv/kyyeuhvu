import React, { useEffect, useRef, useState, useCallback } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  SlidersHorizontal,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { YearbookItem } from '../data/yearbooks';
import {
  drawHardcoverCanvas,
  drawPageEdgesCanvas,
  drawSpineCanvas,
} from '../utils/coverArtRenderer';
import { soundEngine } from '../utils/soundEngine';
import { OFFICIAL_HVU_LOGO_PATH } from './HvuLogo';

interface ThreeBookshelfProps {
  books: YearbookItem[];
  logoSrc?: string | null;
  onSelectBook: (book: YearbookItem) => void;
  onOpenEditor?: () => void;
}

// Reusable module-level math objects (zero GC inside animation loop)
const _pointerNdc = new THREE.Vector2();

function createDigitalShelfTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#6E1416';
  ctx.fillRect(0, 0, 512, 512);

  for (let y = 0; y < 512; y += 2) {
    const wave = Math.sin(y * 0.045) * 8 + Math.cos(y * 0.14) * 4;
    const base = Math.floor(110 + wave);
    ctx.fillStyle = `rgb(${Math.min(165, base + 10)}, ${Math.max(18, Math.floor(base * 0.22))}, ${Math.max(18, Math.floor(base * 0.22))})`;
    ctx.fillRect(0, y, 512, 2);
  }
  // Subtle solar-gold digital micro-lines
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.18)';
  ctx.lineWidth = 1;
  for (let y = 16; y < 512; y += 48) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 16, 128, 128, 126);
  grad.addColorStop(0, 'rgba(90, 16, 18, 0.34)');
  grad.addColorStop(0.55, 'rgba(90, 16, 18, 0.13)');
  grad.addColorStop(1, 'rgba(90, 16, 18, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(canvas);
}

async function drawLogoMedallionCanvas(
  logoSrc: string | null,
  size = 512
): Promise<HTMLCanvasElement> {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const cx = size / 2;
  const cy = size / 2;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, size, size);

  const bgGrad = ctx.createRadialGradient(cx, cy, size * 0.1, cx, cy, size * 0.5);
  bgGrad.addColorStop(0, '#FFFFFF');
  bgGrad.addColorStop(1, '#FFF7E6');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, size, size);

  // CĐS Quốc gia Orange-Gold & Crimson double ring
  ctx.strokeStyle = '#F58220';
  ctx.lineWidth = size * 0.022;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.46, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(139, 26, 26, 0.35)';
  ctx.lineWidth = size * 0.006;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.43, 0, Math.PI * 2);
  ctx.stroke();

  const src = logoSrc || OFFICIAL_HVU_LOGO_PATH;
  const loaded = await new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });

  if (loaded) {
    const pad = size * 0.1;
    const drawSize = size - pad * 2;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, size * 0.41, 0, Math.PI * 2);
    ctx.clip();
    const scale = Math.min(drawSize / loaded.width, drawSize / loaded.height);
    const w = loaded.width * scale;
    const h = loaded.height * scale;
    ctx.drawImage(loaded, cx - w / 2, cy - h / 2, w, h);
    ctx.restore();
  } else {
    ctx.fillStyle = '#8C1D24';
    ctx.font = `700 ${Math.round(size * 0.22)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('HVU', cx, cy);
  }

  return canvas;
}

export const ThreeBookshelf: React.FC<ThreeBookshelfProps> = ({
  books,
  logoSrc = null,
  onSelectBook,
  onOpenEditor,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const onSelectBookRef = useRef(onSelectBook);
  onSelectBookRef.current = onSelectBook;

  const booksRef = useRef(books);
  booksRef.current = books;

  const logoSrcRef = useRef(logoSrc);
  logoSrcRef.current = logoSrc;

  const refreshTexturesRef = useRef<
    ((nextBooks: YearbookItem[], nextLogo: string | null) => void) | null
  >(null);

  const [activeIndex, setActiveIndex] = useState(0);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [autoRotate, setAutoRotate] = useState(() => {
    if (typeof window !== 'undefined' && window.matchMedia) {
      return !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }
    return true;
  });
  const [webglError, setWebglError] = useState(false);
  const [isDraggingUI, setIsDraggingUI] = useState(false);
  const [soundOn, setSoundOn] = useState(() => soundEngine.isEnabled());

  const toggleSound = () => {
    const next = !soundOn;
    soundEngine.setEnabled(next);
    setSoundOn(next);
  };

  const autoRotateRef = useRef(autoRotate);
  autoRotateRef.current = autoRotate;

  // Imperative control handles exposed from Three.js scene setup
  const spinToIndexRef = useRef<(idx: number) => void>(() => {});

  const handleStep = useCallback(
    (delta: number) => {
      const next = (activeIndex + delta + books.length) % books.length;
      soundEngine.playShelfPick();
      spinToIndexRef.current(next);
    },
    [activeIndex, books.length]
  );

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let disposed = false;
    let frameId = 0;

    // Detect software WebGL strictly by renderer string
    const isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError(true);
      return;
    }

    const width = container.clientWidth || 1280;
    const height = container.clientHeight || 680;

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'pan-y';

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
    };
    const onContextRestored = () => {
      // Scene resources remain; resume loop
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const scene = new THREE.Scene();
    const galleryBgColor = new THREE.Color('#FFF9EE');
    scene.background = galleryBgColor;
    scene.fog = new THREE.FogExp2(0xfff9ee, 0.036);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 60);
    camera.position.set(0, 1.85, 10.1);
    camera.lookAt(0, 0.18, 0);

    // Three-Point Studio Lighting + Warm Solar Fill
    const hemiLight = new THREE.HemisphereLight(0xfffbeb, 0x7c2d12, 1.0);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfffaf0, 2.25);
    keyLight.position.set(4.5, 7.5, 6.2);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 22;
    const d = 5.5;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xfde68a, 1.1);
    rimLight.position.set(-5.0, 4.2, -5.5);
    scene.add(rimLight);

    // Track disposable resources
    const geometriesToDispose: THREE.BufferGeometry[] = [];
    const materialsToDispose: THREE.Material[] = [];
    const texturesToDispose: THREE.Texture[] = [];

    // Ground gallery floor & contact shadow
    const floorGeo = new THREE.CircleGeometry(22, 64);
    geometriesToDispose.push(floorGeo);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0xf7eedb,
      roughness: 0.9,
      metalness: 0.03,
    });
    materialsToDispose.push(floorMat);
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -1.16;
    floor.receiveShadow = true;
    scene.add(floor);

    const shadowTex = createContactShadowTexture();
    texturesToDispose.push(shadowTex);
    const shadowGeo = new THREE.PlaneGeometry(8.2, 8.2);
    geometriesToDispose.push(shadowGeo);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.7,
    });
    materialsToDispose.push(shadowMat);
    const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = -1.14;
    scene.add(contactShadow);

    // Rotating Carousel Group
    const carouselGroup = new THREE.Group();
    scene.add(carouselGroup);

    const techTex = createDigitalShelfTexture();
    techTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    texturesToDispose.push(techTex);

    const walnutMat = new THREE.MeshStandardMaterial({
      map: techTex,
      roughness: 0.36,
      metalness: 0.18,
    });
    const darkWalnutMat = new THREE.MeshStandardMaterial({
      color: 0x5a1012,
      roughness: 0.44,
      metalness: 0.2,
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xf5b700,
      roughness: 0.22,
      metalness: 0.9,
    });
    const cyanRingMat = new THREE.MeshStandardMaterial({
      color: 0xf58220,
      roughness: 0.25,
      metalness: 0.72,
      emissive: 0xea580c,
      emissiveIntensity: 0.22,
    });
    materialsToDispose.push(walnutMat, darkWalnutMat, brassMat, cyanRingMat);

    // Pedestal Base & Shelf Discs (Composite multi-part architectural shelf)
    const shelfRadius = 3.55;

    const plinthGeo = new THREE.CylinderGeometry(2.3, 2.55, 0.26, 64);
    const lowerDiscGeo = new THREE.CylinderGeometry(shelfRadius, shelfRadius + 0.08, 0.16, 72);
    const brassRimGeo = new THREE.TorusGeometry(shelfRadius + 0.02, 0.032, 16, 80);
    const innerRingGeo = new THREE.TorusGeometry(1.9, 0.022, 12, 64);
    const topCapGeo = new THREE.CylinderGeometry(1.75, 1.85, 0.12, 48);
    geometriesToDispose.push(plinthGeo, lowerDiscGeo, brassRimGeo, innerRingGeo, topCapGeo);

    const plinth = new THREE.Mesh(plinthGeo, darkWalnutMat);
    plinth.position.y = -1.03;
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    carouselGroup.add(plinth);

    const lowerDisc = new THREE.Mesh(lowerDiscGeo, walnutMat);
    lowerDisc.position.y = -0.82;
    lowerDisc.castShadow = true;
    lowerDisc.receiveShadow = true;
    carouselGroup.add(lowerDisc);

    const brassRim = new THREE.Mesh(brassRimGeo, brassMat);
    brassRim.rotation.x = Math.PI / 2;
    brassRim.position.y = -0.75;
    carouselGroup.add(brassRim);

    const innerRing = new THREE.Mesh(innerRingGeo, cyanRingMat);
    innerRing.rotation.x = Math.PI / 2;
    innerRing.position.y = -0.73;
    carouselGroup.add(innerRing);

    // Central turned architectural column via LatheGeometry
    const lathePoints = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.75, 0.0),
      new THREE.Vector2(0.70, 0.16),
      new THREE.Vector2(0.48, 0.32),
      new THREE.Vector2(0.44, 1.18),
      new THREE.Vector2(0.56, 1.42),
      new THREE.Vector2(0.66, 1.54),
      new THREE.Vector2(0.32, 1.66),
      new THREE.Vector2(0.0, 1.72),
    ];
    const columnGeo = new THREE.LatheGeometry(lathePoints, 48);
    geometriesToDispose.push(columnGeo);
    const columnMesh = new THREE.Mesh(columnGeo, darkWalnutMat);
    columnMesh.position.y = -0.74;
    columnMesh.castShadow = true;
    columnMesh.receiveShadow = true;
    carouselGroup.add(columnMesh);

    // Cyan-silver decorative collar on central column
    const collarGeo = new THREE.TorusGeometry(0.46, 0.03, 14, 48);
    geometriesToDispose.push(collarGeo);
    const collar1 = new THREE.Mesh(collarGeo, cyanRingMat);
    collar1.rotation.x = Math.PI / 2;
    collar1.position.y = -0.15;
    carouselGroup.add(collar1);
    const collar2 = new THREE.Mesh(collarGeo, cyanRingMat);
    collar2.rotation.x = Math.PI / 2;
    collar2.position.y = 0.48;
    carouselGroup.add(collar2);

    const topCap = new THREE.Mesh(topCapGeo, walnutMat);
    topCap.position.y = 0.96;
    topCap.castShadow = true;
    carouselGroup.add(topCap);

    // Upper gold & cyan gallery rail
    const railGeo = new THREE.TorusGeometry(1.78, 0.025, 14, 64);
    geometriesToDispose.push(railGeo);
    const upperRail = new THREE.Mesh(railGeo, brassMat);
    upperRail.rotation.x = Math.PI / 2;
    upperRail.position.y = 1.02;
    carouselGroup.add(upperRail);

    // Horizontally Rotating 3D HVU Logo Crest mounted atop the shelf pedestal (y = 1.02)
    const logoCrestGroup = new THREE.Group();
    logoCrestGroup.position.set(0, 1.02, 0);
    scene.add(logoCrestGroup);

    const crestBaseGeo = new THREE.CylinderGeometry(0.32, 0.42, 0.08, 48);
    const crestCollarGeo = new THREE.CylinderGeometry(0.14, 0.22, 0.08, 36);
    const crestStemGeo = new THREE.CylinderGeometry(0.055, 0.075, 0.14, 24);
    const crestBezelGeo = new THREE.TorusGeometry(0.56, 0.042, 20, 64);
    const crestCoreGeo = new THREE.CylinderGeometry(0.54, 0.54, 0.052, 64);
    const crestFaceGeo = new THREE.CircleGeometry(0.525, 64);
    geometriesToDispose.push(
      crestBaseGeo,
      crestCollarGeo,
      crestStemGeo,
      crestBezelGeo,
      crestCoreGeo,
      crestFaceGeo
    );

    const logoPlateMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.3,
      metalness: 0.06,
    });
    materialsToDispose.push(logoPlateMat);

    const crestBase = new THREE.Mesh(crestBaseGeo, brassMat);
    crestBase.position.y = 0.04;
    crestBase.castShadow = true;
    crestBase.receiveShadow = true;
    logoCrestGroup.add(crestBase);

    const crestCollar = new THREE.Mesh(crestCollarGeo, darkWalnutMat);
    crestCollar.position.y = 0.12;
    crestCollar.castShadow = true;
    logoCrestGroup.add(crestCollar);

    const crestStem = new THREE.Mesh(crestStemGeo, brassMat);
    crestStem.position.y = 0.21;
    crestStem.castShadow = true;
    logoCrestGroup.add(crestStem);

    const crestBezel = new THREE.Mesh(crestBezelGeo, brassMat);
    crestBezel.position.y = 0.78;
    crestBezel.castShadow = true;
    logoCrestGroup.add(crestBezel);

    const crestCore = new THREE.Mesh(crestCoreGeo, brassMat);
    crestCore.rotation.x = Math.PI / 2;
    crestCore.position.y = 0.78;
    crestCore.castShadow = true;
    logoCrestGroup.add(crestCore);

    const crestFrontFace = new THREE.Mesh(crestFaceGeo, logoPlateMat);
    crestFrontFace.position.set(0, 0.78, 0.028);
    logoCrestGroup.add(crestFrontFace);

    const crestBackFace = new THREE.Mesh(crestFaceGeo, logoPlateMat);
    crestBackFace.position.set(0, 0.78, -0.028);
    crestBackFace.rotation.y = Math.PI;
    logoCrestGroup.add(crestBackFace);

    // Landscape (khổ ngang) hardcover book geometries (~1.45:1 aspect)
    const bookW = 1.72;
    const bookH = 1.18;
    const bookThick = 0.22;
    const coverBoardThick = 0.026;

    const frontBoardGeo = new THREE.BoxGeometry(bookW, bookH, coverBoardThick);
    const backBoardGeo = new THREE.BoxGeometry(bookW, bookH, coverBoardThick);
    const pageBlockGeo = new THREE.BoxGeometry(
      bookW - 0.05,
      bookH - 0.06,
      bookThick - coverBoardThick * 2
    );
    const spineGeo = new THREE.CylinderGeometry(
      bookThick / 2,
      bookThick / 2,
      bookH,
      20,
      1,
      false,
      Math.PI,
      Math.PI
    );
    const headbandGeo = new THREE.BoxGeometry(bookW - 0.14, 0.024, bookThick - 0.05);
    const hitBoxGeo = new THREE.BoxGeometry(bookW + 0.16, bookH + 0.18, bookThick + 0.18);

    geometriesToDispose.push(
      frontBoardGeo,
      backBoardGeo,
      pageBlockGeo,
      spineGeo,
      headbandGeo,
      hitBoxGeo
    );

    const pageEdgeCanvas = drawPageEdgesCanvas();
    const pageEdgeTex = new THREE.CanvasTexture(pageEdgeCanvas);
    pageEdgeTex.colorSpace = THREE.SRGBColorSpace;
    pageEdgeTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    texturesToDispose.push(pageEdgeTex);

    const pageBlockMat = new THREE.MeshStandardMaterial({
      map: pageEdgeTex,
      roughness: 0.88,
      metalness: 0.0,
    });
    materialsToDispose.push(pageBlockMat);

    const cradleGeo = new THREE.BoxGeometry(1.28, 0.045, 0.34);
    geometriesToDispose.push(cradleGeo);

    const bookSlots: {
      bookId: string;
      group: THREE.Group;
      hitMesh: THREE.Mesh;
      baseAngle: number;
      basePos: THREE.Vector3;
      baseScale: number;
      currentLift: number;
      currentTilt: number;
      currentScale: number;
      slotMats: THREE.Material[];
      frontCoverMat: THREE.MeshStandardMaterial;
      spineMat: THREE.MeshStandardMaterial;
    }[] = [];

    const hitMeshes: THREE.Mesh[] = [];
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    let textureGenToken = 0;

    // Carousel Rotation & Interaction State (declared before syncBookSlots)
    let currentRotY = 0;
    let targetRotY: number | null = null;
    let angularVelocity = 0;
    let isPointerDown = false;
    let pointerStartX = 0;
    let pointerStartY = 0;
    let lastPointerX = 0;
    let totalDragDist = 0;
    let lastMoveTime = 0;
    let currentHoverIdx: number | null = null;
    let reportedActiveIdx = 0;

    const clearBookSlots = () => {
      currentHoverIdx = null;
      setHoveredIndex(null);
      for (const slot of bookSlots) {
        carouselGroup.remove(slot.group);
        for (const mat of slot.slotMats) {
          const stdMat = mat as THREE.MeshStandardMaterial;
          if (stdMat.map) {
            stdMat.map.dispose();
          }
          mat.dispose();
        }
      }
      bookSlots.length = 0;
      hitMeshes.length = 0;
    };

    const buildBookSlots = (targetBooks: YearbookItem[]) => {
      clearBookSlots();
      const n = Math.max(1, targetBooks.length);
      const orbitRadius = n > 6 ? Math.min(2.85, 2.62 + (n - 6) * 0.04) : 2.62;
      const baseScale = n > 8 ? Math.max(0.68, 8 / n) : 1;

      targetBooks.forEach((book, idx) => {
        const angle = (idx / n) * Math.PI * 2;
        const slotGroup = new THREE.Group();

        const bx = Math.sin(angle) * orbitRadius;
        const bz = Math.cos(angle) * orbitRadius;
        slotGroup.position.set(bx, -0.04, bz);
        slotGroup.rotation.order = 'YXZ';
        slotGroup.rotation.y = angle;
        slotGroup.rotation.x = -0.14;
        slotGroup.scale.setScalar(baseScale);

        const clothMat = new THREE.MeshStandardMaterial({
          color: new THREE.Color(book.spineColor),
          roughness: 0.62,
          metalness: 0.06,
        });
        const frontCoverMat = new THREE.MeshStandardMaterial({
          color: new THREE.Color(book.coverTint),
          roughness: 0.42,
          metalness: 0.12,
        });
        const spineMat = new THREE.MeshStandardMaterial({
          color: new THREE.Color(book.spineColor),
          roughness: 0.5,
          metalness: 0.12,
        });
        const headbandMat = new THREE.MeshStandardMaterial({
          color: new THREE.Color(book.accentColor),
          roughness: 0.35,
          metalness: 0.65,
        });
        const hitMat = new THREE.MeshBasicMaterial({
          transparent: true,
          opacity: 0,
          depthWrite: false,
        });

        const frontBoard = new THREE.Mesh(frontBoardGeo, frontCoverMat);
        frontBoard.position.z = (bookThick - coverBoardThick) / 2;
        frontBoard.castShadow = true;
        frontBoard.receiveShadow = true;
        slotGroup.add(frontBoard);

        const backBoard = new THREE.Mesh(backBoardGeo, clothMat);
        backBoard.position.z = -(bookThick - coverBoardThick) / 2;
        backBoard.castShadow = true;
        backBoard.receiveShadow = true;
        slotGroup.add(backBoard);

        const pageBlock = new THREE.Mesh(pageBlockGeo, pageBlockMat);
        pageBlock.position.x = 0.02;
        pageBlock.castShadow = true;
        slotGroup.add(pageBlock);

        const spine = new THREE.Mesh(spineGeo, spineMat);
        spine.position.x = -bookW / 2;
        spine.rotation.y = -Math.PI / 2;
        spine.castShadow = true;
        slotGroup.add(spine);

        const topBand = new THREE.Mesh(headbandGeo, headbandMat);
        topBand.position.set(0.01, bookH / 2 - 0.032, 0);
        slotGroup.add(topBand);

        const botBand = new THREE.Mesh(headbandGeo, headbandMat);
        botBand.position.set(0.01, -bookH / 2 + 0.032, 0);
        slotGroup.add(botBand);

        const cradle = new THREE.Mesh(cradleGeo, brassMat);
        cradle.position.set(0, -bookH / 2 - 0.025, 0);
        slotGroup.add(cradle);

        const hitMesh = new THREE.Mesh(hitBoxGeo, hitMat);
        hitMesh.layers.set(1);
        hitMesh.userData.bookIndex = idx;
        slotGroup.add(hitMesh);

        carouselGroup.add(slotGroup);
        hitMeshes.push(hitMesh);
        bookSlots.push({
          bookId: book.id,
          group: slotGroup,
          hitMesh,
          baseAngle: angle,
          basePos: slotGroup.position.clone(),
          baseScale,
          currentLift: 0,
          currentTilt: -0.14,
          currentScale: baseScale,
          slotMats: [clothMat, frontCoverMat, spineMat, headbandMat, hitMat],
          frontCoverMat,
          spineMat,
        });
      });

      const clampedIdx = Math.min(reportedActiveIdx, Math.max(0, n - 1));
      reportedActiveIdx = clampedIdx;
      setActiveIndex(clampedIdx);
    };

    const applyBookTextures = (
      targetBooks: YearbookItem[],
      targetLogo: string | null
    ) => {
      const token = ++textureGenToken;
      const structureMatches =
        bookSlots.length === targetBooks.length &&
        bookSlots.every((slot, i) => slot.bookId === targetBooks[i].id);

      if (!structureMatches) {
        buildBookSlots(targetBooks);
      }

      void drawLogoMedallionCanvas(targetLogo, 512).then((c) => {
        if (disposed || token !== textureGenToken) return;
        const prevMap = logoPlateMat.map;
        const tex = new THREE.CanvasTexture(c);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = maxAniso;
        texturesToDispose.push(tex);
        logoPlateMat.map = tex;
        logoPlateMat.needsUpdate = true;
        if (prevMap) prevMap.dispose();
      });

      targetBooks.forEach((book, idx) => {
        const slot = bookSlots[idx];
        if (!slot) return;

        void drawHardcoverCanvas(book, 1600, 1114, targetLogo).then((c) => {
          if (disposed || token !== textureGenToken) return;
          const prevMap = slot.frontCoverMat.map;
          const tex = new THREE.CanvasTexture(c);
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.anisotropy = maxAniso;
          tex.minFilter = THREE.LinearFilter;
          tex.magFilter = THREE.LinearFilter;
          tex.generateMipmaps = false;
          texturesToDispose.push(tex);
          slot.frontCoverMat.map = tex;
          slot.frontCoverMat.color.setHex(0xffffff);
          slot.frontCoverMat.roughness = 0.22;
          slot.frontCoverMat.metalness = 0.04;
          slot.frontCoverMat.needsUpdate = true;
          if (prevMap) prevMap.dispose();
        });

        void drawSpineCanvas(book, 192, 780).then((c) => {
          if (disposed || token !== textureGenToken) return;
          const prevMap = slot.spineMat.map;
          const tex = new THREE.CanvasTexture(c);
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.anisotropy = maxAniso;
          texturesToDispose.push(tex);
          slot.spineMat.map = tex;
          slot.spineMat.color.setHex(0xffffff);
          slot.spineMat.needsUpdate = true;
          if (prevMap) prevMap.dispose();
        });
      });
    };

    refreshTexturesRef.current = applyBookTextures;
    applyBookTextures(booksRef.current, logoSrcRef.current);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);

    const updatePointerNdc = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      _pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      _pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    };

    const pickBookAt = (clientX: number, clientY: number): number | null => {
      updatePointerNdc(clientX, clientY);
      raycaster.setFromCamera(_pointerNdc, camera);
      const hits = raycaster.intersectObjects(hitMeshes, false);
      if (hits.length > 0) {
        const idx = hits[0].object.userData.bookIndex;
        return typeof idx === 'number' ? idx : null;
      }
      return null;
    };

    spinToIndexRef.current = (idx: number) => {
      const slotCount = Math.max(1, bookSlots.length);
      const safeIdx = ((idx % slotCount) + slotCount) % slotCount;
      const desiredMod = -((safeIdx / slotCount) * Math.PI * 2);
      const twoPi = Math.PI * 2;
      let diff = ((desiredMod - currentRotY) % twoPi + twoPi) % twoPi;
      if (diff > Math.PI) diff -= twoPi;
      targetRotY = currentRotY + diff;
      angularVelocity = 0;
      setActiveIndex(safeIdx);
      reportedActiveIdx = safeIdx;
    };

    let lastHoverCheck = 0;

    const handlePointerDown = (e: PointerEvent) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      isPointerDown = true;
      pointerStartX = e.clientX;
      pointerStartY = e.clientY;
      lastPointerX = e.clientX;
      totalDragDist = 0;
      lastMoveTime = performance.now();
      targetRotY = null;
      angularVelocity = 0;
      setIsDraggingUI(true);
      try {
        renderer.domElement.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if capture unavailable
      }
    };

    const handlePointerMove = (e: PointerEvent) => {
      const now = performance.now();
      if (isPointerDown) {
        const dx = e.clientX - lastPointerX;
        const dy = e.clientY - pointerStartY;
        totalDragDist += Math.hypot(dx, e.clientY - pointerStartY);
        if (Math.abs(dx) > 0.5) {
          const dt = Math.max(0.008, (now - lastMoveTime) / 1000);
          const rotDelta = dx * 0.0062;
          currentRotY += rotDelta;
          angularVelocity = THREE.MathUtils.clamp(rotDelta / dt, -5.5, 5.5);
        }
        lastPointerX = e.clientX;
        pointerStartY = e.clientY;
        lastMoveTime = now;
        // Also track horizontal vs initial position
        totalDragDist = Math.max(
          totalDragDist,
          Math.hypot(e.clientX - pointerStartX, dy)
        );
        return;
      }

      // Throttled hover raycast
      if (now - lastHoverCheck < 40) return;
      lastHoverCheck = now;
      const hitIdx = pickBookAt(e.clientX, e.clientY);
      if (hitIdx !== currentHoverIdx) {
        currentHoverIdx = hitIdx;
        setHoveredIndex(hitIdx);
        renderer.domElement.style.cursor = hitIdx !== null ? 'pointer' : 'grab';
      }
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (!isPointerDown) return;
      isPointerDown = false;
      setIsDraggingUI(false);
      try {
        renderer.domElement.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore
      }

      const travel = Math.hypot(
        e.clientX - pointerStartX,
        e.clientY - pointerStartY
      );
      if (travel < 10 && totalDragDist < 14) {
        const picked = pickBookAt(e.clientX, e.clientY);
        if (picked !== null) {
          soundEngine.playShelfPick();
          const chosenBook = booksRef.current[picked];
          if (chosenBook) {
            spinToIndexRef.current(picked);
            onSelectBookRef.current(chosenBook);
          }
        }
      }
    };

    const handlePointerLeave = () => {
      if (!isPointerDown && currentHoverIdx !== null) {
        currentHoverIdx = null;
        setHoveredIndex(null);
        renderer.domElement.style.cursor = 'grab';
      }
    };

    renderer.domElement.style.cursor = 'grab';
    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointermove', handlePointerMove);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);
    renderer.domElement.addEventListener('pointercancel', handlePointerUp);
    renderer.domElement.addEventListener('pointerleave', handlePointerLeave);

    const handleResize = () => {
      if (!container || disposed) return;
      const w = container.clientWidth || 1280;
      const h = container.clientHeight || 680;
      camera.aspect = w / h;
      // Pull camera slightly back on narrow mobile viewports so carousel + logo crest fit cleanly
      camera.position.z = w < 640 ? 12.8 : w < 1024 ? 11.2 : 10.1;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);
    handleResize();

    const clock = new THREE.Clock();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || !gl.fenceSync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;
      const dt = Math.min(clock.getDelta(), 0.08);

      if (!isPointerDown) {
        if (targetRotY !== null) {
          currentRotY = THREE.MathUtils.damp(currentRotY, targetRotY, 6.5, dt);
          if (Math.abs(currentRotY - targetRotY) < 0.002) {
            currentRotY = targetRotY;
            targetRotY = null;
          }
        } else {
          if (Math.abs(angularVelocity) > 0.002) {
            currentRotY += angularVelocity * dt;
            angularVelocity *= Math.exp(-3.6 * dt);
          } else if (autoRotateRef.current && currentHoverIdx === null) {
            currentRotY += 0.22 * dt;
          }
        }
      }

      carouselGroup.rotation.y = currentRotY;
      // Continuous horizontal Y-axis spin (reversed direction) on the top university logo medallion
      logoCrestGroup.rotation.y = (logoCrestGroup.rotation.y - 0.65 * dt) % (Math.PI * 2);

      // Determine front-most book facing +Z camera
      const twoPi = Math.PI * 2;
      let frontIdx = 0;
      let bestZ = -Infinity;

      for (let i = 0; i < bookSlots.length; i++) {
        const slot = bookSlots[i];
        const worldAngle = slot.baseAngle + currentRotY;
        const zDepth = Math.cos(worldAngle);
        if (zDepth > bestZ) {
          bestZ = zDepth;
          frontIdx = i;
        }

        const isHovered = currentHoverIdx === i;
        const isFront = zDepth > 0.88;
        const targetLift = isHovered ? 0.24 : isFront ? 0.07 : 0;
        const targetTilt = isHovered ? -0.02 : -0.14;
        const targetScale = (isHovered ? 1.06 : 1.0) * slot.baseScale;

        slot.currentLift = THREE.MathUtils.damp(slot.currentLift, targetLift, 9, dt);
        slot.currentTilt = THREE.MathUtils.damp(slot.currentTilt, targetTilt, 9, dt);
        slot.currentScale = THREE.MathUtils.damp(slot.currentScale, targetScale, 9, dt);

        slot.group.position.y = -0.04 + slot.currentLift;
        slot.group.rotation.x = slot.currentTilt;
        slot.group.scale.setScalar(slot.currentScale);
      }

      // Sync React active index only when it actually changes
      const slotCount = Math.max(1, bookSlots.length);
      const normalizedFront = ((frontIdx % slotCount) + slotCount) % slotCount;
      if (normalizedFront !== reportedActiveIdx && targetRotY === null) {
        reportedActiveIdx = normalizedFront;
        setActiveIndex(normalizedFront);
      }

      // Stable camera look target framing both the top rotating crest and bottom shelf clearance
      camera.lookAt(0, 0.18, 0);

      // Keep rotation angle bounded cleanly when idle
      if (targetRotY === null && Math.abs(currentRotY) > twoPi * 100) {
        currentRotY = currentRotY % twoPi;
      }

      renderer.render(scene, camera);
      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    if (isSoftwareGl) {
      // Initial render + paced loop
      tick();
    } else {
      frameId = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointermove', handlePointerMove);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      renderer.domElement.removeEventListener('pointercancel', handlePointerUp);
      renderer.domElement.removeEventListener('pointerleave', handlePointerLeave);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);

      clearBookSlots();
      geometriesToDispose.forEach((g) => g.dispose());
      materialsToDispose.forEach((m) => m.dispose());
      texturesToDispose.forEach((t) => t.dispose());
      envTex.dispose();
      renderer.dispose();
      refreshTexturesRef.current = null;
    };
  }, []);

  useEffect(() => {
    refreshTexturesRef.current?.(books, logoSrc ?? null);
  }, [books, logoSrc]);

  const displayedBook =
    books[hoveredIndex !== null ? hoveredIndex : activeIndex] ?? books[0];

  if (webglError) {
    return (
      <div className="relative w-full h-screen bg-[#FFF9EE] flex items-center justify-center p-8 overflow-y-auto">
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-4 max-w-6xl w-full">
          {books.map((book) => (
            <button
              key={book.id}
              onClick={() => onSelectBook(book)}
              className="group text-left bg-white border border-[#8B1A1A]/15 p-3 hover:border-[#F58220] transition-colors rounded-lg"
            >
              <div className="aspect-[16/11] overflow-hidden bg-amber-50 mb-3 rounded">
                <img
                  src={book.coverImage}
                  alt={book.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
              </div>
              <p className="font-serif font-semibold text-sm text-[#5A1012] line-clamp-2">
                {book.shortTitle}
              </p>
              <p className="font-mono text-xs text-[#D96B08] mt-1 tabular-nums">
                {book.year}
              </p>
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <section
      id="tu-sach-3d"
      aria-label="Kệ sách 3D Trường Đại học Hùng Vương"
      className="relative w-full h-screen overflow-hidden bg-[#FFF9EE]"
    >
      {/* Dedicated Three.js Canvas Mount (No sibling overlays inside ref) */}
      <div
        ref={mountRef}
        className={`w-full h-full ${isDraggingUI ? 'cursor-grabbing' : ''}`}
      />

      {/* Centered Top Institutional Title with CĐS Quốc gia Gold-Orange-Red accent rule */}
      <div className="pointer-events-none absolute top-5 sm:top-6 left-1/2 -translate-x-1/2 z-10 w-full px-6 text-center">
        <h1 className="font-serif text-lg sm:text-2xl lg:text-[28px] font-bold tracking-[0.08em] uppercase text-[#6E1416] leading-snug text-balance">
          KỆ SÁCH TRƯỜNG ĐẠI HỌC HÙNG VƯƠNG
        </h1>
        <div className="mx-auto mt-2 flex items-center justify-center gap-1.5">
          <span className="h-[2.5px] w-10 bg-[#8B1A1A]" />
          <span className="h-[2.5px] w-7 bg-[#F58220]" />
          <span className="h-[2.5px] w-5 bg-[#FACC15]" />
        </div>
      </div>

      {/* Bottom 3-Zone Single-Line Bar: Left Credit | Center 1-Line Title | Right 3 Slide Buttons + 1 Customize Icon */}
      <div className="pointer-events-none absolute bottom-4 left-4 right-4 sm:bottom-5 sm:left-7 sm:right-7 z-20 flex flex-col md:grid md:grid-cols-[1fr_auto_1fr] items-center gap-2.5 md:gap-4">
        {/* Zone 1 (Left): Attribution */}
        <p className="order-3 md:order-1 md:justify-self-start text-[11px] sm:text-xs font-medium text-[#78716C] whitespace-nowrap">
          © 2026 · Phát triển bởi Tổ Chuyển đổi số
        </p>

        {/* Zone 2 (Center): Exact 1-Line Yearbook Title Card */}
        <button
          type="button"
          onClick={() => {
            soundEngine.playShelfPick();
            onSelectBook(displayedBook);
          }}
          title="Nhấp để mở đọc PDF"
          className="pointer-events-auto order-1 md:order-2 md:justify-self-center h-10 max-w-[min(780px,94vw)] px-6 bg-white hover:bg-[#FFFBF2] border border-[#8B1A1A]/15 hover:border-[#F58220]/70 rounded-xl shadow-md flex items-center justify-center transition-colors cursor-pointer"
        >
          <span className="font-serif text-xs sm:text-sm md:text-base font-bold text-[#5A1012] uppercase tracking-normal whitespace-nowrap overflow-hidden text-ellipsis">
            {displayedBook.title}
          </span>
        </button>

        {/* Zone 3 (Right): Single-Line Control Bar (3 Slide Buttons + 1 Customize Icon + 1 Music Icon) */}
        <div className="pointer-events-auto order-2 md:order-3 md:justify-self-end h-10 px-1.5 bg-[#6E1416] border border-[#F5B700]/45 rounded-xl shadow-lg flex items-center gap-1">
          <button
            type="button"
            onClick={() => handleStep(-1)}
            title="Cuốn trước"
            aria-label="Xoay tới cuốn trước"
            className="h-7 w-7 inline-flex items-center justify-center rounded-lg hover:bg-white/10 text-[#FFF8EB] hover:text-[#FACC15] transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setAutoRotate((v) => !v)}
            title={autoRotate ? 'Tạm dừng xoay tự động' : 'Tiếp tục xoay tự động'}
            aria-label={autoRotate ? 'Tạm dừng xoay' : 'Tự động xoay'}
            className="h-7 px-2.5 inline-flex items-center justify-center rounded-lg bg-[#8C1D24] hover:bg-[#EA580C] text-[#FACC15] border border-[#F5B700]/40 transition-colors cursor-pointer"
          >
            {autoRotate ? (
              <Pause className="w-3.5 h-3.5" />
            ) : (
              <Play className="w-3.5 h-3.5" />
            )}
          </button>
          <button
            type="button"
            onClick={() => handleStep(1)}
            title="Cuốn tiếp theo"
            aria-label="Xoay tới cuốn tiếp theo"
            className="h-7 w-7 inline-flex items-center justify-center rounded-lg hover:bg-white/10 text-[#FFF8EB] hover:text-[#FACC15] transition-colors cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          {onOpenEditor && (
            <>
              <span className="w-px h-5 bg-[#F5B700]/25 mx-0.5" aria-hidden="true" />
              <button
                type="button"
                onClick={onOpenEditor}
                title="Tùy chỉnh Logo, Ảnh & PDF"
                aria-label="Tùy chỉnh Logo, Ảnh & PDF"
                className="h-7 w-7 inline-flex items-center justify-center rounded-lg hover:bg-white/10 text-[#FFF8EB] hover:text-[#FACC15] transition-colors cursor-pointer"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
              </button>
            </>
          )}

          <span className="w-px h-5 bg-[#F5B700]/25 mx-0.5" aria-hidden="true" />
          <button
            type="button"
            onClick={toggleSound}
            title={soundOn ? 'Tắt nhạc nền (Đại học Hùng Vương)' : 'Bật nhạc nền (Đại học Hùng Vương)'}
            aria-label={soundOn ? 'Tắt nhạc nền' : 'Bật nhạc nền'}
            className="h-7 w-7 inline-flex items-center justify-center rounded-lg hover:bg-white/10 text-[#FFF8EB] hover:text-[#FACC15] transition-colors cursor-pointer"
          >
            {soundOn ? (
              <Volume2 className="w-3.5 h-3.5 text-[#FACC15]" />
            ) : (
              <VolumeX className="w-3.5 h-3.5 text-white/50" />
            )}
          </button>
        </div>
      </div>
    </section>
  );
};
