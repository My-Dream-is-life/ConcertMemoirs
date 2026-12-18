import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { LiveSceneConfig, LiveSceneTrack, ScenePalette, SeatView } from '@/types';
import {
  SCENE,
  createSeatCatalog,
  getChapterAt,
  getChapterStart,
  getEndingWindow,
  getLyricAt,
  getRevealWindow,
  type SeatCatalog,
} from './presets';
import {
  StagePainter,
  createCrowdTexture,
  createGlowTexture,
  createSignTexture,
  createStickTexture,
} from './stageContent';

export interface SceneTick {
  time: number;
  progress: number;
  chapterIndex: number;
  lyric: string;
  playing: boolean;
  /** 声音是否真正在播放（用于提示用户开启声音） */
  audioActive: boolean;
}

export interface EngineCallbacks {
  onTick?: (tick: SceneTick) => void;
  onEnded?: () => void;
}

export interface EngineOptions {
  /** 场景配置：曲目列表、机位与场馆数据 */
  scene: LiveSceneConfig;
  /** 初始曲目下标 */
  trackIndex?: number;
  /** 由 React 侧解析好的本地化文案（大屏序幕标题 / 副标题） */
  labels?: {
    songTitle?: string;
    songCredit?: string;
  };
}

interface PaletteColors {
  primary: THREE.Color;
  secondary: THREE.Color;
  accent: THREE.Color;
  stick: THREE.Color;
  beam: THREE.Color;
}

interface Beam {
  mesh: THREE.Mesh;
  source: THREE.Vector3;
  sweepAmp: number;
  sweepSpeed: number;
  phase: number;
  baseX: number;
  roof?: boolean;
}

interface CrowdGroup {
  geometry: THREE.BufferGeometry;
  material: THREE.ShaderMaterial;
  total: number;
}

const CENTER_Z = SCENE.centerZ;
const FIELD_RX = SCENE.fieldRx;
const FIELD_RZ = SCENE.fieldRz;
const STAGE_Z = SCENE.stageZ;
const STAGE_FRONT_Z = SCENE.stageFrontZ;
const RUNWAY_END_Z = SCENE.runwayEndZ;
const PLATFORM_END_Z = SCENE.platformEndZ;
const TIERS = SCENE.tiers;

// 大屏结构（对应鸟巢站横开舞台）：中间大屏 + 左右两侧小屏，三块屏同平面、无开门动画
const SCREEN_W = 84;
const SCREEN_H = 8.4;
const SCREEN_BOTTOM_Y = 3.8;
const SCREEN_CY = SCREEN_BOTTOM_Y + SCREEN_H / 2;
const SCREEN_Z = -50.8;
/** 中间大屏宽度 */
const CENTER_W = 16.8;
/** 单块侧屏宽度（与中间大屏合计 84 米） */
const OUTER_W = (SCREEN_W - CENTER_W) / 2;
/** 侧屏中心 X 坐标 */
const OUTER_X = CENTER_W / 2 + OUTER_W / 2;

const DOWN = new THREE.Vector3(0, -1, 0);

const toPaletteColors = (palette: ScenePalette): PaletteColors => ({
  primary: new THREE.Color(palette.primary),
  secondary: new THREE.Color(palette.secondary),
  accent: new THREE.Color(palette.accent),
  stick: new THREE.Color(palette.stick),
  beam: new THREE.Color(palette.beam),
});

const clamp = THREE.MathUtils.clamp;

/** 椭圆环带（看台坡面 / 立面） */
const createEllipticalBand = (
  innerRx: number,
  innerRz: number,
  innerY: number,
  outerRx: number,
  outerRz: number,
  outerY: number,
  segments = 144
) => {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segments; i++) {
    const angle = (i / segments) * Math.PI * 2;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    positions.push(innerRx * cos, innerY, CENTER_Z + innerRz * sin);
    positions.push(outerRx * cos, outerY, CENTER_Z + outerRz * sin);
    const u = (i / segments) * 8;
    uvs.push(u, 0, u, 1);
    if (i < segments) {
      const k = i * 2;
      indices.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
};

const createEllipseTube = (rx: number, rz: number, y: number, radius: number) => {
  const points: THREE.Vector3[] = [];
  const segments = 96;
  for (let i = 0; i < segments; i++) {
    const angle = (i / segments) * Math.PI * 2;
    points.push(
      new THREE.Vector3(Math.cos(angle) * rx, y, CENTER_Z + Math.sin(angle) * rz)
    );
  }
  const curve = new THREE.CatmullRomCurve3(points, true);
  return new THREE.TubeGeometry(curve, 200, radius, 6, true);
};

const createEllipseShape = (rx: number, rz: number) => {
  const shape = new THREE.Shape();
  shape.absellipse(0, 0, rx, rz, 0, Math.PI * 2, false, 0);
  return shape;
};

/** 三面桁架框（由细杆拼成，用于舞台顶部与灯牌支架） */
const createTrussBox = (
  width: number,
  height: number,
  depth: number,
  thickness: number,
  mat: THREE.Material
) => {
  const group = new THREE.Group();
  const vertical = new THREE.BoxGeometry(thickness, height, thickness);
  const horizontal = new THREE.BoxGeometry(width, thickness, thickness);
  const deep = new THREE.BoxGeometry(thickness, thickness, depth);
  const hw = width / 2;
  const hh = height / 2;
  const hd = depth / 2;

  [-1, 1].forEach((sx) => {
    [-1, 1].forEach((sz) => {
      const bar = new THREE.Mesh(vertical, mat);
      bar.position.set(sx * hw, 0, sz * hd);
      group.add(bar);
    });
  });
  [-1, 1].forEach((sy) => {
    [-1, 1].forEach((sz) => {
      const bar = new THREE.Mesh(horizontal, mat);
      bar.position.set(0, sy * hh, sz * hd);
      group.add(bar);
    });
    [-1, 1].forEach((sx) => {
      const bar = new THREE.Mesh(deep, mat);
      bar.position.set(sx * hw, sy * hh, 0);
      group.add(bar);
    });
  });
  // 斜撑
  const diag = new THREE.BoxGeometry(
    thickness * 0.8,
    Math.hypot(width, height),
    thickness * 0.8
  );
  [-1, 1].forEach((side) => {
    const bar = new THREE.Mesh(diag, mat);
    bar.position.set(0, 0, side * hd);
    bar.rotation.z = (side * Math.atan2(height, width)) % Math.PI;
    group.add(bar);
  });
  return group;
};

const shufflePositions = (source: number[]) => {
  const count = source.length / 3;
  const order = Array.from({ length: count }, (_, i) => i);
  for (let i = count - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  const result = new Array<number>(source.length);
  for (let i = 0; i < count; i++) {
    const src = order[i] * 3;
    result[i * 3] = source[src];
    result[i * 3 + 1] = source[src + 1];
    result[i * 3 + 2] = source[src + 2];
  }
  return result;
};

/** 体育场 + 横开大屏（中间大屏 + 左右外屏）+ 观众席 + 灯光，由引擎驱动动画，并同步现场原声与大屏视频 */
export class ConcertSceneEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private config: LiveSceneConfig;
  private tracks: LiveSceneTrack[];
  private trackIndex = 0;
  private track!: LiveSceneTrack;
  private catalog: SeatCatalog;
  private duration: number;
  private videoOffset: number;
  private reveal: { start: number; end: number };
  private ending: { start: number; end: number };
  private paletteColors: PaletteColors[];
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private painter: StagePainter;
  private clock = new THREE.Clock();
  private rafId = 0;
  private disposed = false;
  private active = true;
  private playing = false;
  private elapsed = 0;
  private frame = 0;
  private paletteJump = true;
  private brightness = 1;
  private resizeObserver?: ResizeObserver;

  // 音视频
  private audio: HTMLAudioElement | null = null;
  private audioActive = false;
  private video: HTMLVideoElement | null = null;
  private videoFailed = false;

  private textures: THREE.Texture[] = [];

  // 舞台与屏幕
  private outerTexture!: THREE.CanvasTexture;
  private outerMat!: THREE.MeshBasicMaterial;
  private centerTexture!: THREE.CanvasTexture;
  private centerMat!: THREE.MeshBasicMaterial;
  private edgeMat!: THREE.MeshBasicMaterial;
  private bulbMat!: THREE.MeshBasicMaterial;
  private bulbGroup!: THREE.Group;
  private glowMat!: THREE.SpriteMaterial;
  private rimLightMat!: THREE.MeshBasicMaterial;

  // 灯光束
  private beamPrimaryMat!: THREE.MeshBasicMaterial;
  private beamAccentMat!: THREE.MeshBasicMaterial;
  private beamRoofMat!: THREE.MeshBasicMaterial;
  private beams: Beam[] = [];

  // 观众
  private seats: { x: number; z: number; phase: number }[] = [];
  private stickMesh!: THREE.InstancedMesh;
  private seatMesh!: THREE.InstancedMesh;
  private headMesh!: THREE.InstancedMesh;
  private stickTints: number[] = [];
  private stickIsWhite: boolean[] = [];
  private audienceDensity = 1;
  private tierMat!: THREE.MeshBasicMaterial;

  // 看台光点
  private crowdGroups: CrowdGroup[] = [];
  private crowdWarmMat!: THREE.ShaderMaterial;
  private crowdCoolMat!: THREE.ShaderMaterial;
  private crowdWhiteMat!: THREE.ShaderMaterial;

  // 相机
  private camPos = new THREE.Vector3();
  private camTarget = new THREE.Vector3();
  private goalPos = new THREE.Vector3();
  private goalTarget = new THREE.Vector3();
  private curFov = 54;
  private goalFov = 54;
  private lookYaw = 0;
  private lookPitch = 0;
  private fovScale = 1;

  // 临时对象
  private tmpVec = new THREE.Vector3();
  private tmpSpherical = new THREE.Spherical();
  private tmpColor = new THREE.Color();
  private tmpColorB = new THREE.Color();
  private tmpObject = new THREE.Object3D();

  private tickInfo: SceneTick = {
    time: 0,
    progress: 0,
    chapterIndex: 0,
    lyric: '',
    playing: false,
    audioActive: false,
  };

  constructor(
    canvas: HTMLCanvasElement,
    callbacks: EngineCallbacks,
    options: EngineOptions
  ) {
    this.callbacks = callbacks;
    this.container = canvas.parentElement ?? canvas;
    this.config = options.scene;
    this.tracks = options.scene.tracks;
    this.catalog = createSeatCatalog(options.scene.seatMap);
    this.trackIndex = clamp(
      Math.round(options.trackIndex ?? 0),
      0,
      this.tracks.length - 1
    );
    this.track = this.tracks[this.trackIndex];
    this.duration = this.track.media.duration;
    this.videoOffset = this.track.media.videoOffset ?? 0;
    this.reveal = getRevealWindow(this.track.media);
    this.ending = getEndingWindow(this.track.media);
    this.paletteColors = this.track.chapters.map((chapter) =>
      toPaletteColors(chapter.palette)
    );
    this.painter = new StagePainter({
      screens: this.track.screens,
      badge: options.scene.meta.brand,
      title: options.labels?.songTitle ?? this.track.screenTitle ?? '',
      subtitle: options.labels?.songCredit ?? this.track.screenSubtitle ?? '',
      theme: this.track.visual,
      standbyQuote: this.track.screens?.standbyQuote,
    });

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: window.devicePixelRatio < 2,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setClearColor('#04030a', 1);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#04030a');
    this.scene.fog = new THREE.Fog('#04030a', 170, 430);

    this.camera = new THREE.PerspectiveCamera(54, 16 / 9, 0.4, 700);

    this.setupMedia();

    this.buildSky();
    this.buildStadium();
    this.buildStage();
    this.buildRoof();
    this.buildAudience();
    this.buildCrowdPoints();
    this.buildBeams();

    this.resize();
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.resize());
      this.resizeObserver.observe(this.container);
    }

    this.setSeatInternal(this.catalog.seatViews[0]);
    this.camPos.copy(this.goalPos);
    this.camTarget.copy(this.goalTarget);
    this.curFov = this.goalFov;

    this.loop();
  }

  // ---------------------------------------------------------------- 音视频

  private setupMedia() {
    this.releaseMedia();
    const { audioSrc, videoSrc } = this.track.media;
    this.audioActive = false;
    this.videoFailed = false;
    if (audioSrc) {
      const audio = new Audio();
      audio.src = audioSrc;
      audio.preload = 'auto';
      audio.addEventListener('error', () => {
        this.audioActive = false;
      });
      this.audio = audio;
    }

    if (videoSrc) {
      const video = document.createElement('video');
      video.src = videoSrc;
      video.muted = true;
      video.playsInline = true;
      video.preload = 'auto';
      video.loop = false;
      video.setAttribute('playsinline', 'true');
      video.addEventListener('error', () => {
        this.videoFailed = true;
      });
      video.load();
      this.video = video;
    }
  }

  private releaseMedia() {
    if (this.audio) {
      this.audio.pause();
      this.audio.src = '';
      this.audio = null;
    }
    if (this.video) {
      this.video.pause();
      this.video.removeAttribute('src');
      this.video.load();
      this.video = null;
    }
    this.audioActive = false;
  }

  private tryPlayAudio() {
    const audio = this.audio;
    if (!audio) return;
    if (audio.ended || audio.currentTime >= this.duration - 0.15) {
      audio.currentTime = 0;
    }
    // 若音频与当前时间轴有偏差（例如直接跳到某段），先对齐再播放
    if (audio.readyState >= 1 && Math.abs(audio.currentTime - this.elapsed) > 0.5) {
      try {
        audio.currentTime = this.elapsed;
      } catch {
        // 忽略定位失败
      }
    }
    try {
      const promise = audio.play();
      if (promise) {
        promise
          .then(() => {
            this.audioActive = true;
          })
          .catch(() => {
            this.audioActive = false;
          });
      } else {
        this.audioActive = true;
      }
    } catch {
      this.audioActive = false;
    }
  }

  /** 保持大屏视频与原声对齐：视频时间 = 原声时间 - videoOffset */
  private syncVideo(force = false) {
    const video = this.video;
    if (!video || this.videoFailed) return;
    const vTime = this.elapsed - this.videoOffset;
    const duration = Number.isFinite(video.duration) ? video.duration : Infinity;
    if (vTime < 0 || vTime >= duration) {
      if (!video.paused) video.pause();
      return;
    }
    const target = Number.isFinite(duration)
      ? Math.min(vTime, Math.max(0, duration - 0.08))
      : vTime;
    if (force || Math.abs(video.currentTime - target) > 0.35) {
      try {
        video.currentTime = target;
      } catch {
        // 忽略尚未可定位的情况
      }
    }
    if (this.playing) {
      if (video.paused) {
        const promise = video.play();
        if (promise) promise.catch(() => {});
      }
    } else if (!video.paused) {
      video.pause();
    }
  }

  // ---------------------------------------------------------------- 场景搭建

  private buildSky() {
    const starGeo = new THREE.BufferGeometry();
    const positions: number[] = [];
    for (let i = 0; i < 420; i++) {
      const angle = Math.random() * Math.PI * 2;
      const radius = 260 + Math.random() * 140;
      const height = 70 + Math.random() * 190;
      positions.push(
        Math.cos(angle) * radius,
        height,
        CENTER_Z + Math.sin(angle) * radius
      );
    }
    starGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    const starMat = new THREE.PointsMaterial({
      color: '#9d8bd0',
      size: 1.5,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      fog: false,
    });
    this.scene.add(new THREE.Points(starGeo, starMat));
  }

  private buildStadium() {
    // 内场地面
    const fieldGeo = new THREE.ShapeGeometry(createEllipseShape(FIELD_RX, FIELD_RZ), 96);
    fieldGeo.rotateX(-Math.PI / 2);
    const field = new THREE.Mesh(
      fieldGeo,
      new THREE.MeshBasicMaterial({ color: '#0a0714' })
    );
    field.position.z = CENTER_Z;
    field.position.y = 0.01;
    this.scene.add(field);

    // 红色跑道
    const trackShape = createEllipseShape(59, 67);
    trackShape.holes.push(
      new THREE.Path().absellipse(0, 0, 51.5, 59.5, 0, Math.PI * 2, true, 0)
    );
    const trackGeo = new THREE.ShapeGeometry(trackShape, 128);
    trackGeo.rotateX(-Math.PI / 2);
    const track = new THREE.Mesh(
      trackGeo,
      new THREE.MeshBasicMaterial({ color: '#6b1d2e', side: THREE.DoubleSide })
    );
    track.position.z = CENTER_Z;
    track.position.y = 0.02;
    this.scene.add(track);

    // 跑道分道线
    for (let i = 0; i < 4; i++) {
      const rx = 53.2 + i * 1.7;
      const rz = rx * (67 / 59);
      const points: THREE.Vector3[] = [];
      for (let s = 0; s <= 128; s++) {
        const angle = (s / 128) * Math.PI * 2;
        points.push(
          new THREE.Vector3(Math.cos(angle) * rx, 0.06, CENTER_Z + Math.sin(angle) * rz)
        );
      }
      const lineGeo = new THREE.BufferGeometry().setFromPoints(points);
      const lineMat = new THREE.LineBasicMaterial({
        color: '#a63c4f',
        transparent: true,
        opacity: 0.45,
      });
      this.scene.add(new THREE.Line(lineGeo, lineMat));
    }

    // 内场围栏
    const barrierGeo = createEllipticalBand(50.2, 58.2, 0, 50.2, 58.2, 1.1, 128);
    this.scene.add(
      new THREE.Mesh(
        barrierGeo,
        new THREE.MeshBasicMaterial({ color: '#171025', side: THREE.DoubleSide })
      )
    );

    // 看台人群贴图
    const crowdTexture = new THREE.CanvasTexture(createCrowdTexture());
    crowdTexture.wrapS = THREE.RepeatWrapping;
    crowdTexture.wrapT = THREE.ClampToEdgeWrapping;
    crowdTexture.colorSpace = THREE.SRGBColorSpace;
    this.textures.push(crowdTexture);

    this.tierMat = new THREE.MeshBasicMaterial({
      map: crowdTexture,
      side: THREE.DoubleSide,
      color: '#d8cdea',
    });
    const riserMat = new THREE.MeshBasicMaterial({
      color: '#0c0816',
      side: THREE.DoubleSide,
    });

    TIERS.forEach((tier, index) => {
      const surfaceGeo = createEllipticalBand(
        tier.innerRx,
        tier.innerRz,
        tier.innerY,
        tier.outerRx,
        tier.outerRz,
        tier.outerY
      );
      this.scene.add(new THREE.Mesh(surfaceGeo, this.tierMat));

      const next = TIERS[index + 1];
      const wallTop = next ? next.innerY : tier.outerY + 8;
      const wallGeo = createEllipticalBand(
        tier.outerRx,
        tier.outerRz,
        tier.outerY,
        tier.outerRx,
        tier.outerRz,
        wallTop
      );
      this.scene.add(new THREE.Mesh(wallGeo, riserMat));

      // 看台前沿挡板
      const frontGeo = createEllipticalBand(
        tier.innerRx - 0.5,
        tier.innerRz - 0.5,
        tier.innerY - 1.6,
        tier.innerRx - 0.5,
        tier.innerRz - 0.5,
        tier.innerY,
        128
      );
      this.scene.add(
        new THREE.Mesh(
          frontGeo,
          new THREE.MeshBasicMaterial({ color: '#1c1430', side: THREE.DoubleSide })
        )
      );
    });

    // 跑道到一层看台之间的围墙
    const baseWallGeo = createEllipticalBand(61, 69, 0.2, 61, 69, 3.2);
    this.scene.add(new THREE.Mesh(baseWallGeo, riserMat));

    // 场馆外墙
    const outerWallGeo = createEllipticalBand(103, 108, 0, 103, 108, 46);
    this.scene.add(
      new THREE.Mesh(
        outerWallGeo,
        new THREE.MeshBasicMaterial({ color: '#0e0a1c', side: THREE.DoubleSide })
      )
    );
  }

  private buildStage() {
    const darkMat = new THREE.MeshBasicMaterial({ color: '#120e1f' });
    const frameMat = new THREE.MeshBasicMaterial({ color: '#0c0916' });
    const metalMat = new THREE.MeshBasicMaterial({ color: '#251c3d' });

    // 主舞台平台
    const stageDepth = STAGE_FRONT_Z - STAGE_Z + 8; // 16
    const stage = new THREE.Mesh(new THREE.BoxGeometry(72, 2.6, stageDepth), darkMat);
    stage.position.set(0, 1.3, STAGE_Z + stageDepth / 2 - 4);
    this.scene.add(stage);

    // 舞台台面（带反光感）
    const stageTop = new THREE.Mesh(
      new THREE.PlaneGeometry(70, stageDepth - 1.6),
      new THREE.MeshBasicMaterial({ color: '#191330' })
    );
    stageTop.rotation.x = -Math.PI / 2;
    stageTop.position.set(0, 2.62, STAGE_Z + stageDepth / 2 - 4);
    this.scene.add(stageTop);

    // 舞台前缘光带
    this.edgeMat = new THREE.MeshBasicMaterial({ color: '#a855f7' });
    const stageEdge = new THREE.Mesh(new THREE.BoxGeometry(72, 0.16, 0.24), this.edgeMat);
    stageEdge.position.set(0, 2.66, STAGE_FRONT_Z + 0.02);
    this.scene.add(stageEdge);

    // 延伸台（T 台）
    const runwayLength = RUNWAY_END_Z - STAGE_FRONT_Z;
    const runwayMat = new THREE.MeshBasicMaterial({ color: '#8a83a6' });
    const runway = new THREE.Mesh(
      new THREE.BoxGeometry(7, 0.42, runwayLength),
      runwayMat
    );
    runway.position.set(0, 0.22, STAGE_FRONT_Z + runwayLength / 2);
    this.scene.add(runway);

    const runwayTop = new THREE.Mesh(
      new THREE.PlaneGeometry(6.2, runwayLength - 0.6),
      new THREE.MeshBasicMaterial({ color: '#a29bbb' })
    );
    runwayTop.rotation.x = -Math.PI / 2;
    runwayTop.position.set(0, 0.44, STAGE_FRONT_Z + runwayLength / 2);
    this.scene.add(runwayTop);

    // 延伸台末端平台
    const platformLength = PLATFORM_END_Z - RUNWAY_END_Z;
    const platform = new THREE.Mesh(
      new THREE.BoxGeometry(20, 0.42, platformLength),
      runwayMat
    );
    platform.position.set(0, 0.22, RUNWAY_END_Z + platformLength / 2);
    this.scene.add(platform);

    const platformTop = new THREE.Mesh(
      new THREE.PlaneGeometry(19.2, platformLength - 0.6),
      new THREE.MeshBasicMaterial({ color: '#a29bbb' })
    );
    platformTop.rotation.x = -Math.PI / 2;
    platformTop.position.set(0, 0.44, RUNWAY_END_Z + platformLength / 2);
    this.scene.add(platformTop);

    // 延伸台边缘光带
    const edgeHeight = 0.18;
    const runwayEdgeGeo = new THREE.BoxGeometry(0.16, edgeHeight, runwayLength);
    [-3.55, 3.55].forEach((x) => {
      const edge = new THREE.Mesh(runwayEdgeGeo, this.edgeMat);
      edge.position.set(x, 0.48, STAGE_FRONT_Z + runwayLength / 2);
      this.scene.add(edge);
    });
    const platformEdgeZ = new THREE.BoxGeometry(20, edgeHeight, 0.16);
    [RUNWAY_END_Z + 0.04, PLATFORM_END_Z - 0.04].forEach((z) => {
      const edge = new THREE.Mesh(platformEdgeZ, this.edgeMat);
      edge.position.set(0, 0.48, z);
      this.scene.add(edge);
    });
    const platformEdgeX = new THREE.BoxGeometry(0.16, edgeHeight, platformLength);
    [-9.96, 9.96].forEach((x) => {
      const edge = new THREE.Mesh(platformEdgeX, this.edgeMat);
      edge.position.set(x, 0.48, RUNWAY_END_Z + platformLength / 2);
      this.scene.add(edge);
    });

    // 舞台泛光贴图（供大屏泛光与门洞光晕共用）
    const glowTexture = new THREE.CanvasTexture(createGlowTexture());
    this.textures.push(glowTexture);

    // 屏幕背墙
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(86, 14, 1.2), frameMat);
    backWall.position.set(0, 8.4, SCREEN_Z - 0.8);
    this.scene.add(backWall);

    // 左右两侧小屏（4:1，共用一张画布）
    this.outerTexture = new THREE.CanvasTexture(this.painter.outerCanvas);
    this.outerTexture.colorSpace = THREE.SRGBColorSpace;
    this.textures.push(this.outerTexture);
    this.outerMat = new THREE.MeshBasicMaterial({ map: this.outerTexture });
    const outerGeo = new THREE.PlaneGeometry(OUTER_W, SCREEN_H);
    [-1, 1].forEach((side) => {
      const panel = new THREE.Mesh(outerGeo, this.outerMat);
      panel.position.set(side * OUTER_X, SCREEN_CY, SCREEN_Z);
      this.scene.add(panel);

      // 侧屏边框与背板
      const frame = new THREE.Mesh(
        new THREE.BoxGeometry(OUTER_W + 0.6, SCREEN_H + 0.6, 0.7),
        frameMat
      );
      frame.position.set(side * OUTER_X, SCREEN_CY, SCREEN_Z - 0.42);
      this.scene.add(frame);
    });

    // 中间大屏（2:1）
    this.centerTexture = new THREE.CanvasTexture(this.painter.centerCanvas);
    this.centerTexture.colorSpace = THREE.SRGBColorSpace;
    this.textures.push(this.centerTexture);
    this.centerMat = new THREE.MeshBasicMaterial({ map: this.centerTexture });
    const centerScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(CENTER_W, SCREEN_H),
      this.centerMat
    );
    centerScreen.position.set(0, SCREEN_CY, SCREEN_Z);
    this.scene.add(centerScreen);
    const centerFrame = new THREE.Mesh(
      new THREE.BoxGeometry(CENTER_W + 0.6, SCREEN_H + 0.6, 0.7),
      frameMat
    );
    centerFrame.position.set(0, SCREEN_CY, SCREEN_Z - 0.42);
    this.scene.add(centerFrame);

    // 大屏底部横向灯带
    const screenBar = new THREE.Mesh(
      new THREE.BoxGeometry(SCREEN_W, 0.16, 0.24),
      this.edgeMat
    );
    screenBar.position.set(0, SCREEN_BOTTOM_Y - 0.16, SCREEN_Z + 0.12);
    this.scene.add(screenBar);

    // 舞台两侧立柱
    [-43.6, 43.6].forEach((x) => {
      const tower = new THREE.Mesh(new THREE.BoxGeometry(1.6, 19, 1.6), metalMat);
      tower.position.set(x, 9.5, STAGE_Z - 0.6);
      this.scene.add(tower);
    });

    // 顶部桁架
    const truss = new THREE.Mesh(new THREE.BoxGeometry(88, 1.5, 1.8), metalMat);
    truss.position.set(0, 14.9, SCREEN_Z - 0.4);
    this.scene.add(truss);
    const trussLower = new THREE.Mesh(new THREE.BoxGeometry(84, 0.45, 0.45), metalMat);
    trussLower.position.set(0, 13.7, SCREEN_Z + 0.4);
    this.scene.add(trussLower);

    // 顶部 JJ20 灯牌箱与桁架支架
    const signFrame = createTrussBox(22, 5.6, 1.8, 0.32, metalMat);
    signFrame.position.set(0, 17.6, SCREEN_Z - 0.5);
    this.scene.add(signFrame);

    const signTexture = new THREE.CanvasTexture(createSignTexture());
    signTexture.colorSpace = THREE.SRGBColorSpace;
    this.textures.push(signTexture);
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(9.4, 3.9),
      new THREE.MeshBasicMaterial({
        map: signTexture,
        transparent: true,
        depthWrite: false,
      })
    );
    sign.position.set(0, 17.5, SCREEN_Z + 0.5);
    this.scene.add(sign);

    // 桁架灯珠（横贯舞台顶部）
    this.bulbMat = new THREE.MeshBasicMaterial({ color: '#ffe0a3' });
    const bulbGeo = new THREE.SphereGeometry(0.26, 8, 8);
    this.bulbGroup = new THREE.Group();
    for (let i = 0; i < 43; i++) {
      const bulb = new THREE.Mesh(bulbGeo, this.bulbMat);
      bulb.position.set(-41 + i * (82 / 42), 13.75, SCREEN_Z + 0.9);
      this.bulbGroup.add(bulb);
    }
    // 舞台前沿灯泡
    for (let i = 0; i < 41; i++) {
      const bulb = new THREE.Mesh(bulbGeo, this.edgeMat);
      bulb.position.set(-34.5 + i * (69 / 40), 3.05, STAGE_FRONT_Z + 0.3);
      bulb.scale.setScalar(0.85);
      this.bulbGroup.add(bulb);
    }
    this.scene.add(this.bulbGroup);

    // 舞台泛光
    this.glowMat = new THREE.SpriteMaterial({
      map: glowTexture,
      color: '#a855f7',
      transparent: true,
      opacity: 0.3,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const glow = new THREE.Sprite(this.glowMat);
    glow.scale.set(86, 28, 1);
    glow.position.set(0, 8.6, SCREEN_Z - 0.3);
    this.scene.add(glow);
  }

  private buildRoof() {
    // 鸟巢交织钢架：内环到外环的正反斜拉梁交叉成菱形网格
    const tubeGeos: THREE.BufferGeometry[] = [];
    const count = 72;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      [-1, 1].forEach((dir) => {
        const twist = dir * 0.13;
        const inner = new THREE.Vector3(
          Math.cos(a) * 68,
          42.6,
          CENTER_Z + Math.sin(a) * 73
        );
        const outer = new THREE.Vector3(
          Math.cos(a + twist) * 106,
          46.8,
          CENTER_Z + Math.sin(a + twist) * 111
        );
        tubeGeos.push(
          new THREE.TubeGeometry(new THREE.LineCurve3(inner, outer), 1, 0.3, 4, false)
        );
      });
    }
    const merged = mergeGeometries(tubeGeos, false);
    tubeGeos.forEach((geo) => geo.dispose());
    if (merged) {
      const roofMat = new THREE.MeshBasicMaterial({ color: '#2a2046' });
      this.scene.add(new THREE.Mesh(merged, roofMat));
    }

    // 屋顶环形主梁
    const outerRing = new THREE.Mesh(
      createEllipseTube(106, 111, 46.6, 0.8),
      new THREE.MeshBasicMaterial({ color: '#3a2b63' })
    );
    this.scene.add(outerRing);

    const innerRing = new THREE.Mesh(
      createEllipseTube(68, 73, 42.6, 0.65),
      new THREE.MeshBasicMaterial({ color: '#7a5cc4' })
    );
    this.scene.add(innerRing);

    // 内环发光灯带
    this.rimLightMat = new THREE.MeshBasicMaterial({
      color: '#e2d6ff',
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const rimLight = new THREE.Mesh(
      createEllipseTube(67.4, 72.4, 42.1, 0.24),
      this.rimLightMat
    );
    this.scene.add(rimLight);

    // 屋顶环形灯点
    const dotGeo = new THREE.BufferGeometry();
    const dots: number[] = [];
    for (let i = 0; i < 72; i++) {
      const angle = (i / 72) * Math.PI * 2;
      dots.push(Math.cos(angle) * 67.8, 42.0, CENTER_Z + Math.sin(angle) * 72.8);
    }
    dotGeo.setAttribute('position', new THREE.Float32BufferAttribute(dots, 3));
    const dotMat = new THREE.PointsMaterial({
      color: '#ffffff',
      size: 1.1,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0.8,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.scene.add(new THREE.Points(dotGeo, dotMat));
  }

  private buildAudience() {
    const seats: { x: number; z: number; phase: number }[] = [];
    const clearance = this.catalog.seatViews
      .filter((seat) => seat.position[1] < 5.2 && seat.id !== 'stage')
      .map((seat) => ({ x: seat.position[0], z: seat.position[2], r: 2.8 }));

    const stepX = 1.05;
    const stepZ = 1.25;
    for (const block of this.config.seatMap.floorBlocks) {
      for (let z = block.z0 + 0.9; z <= block.z1 - 0.6; z += stepZ) {
        for (let x = block.x0 + 0.8; x <= block.x1 - 0.8; x += stepX) {
          const jx = x + (Math.random() - 0.5) * 0.24;
          const jz = z + (Math.random() - 0.5) * 0.24;
          const inside =
            (jx * jx) / (FIELD_RX * FIELD_RX) +
              ((jz - CENTER_Z) * (jz - CENTER_Z)) / (FIELD_RZ * FIELD_RZ) <
            0.97;
          if (!inside) continue;
          if (
            clearance.some(
              (c) => (jx - c.x) * (jx - c.x) + (jz - c.z) * (jz - c.z) < c.r * c.r
            )
          ) {
            continue;
          }
          seats.push({ x: jx, z: jz, phase: Math.random() * Math.PI * 2 });
        }
      }
    }

    // 打乱顺序，使观众密度变化时保留的人群均匀分布
    for (let i = seats.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [seats[i], seats[j]] = [seats[j], seats[i]];
    }

    this.seats = seats;
    const count = seats.length;

    // 座椅
    const seatGeo = new THREE.BoxGeometry(0.86, 0.56, 0.26);
    seatGeo.translate(0, 0.3, 0);
    const seatMat = new THREE.MeshBasicMaterial({ color: '#221636' });
    this.seatMesh = new THREE.InstancedMesh(seatGeo, seatMat, count);
    this.seatMesh.frustumCulled = false;

    // 人头剪影
    const headGeo = new THREE.SphereGeometry(0.23, 8, 6);
    const headMat = new THREE.MeshBasicMaterial({ color: '#130d20' });
    this.headMesh = new THREE.InstancedMesh(headGeo, headMat, count);
    this.headMesh.frustumCulled = false;

    // 应援棒发光面板
    const stickTexture = new THREE.CanvasTexture(createStickTexture());
    stickTexture.colorSpace = THREE.SRGBColorSpace;
    this.textures.push(stickTexture);
    const stickGeo = new THREE.PlaneGeometry(0.62, 0.465);
    stickGeo.translate(0, 0.3, 0);
    const stickMat = new THREE.MeshBasicMaterial({
      map: stickTexture,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    this.stickMesh = new THREE.InstancedMesh(stickGeo, stickMat, count);
    this.stickMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.stickMesh.frustumCulled = false;

    const dummy = this.tmpObject;
    seats.forEach((seat, i) => {
      dummy.position.set(seat.x, 0.16, seat.z - 0.46);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      this.seatMesh.setMatrixAt(i, dummy.matrix);

      dummy.position.set(seat.x, 1.14, seat.z - 0.1);
      dummy.updateMatrix();
      this.headMesh.setMatrixAt(i, dummy.matrix);

      this.stickTints.push(0.72 + Math.random() * 0.38);
      this.stickIsWhite.push(Math.random() < 0.08);
      this.stickMesh.setColorAt(i, this.tmpColor.set('#ffffff'));
    });
    this.stickMesh.instanceColor!.needsUpdate = true;

    this.scene.add(this.seatMesh, this.headMesh, this.stickMesh);
    this.updateStickMatrices(0);
  }

  private buildCrowdPoints() {
    const warm: number[] = [];
    const cool: number[] = [];
    const white: number[] = [];

    const pushPoint = (x: number, y: number, z: number) => {
      const roll = Math.random();
      const target = roll < 0.42 ? warm : roll < 0.68 ? cool : white;
      target.push(x, y, z);
    };

    for (let i = 0; i < 5200; i++) {
      const tier = TIERS[Math.floor(Math.random() * TIERS.length)];
      const angle = Math.random() * Math.PI * 2;
      const t = Math.random();
      const rx = tier.innerRx + (tier.outerRx - tier.innerRx) * t;
      const rz = tier.innerRz + (tier.outerRz - tier.innerRz) * t;
      const y = tier.innerY + (tier.outerY - tier.innerY) * t + 0.9;
      pushPoint(Math.cos(angle) * rx, y, CENTER_Z + Math.sin(angle) * rz);
    }

    // 看台前排举起的应援棒（更亮更密）
    for (let i = 0; i < 1600; i++) {
      const tier = TIERS[Math.floor(Math.random() * TIERS.length)];
      const angle = Math.random() * Math.PI * 2;
      const t = 0.04 + Math.random() * 0.16;
      const rx = tier.innerRx + (tier.outerRx - tier.innerRx) * t;
      const rz = tier.innerRz + (tier.outerRz - tier.innerRz) * t;
      const y = tier.innerY + (tier.outerY - tier.innerY) * t + 1.6;
      pushPoint(Math.cos(angle) * rx, y, CENTER_Z + Math.sin(angle) * rz);
    }

    const halfH = this.renderer.domElement.height * 0.5 || 360;
    const maxPx = 13 * this.renderer.getPixelRatio();

    const makePoints = (positions: number[], color: string, size: number) => {
      const shuffled = shufflePositions(positions);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(shuffled, 3));
      // 圆形柔光点：限制最大像素尺寸，靠近相机的光点自动淡出，避免变成大色块
      const mat = new THREE.ShaderMaterial({
        uniforms: {
          uColor: { value: new THREE.Color(color) },
          uOpacity: { value: 0.8 },
          uSize: { value: size },
          uHalfH: { value: halfH },
          uMaxPx: { value: maxPx },
          uMinDist: { value: 14 },
        },
        vertexShader: `
          uniform float uSize;
          uniform float uHalfH;
          uniform float uMaxPx;
          uniform float uMinDist;
          varying float vFade;
          void main() {
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            float dist = max(-mv.z, 0.001);
            float px = uSize * projectionMatrix[1][1] * uHalfH / dist;
            gl_PointSize = clamp(px, 1.0, uMaxPx);
            vFade = smoothstep(uMinDist, uMinDist * 2.2, dist);
            gl_Position = projectionMatrix * mv;
          }
        `,
        fragmentShader: `
          uniform vec3 uColor;
          uniform float uOpacity;
          varying float vFade;
          void main() {
            float d = length(gl_PointCoord - vec2(0.5));
            if (d > 0.5) discard;
            float glow = smoothstep(0.5, 0.0, d);
            float a = glow * glow * uOpacity * vFade;
            gl_FragColor = vec4(uColor * a, a);
            #include <colorspace_fragment>
          }
        `,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const points = new THREE.Points(geo, mat);
      points.frustumCulled = false;
      this.scene.add(points);
      this.crowdGroups.push({
        geometry: geo,
        material: mat,
        total: positions.length / 3,
      });
      return mat;
    };

    this.crowdWarmMat = makePoints(warm, '#ffb86b', 0.62);
    this.crowdCoolMat = makePoints(cool, '#8fd8ff', 0.62);
    this.crowdWhiteMat = makePoints(white, '#ffffff', 0.55);
  }

  private buildBeams() {
    this.beamPrimaryMat = new THREE.MeshBasicMaterial({
      color: '#a855f7',
      transparent: true,
      opacity: 0.1,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.beamAccentMat = new THREE.MeshBasicMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0.08,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.beamRoofMat = new THREE.MeshBasicMaterial({
      color: '#cfd6ff',
      transparent: true,
      opacity: 0.032,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    const stageLen = 62;
    const stageGeo = new THREE.CylinderGeometry(0.14, 2.6, stageLen, 14, 1, true);
    stageGeo.translate(0, -stageLen / 2, 0);

    for (let i = 0; i < 16; i++) {
      const x = -33 + i * (66 / 15);
      const source = new THREE.Vector3(x, 13.4, SCREEN_Z + 1.2);
      const mesh = new THREE.Mesh(stageGeo, this.beamPrimaryMat);
      mesh.position.copy(source);
      this.scene.add(mesh);
      this.beams.push({
        mesh,
        source,
        sweepAmp: 16 + (i % 4) * 3,
        sweepSpeed: 0.55 + (i % 3) * 0.16,
        phase: i * 0.9,
        baseX: x,
      });
    }

    for (let i = 0; i < 12; i++) {
      const x = -30 + i * (60 / 11);
      const source = new THREE.Vector3(x, 13.8, SCREEN_Z + 1.6);
      const mesh = new THREE.Mesh(stageGeo, this.beamAccentMat);
      mesh.position.copy(source);
      this.scene.add(mesh);
      this.beams.push({
        mesh,
        source,
        sweepAmp: 22 + (i % 3) * 4,
        sweepSpeed: 0.4 + (i % 4) * 0.13,
        phase: i * 1.3 + 0.5,
        baseX: x,
      });
    }

    const roofLen = 70;
    const roofGeo = new THREE.CylinderGeometry(0.3, 4.8, roofLen, 16, 1, true);
    roofGeo.translate(0, -roofLen / 2, 0);
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2 + 0.2;
      const source = new THREE.Vector3(
        Math.cos(angle) * 66,
        42,
        CENTER_Z + Math.sin(angle) * 71
      );
      const mesh = new THREE.Mesh(roofGeo, this.beamRoofMat);
      mesh.position.copy(source);
      this.scene.add(mesh);
      this.beams.push({
        mesh,
        source,
        sweepAmp: 18,
        sweepSpeed: 0.25 + (i % 3) * 0.08,
        phase: angle,
        baseX: source.x,
        roof: true,
      });
    }
  }

  // ---------------------------------------------------------------- 动态更新

  private updateStickMatrices(t: number) {
    const dummy = this.tmpObject;
    const count = this.stickMesh.count;

    for (let i = 0; i < count; i++) {
      const seat = this.seats[i];
      const wave = Math.sin(t * 1.7 + seat.x * 0.22 + seat.z * 0.08) * 0.08;
      const tiltZ = Math.sin(t * 2.1 + seat.phase) * 0.26;
      const tiltX = -0.22 + Math.cos(t * 1.5 + seat.phase) * 0.12;
      dummy.position.set(seat.x, 1.38 + wave, seat.z + 0.22);
      dummy.rotation.set(tiltX, 0, tiltZ);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      this.stickMesh.setMatrixAt(i, dummy.matrix);
    }
    this.stickMesh.instanceMatrix.needsUpdate = true;
  }

  private updateStickColors(cur: PaletteColors, t: number) {
    const count = this.stickMesh.count;
    for (let i = 0; i < count; i++) {
      const seat = this.seats[i];
      const flicker = 0.82 + 0.18 * Math.sin(t * 3 + seat.phase);
      const tint = this.stickTints[i] * flicker;
      if (this.stickIsWhite[i]) {
        this.tmpColor.copy(cur.accent).lerp(this.tmpColorB.set('#ffffff'), 0.55);
      } else {
        this.tmpColor.copy(cur.stick);
      }
      this.tmpColor.multiplyScalar(tint);
      this.stickMesh.setColorAt(i, this.tmpColor);
    }
    this.stickMesh.instanceColor!.needsUpdate = true;
  }

  private updateBeams(cur: PaletteColors, t: number, beamOpacity: number) {
    const b = this.brightness;
    this.beamPrimaryMat.color.copy(cur.beam);
    this.beamAccentMat.color.copy(cur.accent);
    this.beamPrimaryMat.opacity =
      beamOpacity * 0.55 * (0.82 + 0.18 * Math.sin(t * 1.9)) * b;
    this.beamAccentMat.opacity =
      beamOpacity * 0.34 * (0.8 + 0.2 * Math.sin(t * 1.3 + 1)) * b;
    this.beamRoofMat.opacity = 0.032 * b;

    for (const beam of this.beams) {
      let tx: number;
      let ty: number;
      let tz: number;
      if (beam.roof) {
        tx = Math.sin(t * beam.sweepSpeed + beam.phase) * 26;
        tz = CENTER_Z + Math.cos(t * beam.sweepSpeed * 0.8 + beam.phase) * 22;
        ty = 0;
      } else {
        tx =
          beam.baseX * 0.3 + Math.sin(t * beam.sweepSpeed + beam.phase) * beam.sweepAmp;
        tz = 14 + Math.cos(t * beam.sweepSpeed * 0.7 + beam.phase) * 12;
        ty = 0;
      }
      this.tmpVec
        .set(tx - beam.source.x, ty - beam.source.y, tz - beam.source.z)
        .normalize();
      beam.mesh.quaternion.setFromUnitVectors(DOWN, this.tmpVec);
    }
  }

  private updateCrowdPoints(
    weights: { warm: number; cool: number; white: number },
    t: number
  ) {
    const flicker = (offset: number) => 0.72 + 0.28 * Math.sin(t * 2.6 + offset);
    const b = 0.6 + 0.4 * this.brightness;
    this.crowdWarmMat.uniforms.uOpacity.value = clamp(
      weights.warm * flicker(0) * b,
      0,
      1
    );
    this.crowdCoolMat.uniforms.uOpacity.value = clamp(
      weights.cool * flicker(1.7) * b,
      0,
      1
    );
    this.crowdWhiteMat.uniforms.uOpacity.value = clamp(
      weights.white * flicker(3.1) * b,
      0,
      1
    );
  }

  private updateCamera(dt: number, t: number) {
    const k = 1 - Math.exp(-3 * dt);
    this.camPos.lerp(this.goalPos, k);
    this.camTarget.lerp(this.goalTarget, k);
    this.curFov += (this.goalFov - this.curFov) * k;

    this.tmpVec.copy(this.camPos).sub(this.camTarget);
    this.tmpSpherical.setFromVector3(this.tmpVec);
    this.tmpSpherical.theta += this.lookYaw + Math.sin(t * 0.22) * 0.012;
    this.tmpSpherical.phi = clamp(this.tmpSpherical.phi - this.lookPitch, 0.16, 3.0);
    this.tmpVec.setFromSpherical(this.tmpSpherical);

    this.camera.position.copy(this.camTarget).add(this.tmpVec);
    this.camera.lookAt(
      this.camTarget.x,
      this.camTarget.y + Math.sin(t * 0.4) * 0.12,
      this.camTarget.z
    );
    this.camera.fov = this.curFov * this.fovScale;
    this.camera.updateProjectionMatrix();
  }

  private update(dt: number) {
    // 时间推进：优先跟随现场原声，音频不可用时退回内部时钟
    if (this.playing) {
      if (this.audio && this.audioActive) {
        if (this.audio.ended) {
          this.elapsed = this.duration;
          this.playing = false;
          this.audioActive = false;
          if (this.video && !this.video.paused) this.video.pause();
          this.callbacks.onEnded?.();
        } else {
          this.elapsed = Math.min(this.audio.currentTime, this.duration);
        }
      } else {
        this.elapsed += dt;
        if (this.elapsed >= this.duration) {
          this.elapsed = this.duration;
          this.playing = false;
          this.callbacks.onEnded?.();
        }
      }
    }
    const t = this.elapsed;
    const chapters = this.track.chapters;
    const { index, start } = getChapterAt(chapters, t);
    const chapter = chapters[index];
    const localT = t - start;

    const prevIndex = (index - 1 + chapters.length) % chapters.length;
    const prevColors = this.paletteColors[prevIndex];
    const curColors = this.paletteColors[index];
    const blend = this.paletteJump ? 1 : clamp(localT / 1.5, 0, 1);
    const smoothBlend = blend * blend * (3 - 2 * blend);

    const c = this.tmpColor;
    const lerpColor = (a: THREE.Color, b: THREE.Color) => c.copy(a).lerp(b, smoothBlend);

    const primary = lerpColor(prevColors.primary, curColors.primary).clone();
    const accent = lerpColor(prevColors.accent, curColors.accent).clone();
    const beam = lerpColor(prevColors.beam, curColors.beam).clone();
    const stick = lerpColor(prevColors.stick, curColors.stick).clone();

    const blendedColors: PaletteColors = {
      primary,
      secondary: lerpColor(prevColors.secondary, curColors.secondary).clone(),
      accent,
      stick,
      beam,
    };

    const prevPalette = chapters[prevIndex].palette;
    const curPalette = chapter.palette;
    const weights = {
      warm: THREE.MathUtils.lerp(
        prevPalette.warmWeight,
        curPalette.warmWeight,
        smoothBlend
      ),
      cool: THREE.MathUtils.lerp(
        prevPalette.coolWeight,
        curPalette.coolWeight,
        smoothBlend
      ),
      white: THREE.MathUtils.lerp(
        prevPalette.whiteWeight,
        curPalette.whiteWeight,
        smoothBlend
      ),
    };
    const beamOpacity = THREE.MathUtils.lerp(
      prevPalette.beamOpacity,
      curPalette.beamOpacity,
      smoothBlend
    );

    const b = this.brightness;

    // 舞台材质与亮度
    this.edgeMat.color.copy(primary).multiplyScalar(0.55 + 0.45 * b);
    this.bulbMat.color.copy(accent).multiplyScalar(0.45 + 0.55 * b);
    this.bulbGroup.children.forEach((bulb, i) => {
      const s = 0.72 + 0.32 * Math.sin(t * 5 + i * 0.7);
      bulb.scale.setScalar(s);
    });
    this.glowMat.color.copy(primary);
    this.glowMat.opacity = (0.1 + 0.035 * Math.sin(t * 2.2)) * b;
    this.rimLightMat.color.copy(primary).lerp(this.tmpColorB.set('#d9c8ff'), 0.55);
    this.rimLightMat.opacity = clamp(0.9 * b, 0, 1);
    this.outerMat.color.setScalar(b);
    this.centerMat.color.setScalar(b);

    // 灯光束
    this.updateBeams(blendedColors, t, beamOpacity);

    // 观众
    this.updateStickMatrices(t);
    this.updateStickColors(blendedColors, t);
    this.updateCrowdPoints(weights, t);

    // 大屏视频同步
    this.syncVideo();

    // 大屏画面（节流至约 30fps）：开场真实待机素材 → 现场直拍视频（侧屏）+ 程序视觉（中屏）
    const lyric = getLyricAt(this.track.lyrics, t);
    // 关屏待机：先显示待机主视觉，随后过渡到诗句
    const standbySwitch = this.track.screens?.standbySwitch ?? {
      start: 6.5,
      duration: 2.5,
    };
    const standbyMix =
      t < this.reveal.end
        ? clamp((t - standbySwitch.start) / standbySwitch.duration, 0, 1)
        : 0;
    // 开场进度：到现场直拍视频起始点后，用视频的开场画面直接完成“开门”
    const showMix = clamp(
      (t - this.reveal.start) / (this.reveal.end - this.reveal.start),
      0,
      1
    );
    // 尾声收屏：淡回待机主视觉
    const endMix = clamp(
      (t - this.ending.start) / (this.ending.end - this.ending.start),
      0,
      1
    );
    const hasVideo = Boolean(this.video && !this.videoFailed);

    if (this.frame % 2 === 0) {
      const showVideo = hasVideo && t >= this.videoOffset ? this.video : null;
      this.painter.draw({
        style: chapter.style,
        t,
        lyric,
        video: showVideo,
        showMix,
        standbyMix,
        endMix,
        introTitle: chapter.style === 'intro' && t < chapter.end - 6,
        palette: curPalette,
      });
      this.outerTexture.needsUpdate = true;
      this.centerTexture.needsUpdate = true;
    }

    // 相机
    this.updateCamera(dt, t);
    this.paletteJump = false;

    // 通知 React
    if (this.callbacks.onTick) {
      this.tickInfo.time = t;
      this.tickInfo.progress = t / this.duration;
      this.tickInfo.chapterIndex = index;
      this.tickInfo.lyric = lyric;
      this.tickInfo.playing = this.playing;
      this.tickInfo.audioActive = this.audioActive;
      this.callbacks.onTick(this.tickInfo);
    }
  }

  private loop = () => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.loop);
    const dt = Math.min(this.clock.getDelta(), 0.05);
    if (!this.active) return;
    this.frame += 1;
    this.update(dt);
    this.renderer.render(this.scene, this.camera);
  };

  // ---------------------------------------------------------------- 对外 API

  private setSeatInternal(seat: SeatView) {
    this.goalPos.set(...seat.position);
    this.goalTarget.set(...seat.target);
    this.goalFov = seat.fov;
    this.lookYaw = 0;
    this.lookPitch = 0;
    this.fovScale = 1;
  }

  /** 切换曲目：替换音视频、待机素材、视觉主题、歌词与章节，时间回到 0 */
  setTrack(index: number, labels?: EngineOptions['labels']) {
    const next = clamp(Math.round(index), 0, this.tracks.length - 1);
    if (next === this.trackIndex) return;
    this.trackIndex = next;
    this.track = this.tracks[next];
    this.duration = this.track.media.duration;
    this.videoOffset = this.track.media.videoOffset ?? 0;
    this.reveal = getRevealWindow(this.track.media);
    this.ending = getEndingWindow(this.track.media);
    this.paletteColors = this.track.chapters.map((chapter) =>
      toPaletteColors(chapter.palette)
    );
    this.painter.setTrack({
      screens: this.track.screens,
      badge: this.config.meta.brand,
      title: labels?.songTitle ?? this.track.screenTitle ?? '',
      subtitle: labels?.songCredit ?? this.track.screenSubtitle ?? '',
      theme: this.track.visual,
      standbyQuote: this.track.screens?.standbyQuote,
    });
    this.setupMedia();
    this.elapsed = 0;
    this.frame = 0;
    this.paletteJump = true;
    this.tickInfo.time = 0;
    this.tickInfo.progress = 0;
    this.tickInfo.chapterIndex = 0;
    this.tickInfo.lyric = '';
    this.tickInfo.audioActive = false;
    if (this.playing) {
      this.tryPlayAudio();
      this.syncVideo(true);
    }
  }

  setSeat(seat: SeatView, immediate = false) {
    this.setSeatInternal(seat);
    if (immediate) {
      this.camPos.copy(this.goalPos);
      this.camTarget.copy(this.goalTarget);
      this.curFov = this.goalFov;
    }
  }

  setPlaying(playing: boolean) {
    if (playing === this.playing) {
      if (playing) {
        if (!this.audioActive) this.tryPlayAudio();
        this.syncVideo();
      }
      return;
    }
    this.playing = playing;
    if (playing) {
      if (this.elapsed >= this.duration - 0.1) {
        this.seekTo(0);
      }
      this.tryPlayAudio();
      this.syncVideo(true);
    } else {
      this.audio?.pause();
      this.audioActive = false;
      if (this.video && !this.video.paused) this.video.pause();
    }
  }

  setActive(active: boolean) {
    this.active = active;
    if (active) this.clock.getDelta();
  }

  seekTo(time: number) {
    const target = clamp(time, 0, this.duration - 0.05);
    this.elapsed = target;
    if (this.audio) {
      try {
        this.audio.currentTime = target;
      } catch {
        // 忽略尚未可定位的情况
      }
    }
    this.paletteJump = true;
    this.syncVideo(true);
  }

  seekChapter(index: number) {
    this.seekTo(getChapterStart(this.track.chapters, index));
  }

  setAudienceDensity(value: number) {
    this.audienceDensity = clamp(value, 0.1, 1);
    this.applyAudienceDensity();
  }

  private applyAudienceDensity() {
    const d = this.audienceDensity;
    const count = Math.max(1, Math.floor(this.seats.length * d));
    if (this.stickMesh) this.stickMesh.count = count;
    if (this.seatMesh) this.seatMesh.count = count;
    if (this.headMesh) this.headMesh.count = count;
    this.crowdGroups.forEach((group) => {
      group.geometry.setDrawRange(0, Math.floor(group.total * d));
    });
    if (this.tierMat) {
      this.tierMat.color.setRGB(0.85, 0.8, 0.92).multiplyScalar(0.45 + 0.55 * d);
    }
  }

  setScreenBrightness(value: number) {
    this.brightness = clamp(value, 0.3, 1.2);
  }

  setMuted(muted: boolean) {
    if (this.audio) {
      this.audio.muted = muted;
    }
    if (!muted && this.playing) {
      this.tryPlayAudio();
    }
  }

  setLookDelta(dx: number, dy: number) {
    this.lookYaw = clamp(this.lookYaw - dx * 0.0028, -1.1, 1.1);
    this.lookPitch = clamp(this.lookPitch + dy * 0.0022, -0.32, 0.32);
  }

  zoomBy(delta: number) {
    this.fovScale = clamp(this.fovScale + delta, 0.55, 1.3);
  }

  resetLook() {
    this.lookYaw = 0;
    this.lookPitch = 0;
    this.fovScale = 1;
  }

  resize() {
    const width = this.container.clientWidth || 960;
    const height = this.container.clientHeight || 540;
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    const halfH = this.renderer.domElement.height * 0.5 || 360;
    const maxPx = 13 * this.renderer.getPixelRatio();
    this.crowdGroups.forEach((group) => {
      group.material.uniforms.uHalfH.value = halfH;
      group.material.uniforms.uMaxPx.value = maxPx;
    });
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    this.resizeObserver?.disconnect();
    this.releaseMedia();

    this.scene.traverse((object) => {
      const mesh = object as THREE.Mesh;
      if (mesh.geometry) mesh.geometry.dispose();
      const material = (
        mesh as unknown as { material?: THREE.Material | THREE.Material[] }
      ).material;
      if (Array.isArray(material)) {
        material.forEach((m) => m.dispose());
      } else if (material) {
        material.dispose();
      }
    });
    this.textures.forEach((texture) => texture.dispose());
    this.renderer.dispose();
  }
}
