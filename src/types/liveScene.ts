export type SeatZone = 'center' | 'floor' | 'tier1' | 'tier2' | 'tier3';

export type ChapterStyle = 'intro' | 'verse' | 'chorus' | 'interlude' | 'climax';

/** 曲目舞台视觉主题：每首歌对应一套参考现场舞美的视觉风格 */
export type SceneVisualTheme =
  | 'arch'
  | 'battle'
  | 'jiangnan'
  | 'petals'
  | 'piano'
  | 'starlight';

export interface LyricLine {
  time: number;
  text: string;
}

export interface ScenePalette {
  primary: string;
  secondary: string;
  accent: string;
  stick: string;
  beam: string;
  beamOpacity: number;
  warmWeight: number;
  coolWeight: number;
  whiteWeight: number;
}

export interface SceneChapter {
  /** 章节唯一标识（同一曲目内可复用多个同风格章节，如 verse2） */
  id: string;
  /** 章节名 i18n key */
  titleKey: string;
  /** 起始时间（秒） */
  start: number;
  /** 结束时间（秒） */
  end: number;
  style: ChapterStyle;
  palette: ScenePalette;
}

export interface SeatView {
  id: string;
  name: string;
  zone: SeatZone;
  /** 分区编号（C4 / 103 / A1 ...） */
  section: string;
  price: number;
  /** 相机位置（米） */
  position: [number, number, number];
  /** 相机注视点（米） */
  target: [number, number, number];
  fov: number;
}

export interface FloorBlock {
  id: string;
  row: string;
  zone: SeatZone;
  price: number;
  color: string;
  /** 三维范围 */
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  /** 座位图矩形：x, y, width, height */
  map: [number, number, number, number];
}

export type RingKey = string;

export interface RingDef {
  ring: RingKey;
  zone: SeatZone;
  price: number;
  color: string;
  /** 座位图椭圆半径（外缘） */
  mapRx: number;
  mapRy: number;
  /** 座位图环带宽度 */
  mapTh: number;
  /** 三维相机椭圆半径与高度 */
  rx: number;
  rz: number;
  y: number;
  fov: number;
}

export interface RingSection {
  id: string;
  number: number;
  ring: RingKey;
  offset: number;
  zone: SeatZone;
  price: number;
  color: string;
}

export interface MapRect {
  x: number;
  y: number;
  width: number;
  height: number;
  radius?: number;
}

/** 场馆座位图与机位配置（不同场馆可各自定义） */
export interface SceneSeatMap {
  /** 座位图 viewBox 尺寸与椭圆中心 */
  width: number;
  height: number;
  cx: number;
  cy: number;
  floorBlocks: FloorBlock[];
  ringDefs: RingDef[];
  /** 每个环的分区总数 */
  ringSectionCount: number;
  /** 开放的看台分区序号（其余位置不开放） */
  ringVisibleOffsets: number[];
  /** 特殊机位（主舞台 / 延伸台），排在最前 */
  specialViews: SeatView[];
  defaultSeatId: string;
  /** 座位图上的主舞台 */
  stage: MapRect;
  /** 座位图上的延伸台（可多段） */
  runway: MapRect[];
}

export interface LiveSceneMedia {
  /** 现场原声（可选：无音源时按内部时钟静音播放画面） */
  audioSrc?: string;
  /** 大屏现场直拍视频（可选） */
  videoSrc?: string;
  /** 原声总时长（秒） */
  duration: number;
  /** 直拍视频相对原声的起始偏移（秒） */
  videoOffset?: number;
  /** 开场待机 → 演出画面的交叉淡化窗口（秒），默认取 videoOffset 前后 */
  reveal?: { start: number; end: number };
  /** 尾声收屏窗口（秒），默认取结束前 3.3s ~ 1.7s */
  ending?: { start: number; end: number };
}

export interface LiveSceneScreens {
  /** 关屏待机主视觉（整屏素材，按 40% / 20% / 40% 切给左右小屏与中间大屏） */
  standbyLogo?: string;
  /** 关屏待机诗句（整屏素材，同比例切分） */
  standbyPoem?: string;
  /** 待机主视觉 → 诗句的切换窗口（秒），默认 6.5s 起 2.5s */
  standbySwitch?: { start: number; duration: number };
  /** 无待机素材时程序待机第二阶段展示的诗句 / 歌词 */
  standbyQuote?: string;
}

export interface LiveSceneMeta {
  /** 巡演品牌（左上角标题 / 开场遮罩 / 大屏角标） */
  brand: string;
  /** 城市英文名（开场遮罩副标题） */
  cityLabel: string;
  /** 场馆文案 i18n key */
  venueKey: string;
  /** 演出日期 */
  date: string;
  /** 开始提示 i18n key */
  startHintKey: string;
  /** 场景无障碍描述 i18n key */
  ariaKey: string;
  /** 详情页区块标题 i18n key */
  sectionTitleKey: string;
  /** 详情页区块说明 i18n key */
  sectionDescKey: string;
  /** WebGL 降级说明 i18n key（默认 CityDetail.LiveScene.Fallback.Desc） */
  fallbackDescKey?: string;
}

/** 单首曲目的现场还原配置 */
export interface LiveSceneTrack {
  id: string;
  /** 歌名 i18n key */
  titleKey: string;
  /** 词曲信息 i18n key */
  creditKey: string;
  /** 大屏序幕标题（默认取歌名文案） */
  screenTitle?: string;
  /** 大屏序幕副标题（默认取词曲文案） */
  screenSubtitle?: string;
  /** 舞台视觉主题 */
  visual: SceneVisualTheme;
  media: LiveSceneMedia;
  screens?: LiveSceneScreens;
  lyrics: LyricLine[];
  chapters: SceneChapter[];
}

/** 现场还原三维场景配置：城市页只需提供一份配置即可复用整套 ConcertScene */
export interface LiveSceneConfig {
  meta: LiveSceneMeta;
  /** 巡演曲目列表（可切换） */
  tracks: LiveSceneTrack[];
  seatMap: SceneSeatMap;
}
