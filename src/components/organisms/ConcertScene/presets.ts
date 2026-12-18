import type {
  FloorBlock,
  LiveSceneMedia,
  LyricLine,
  RingDef,
  RingSection,
  SceneChapter,
  SceneSeatMap,
  SeatView,
  SeatZone,
} from '@/types';

// ---------------------------------------------------------------- 三维场馆尺寸

/** 体育场三维模型尺寸（通用场馆结构：内场 + 环形看台 + 横开大屏舞台） */
export const SCENE = {
  centerZ: 2,
  fieldRx: 50,
  fieldRz: 58,
  stageZ: -52,
  stageFrontZ: -44,
  runwayEndZ: 4,
  platformEndZ: 12,
  tiers: [
    { innerRx: 61, innerRz: 69, innerY: 3.2, outerRx: 73, outerRz: 80, outerY: 11.5 },
    { innerRx: 74, innerRz: 81, innerY: 12.5, outerRx: 86, outerRz: 92, outerY: 21.5 },
    { innerRx: 87, innerRz: 93, innerY: 22.5, outerRx: 101, outerRz: 106, outerY: 33 },
  ],
} as const;

// ---------------------------------------------------------------- 时间轴

export const getLyricAt = (lyrics: LyricLine[], time: number) => {
  let lyric = '';
  for (const line of lyrics) {
    if (time >= line.time) lyric = line.text;
    else break;
  }
  return lyric;
};

export const getChapterAt = (chapters: SceneChapter[], time: number) => {
  for (let i = 0; i < chapters.length; i++) {
    if (time < chapters[i].end) {
      return { index: i, start: chapters[i].start };
    }
  }
  const last = chapters.length - 1;
  return { index: last, start: chapters[last].start };
};

export const getChapterStart = (chapters: SceneChapter[], index: number) =>
  chapters[Math.max(0, Math.min(chapters.length - 1, index))].start;

/** 开场待机 → 演出画面的交叉淡化窗口：有直拍视频时以视频起始点为准，否则 2.6s 起 */
export const getRevealWindow = (media: LiveSceneMedia) => {
  if (media.reveal) return media.reveal;
  const offset = media.videoOffset ?? 0;
  if (!media.videoSrc && offset <= 0) return { start: 2.6, end: 5.4 };
  return { start: offset - 0.3, end: offset + 1.5 };
};

/** 尾声收屏窗口：默认在结束前 3.3s ~ 1.7s 淡回待机主视觉 */
export const getEndingWindow = (media: LiveSceneMedia) => {
  if (media.ending) return media.ending;
  return { start: media.duration - 3.3, end: media.duration - 1.7 };
};

// ---------------------------------------------------------------- 分区切换

export const ZONE_TABS: { zone: SeatZone; key: string }[] = [
  { zone: 'center', key: 'CityDetail.LiveScene.Zone.Center' },
  { zone: 'floor', key: 'CityDetail.LiveScene.Zone.Floor' },
  { zone: 'tier1', key: 'CityDetail.LiveScene.Zone.Tier1' },
  { zone: 'tier2', key: 'CityDetail.LiveScene.Zone.Tier2' },
  { zone: 'tier3', key: 'CityDetail.LiveScene.Zone.Tier3' },
];

// ---------------------------------------------------------------- 机位生成

const seatNumber = (seed: number, max: number) => (seed % max) + 1;

const FLOOR_FOV_BY_ROW: Record<string, number> = { A: 68, B: 58, C: 52 };

const buildFloorView = (block: FloorBlock): SeatView => {
  const cx = (block.x0 + block.x1) / 2;
  const cz = (block.z0 + block.z1) / 2;
  const index = Number(block.id.replace(/\D/g, '')) || 0;
  const rowOffset = Math.max(0, block.row.charCodeAt(0) - 65);
  const row = 7 + rowOffset * 3;
  // 正中间分区：固定居中机位，视线正对舞台
  if (block.zone === 'center') {
    return {
      id: block.id,
      name: `${block.id}区 · 7排正中`,
      zone: block.zone,
      section: block.id,
      price: block.price,
      position: [cx, 4.1, block.z1 - 4],
      target: [0, 9, -50],
      fov: 50,
    };
  }
  return {
    id: block.id,
    name: `${block.id}区 · ${row}排${seatNumber(index * 7 + block.row.charCodeAt(0), 24)}座`,
    zone: block.zone,
    section: block.id,
    price: block.price,
    position: [cx, 3.2, cz],
    target: [0, 9, -48],
    fov: FLOOR_FOV_BY_ROW[block.row] ?? 58,
  };
};

const buildRingView = (
  section: RingSection,
  ringDefs: RingDef[],
  ringSectionCount: number
): SeatView => {
  const def = ringDefs.find((item) => item.ring === section.ring)!;
  const theta = (section.offset / ringSectionCount) * Math.PI * 2;
  const x = Math.sin(theta) * def.rx;
  const z = SCENE.centerZ + Math.cos(theta) * def.rz;
  const isCenter = section.offset === 0;
  const row = 9 + ((section.offset * 3 + Number(section.ring)) % 14);
  const seat = seatNumber(section.number * 5 + 3, 28);
  const name = isCenter
    ? `${section.id}区 · 正中观景位`
    : `${section.id}区 · ${row}排${seat}座`;
  return {
    id: section.id,
    name,
    zone: section.zone,
    section: section.id,
    price: section.price,
    position: [x, def.y, z],
    target: [0, 8.5, -42],
    fov: def.fov,
  };
};

export interface SeatCatalog {
  /** 全部看台分区 */
  ringSections: RingSection[];
  /** 全部可选机位（特殊机位 / 内场 / 看台） */
  seatViews: SeatView[];
  getSeat: (id: string | null | undefined) => SeatView;
  getZoneSeats: (zone: SeatZone) => SeatView[];
  /** 座位图上的坐标：某个机位对应的标记点 */
  getMapPos: (seat: SeatView) => [number, number];
  /** 环形分区扇形路径 */
  getRingSectorPath: (section: RingSection) => string;
  getRingLabelPos: (section: RingSection) => [number, number];
}

const catalogCache = new WeakMap<SceneSeatMap, SeatCatalog>();

/** 由场馆座位配置派生机位列表、看台分区与座位图几何（按配置对象缓存） */
export const createSeatCatalog = (seatMap: SceneSeatMap): SeatCatalog => {
  const cached = catalogCache.get(seatMap);
  if (cached) return cached;

  const ringSections: RingSection[] = seatMap.ringDefs.flatMap((def) =>
    seatMap.ringVisibleOffsets.map((offset) => {
      const number = Number(def.ring) * 100 + 1 + offset;
      return {
        id: String(number),
        number,
        ring: def.ring,
        offset,
        zone: def.zone,
        price: def.price,
        color: def.color,
      };
    })
  );

  const floorViews = seatMap.floorBlocks.map(buildFloorView);
  const ringViews = ringSections.map((section) =>
    buildRingView(section, seatMap.ringDefs, seatMap.ringSectionCount)
  );
  const seatViews: SeatView[] = [...seatMap.specialViews, ...floorViews, ...ringViews];

  const getSeat = (id: string | null | undefined) =>
    seatViews.find((seat) => seat.id === id) ??
    seatViews.find((seat) => seat.id === seatMap.defaultSeatId) ??
    seatViews[0];

  const getZoneSeats = (zone: SeatZone) => seatViews.filter((seat) => seat.zone === zone);

  const getMapPos = (seat: SeatView): [number, number] => {
    const block = seatMap.floorBlocks.find((item) => item.id === seat.section);
    if (block) {
      return [block.map[0] + block.map[2] / 2, block.map[1] + block.map[3] / 2];
    }
    const section = ringSections.find((item) => item.id === seat.section);
    if (section) {
      const def = seatMap.ringDefs.find((item) => item.ring === section.ring)!;
      const theta = (section.offset / seatMap.ringSectionCount) * Math.PI * 2;
      const midRx = def.mapRx - def.mapTh / 2;
      const midRy = def.mapRy - def.mapTh / 2;
      return [seatMap.cx + Math.sin(theta) * midRx, seatMap.cy + Math.cos(theta) * midRy];
    }
    return [seatMap.cx, 150];
  };

  const getRingSectorPath = (section: RingSection) => {
    const def = seatMap.ringDefs.find((item) => item.ring === section.ring)!;
    const step = (Math.PI * 2) / seatMap.ringSectionCount;
    const gap = 0.035;
    const a0 = section.offset * step + gap / 2;
    const a1 = (section.offset + 1) * step - gap / 2;
    const outerRx = def.mapRx;
    const outerRy = def.mapRy;
    const innerRx = def.mapRx - def.mapTh;
    const innerRy = def.mapRy - def.mapTh;
    const pt = (a: number, rx: number, ry: number) =>
      `${(seatMap.cx + Math.sin(a) * rx).toFixed(2)} ${(seatMap.cy + Math.cos(a) * ry).toFixed(2)}`;
    return [
      `M ${pt(a0, outerRx, outerRy)}`,
      `A ${outerRx} ${outerRy} 0 0 0 ${pt(a1, outerRx, outerRy)}`,
      `L ${pt(a1, innerRx, innerRy)}`,
      `A ${innerRx} ${innerRy} 0 0 1 ${pt(a0, innerRx, innerRy)}`,
      'Z',
    ].join(' ');
  };

  const getRingLabelPos = (section: RingSection): [number, number] => {
    const def = seatMap.ringDefs.find((item) => item.ring === section.ring)!;
    const step = (Math.PI * 2) / seatMap.ringSectionCount;
    const a = (section.offset + 0.5) * step;
    const midRx = def.mapRx - def.mapTh / 2;
    const midRy = def.mapRy - def.mapTh / 2;
    return [seatMap.cx + Math.sin(a) * midRx, seatMap.cy + Math.cos(a) * midRy];
  };

  const catalog: SeatCatalog = {
    ringSections,
    seatViews,
    getSeat,
    getZoneSeats,
    getMapPos,
    getRingSectorPath,
    getRingLabelPos,
  };
  catalogCache.set(seatMap, catalog);
  return catalog;
};
