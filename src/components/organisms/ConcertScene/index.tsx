import { FC, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import clsx from 'clsx';
import {
  Check,
  ChevronDown,
  MapPin,
  Maximize2,
  Minimize2,
  Music,
  Pause,
  Play,
  RotateCcw,
  Shuffle,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useSmallLayout } from '@/hooks/useSmallLayout';
import type { LiveSceneConfig, LiveSceneTrack, SeatView, SeatZone } from '@/types';
import { ConcertSceneEngine } from './engine';
import { ZONE_TABS, createSeatCatalog } from './presets';

const formatClock = (seconds: number) => {
  const safe = Math.max(0, Math.floor(seconds));
  const mm = String(Math.floor(safe / 60)).padStart(2, '0');
  const ss = String(safe % 60).padStart(2, '0');
  return `${mm}:${ss}`;
};

/** 支持通过 ?track=caoCao&seat=103&chapter=2&start=1 直接定位曲目、机位、段落与自动开始 */
const getQuerySeatId = () => new URLSearchParams(window.location.search).get('seat');

const getQueryTrackIndex = (tracks: LiveSceneTrack[]) => {
  const raw = new URLSearchParams(window.location.search).get('track');
  if (!raw) return 0;
  const byId = tracks.findIndex((track) => track.id === raw);
  if (byId >= 0) return byId;
  const index = Number(raw);
  return Number.isInteger(index) && index >= 0 && index < tracks.length ? index : 0;
};

const getQueryChapter = (chapterCount: number) => {
  const params = new URLSearchParams(window.location.search);
  const chapter = Number(params.get('chapter'));
  return Number.isInteger(chapter) && chapter >= 0 && chapter < chapterCount
    ? chapter
    : 0;
};

const getQueryAutoStart = () =>
  new URLSearchParams(window.location.search).get('start') === '1';

/** 曲目切换胶囊按钮组：开场遮罩与底部控制区共用 */
const TrackTabs: FC<{
  labels: string[];
  activeIndex: number;
  onSelect: (index: number) => void;
  ariaLabel: string;
  className?: string;
}> = ({ labels, activeIndex, onSelect, ariaLabel, className }) => (
  <div
    role="tablist"
    aria-label={ariaLabel}
    className={clsx(
      'flex items-center gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
      className
    )}
  >
    {labels.map((label, index) => {
      const active = index === activeIndex;
      return (
        <button
          key={label}
          type="button"
          role="tab"
          aria-selected={active}
          onClick={() => onSelect(index)}
          className={clsx(
            'flex shrink-0 items-center gap-1 rounded-full border px-3 py-1 text-[11px] font-medium transition-colors sm:text-xs',
            active
              ? 'border-amber-300/80 bg-amber-300/20 text-amber-50 shadow-[0_0_16px_rgba(251,191,36,0.25)]'
              : 'border-white/10 bg-black/35 text-white/60 hover:border-white/25 hover:text-white'
          )}
        >
          <Music
            className={clsx('h-3 w-3', active ? 'text-amber-200' : 'text-white/45')}
          />
          {label}
        </button>
      );
    })}
  </div>
);

interface ConcertSceneProps {
  /** 现场还原场景配置（音视频、歌词、章节、待机素材、场馆座位图与文案） */
  scene: LiveSceneConfig;
}

const ConcertScene: FC<ConcertSceneProps> = ({ scene }) => {
  const { t } = useTranslation();
  const isSP = useSmallLayout();

  const catalog = useMemo(() => createSeatCatalog(scene.seatMap), [scene.seatMap]);
  const specialIds = useMemo(
    () => scene.seatMap.specialViews.map((view) => view.id),
    [scene.seatMap]
  );
  const ringSectors = useMemo(
    () =>
      catalog.ringSections.map((section) => ({
        section,
        path: catalog.getRingSectorPath(section),
        label: catalog.getRingLabelPos(section),
      })),
    [catalog]
  );

  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<ConcertSceneEngine | null>(null);
  const progressRef = useRef<HTMLDivElement>(null);
  const progressTrackRef = useRef<HTMLDivElement>(null);
  const timeRef = useRef<HTMLSpanElement>(null);
  const lyricRef = useRef<HTMLDivElement>(null);

  const [initialSeat] = useState(() => catalog.getSeat(getQuerySeatId()));
  const [initialTrack] = useState(() => getQueryTrackIndex(scene.tracks));
  const [initialChapter] = useState(() =>
    getQueryChapter(scene.tracks[initialTrack].chapters.length)
  );
  const [autoStart] = useState(getQueryAutoStart);

  const chapterRef = useRef(initialChapter);
  const lastLyricRef = useRef('\u0000');
  const inViewRef = useRef(true);
  const playingRef = useRef(true);
  const audioActiveRef = useRef(false);
  const dragRef = useRef<{ active: boolean; x: number; y: number }>({
    active: false,
    x: 0,
    y: 0,
  });
  const seekingRef = useRef(false);
  const songTitleRef = useRef(t(scene.tracks[initialTrack].titleKey));

  const [trackIndex, setTrackIndex] = useState(initialTrack);
  const [seatId, setSeatId] = useState(initialSeat.id);
  const [zoneTab, setZoneTab] = useState<SeatZone>(initialSeat.zone);
  const [chapterIndex, setChapterIndex] = useState(initialChapter);
  const [started, setStarted] = useState(autoStart);
  const [playing, setPlaying] = useState(true);
  const [panelOpen, setPanelOpen] = useState(false);
  const [brightness, setBrightness] = useState(0.92);
  const [audience, setAudience] = useState(0.85);
  const [soundOn, setSoundOn] = useState(true);
  const [audioActive, setAudioActive] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [webglError, setWebglError] = useState(false);
  const [loaded, setLoaded] = useState(false);

  const currentTrack = scene.tracks[trackIndex];
  const trackTabLabels = useMemo(
    () => scene.tracks.map((track) => t(track.titleKey)),
    [scene.tracks, t]
  );
  const runwayLabel = scene.seatMap.runway[scene.seatMap.runway.length - 1];
  const currentSeat = useMemo(() => catalog.getSeat(seatId), [catalog, seatId]);
  const zoneSeats = useMemo(() => catalog.getZoneSeats(zoneTab), [catalog, zoneTab]);
  const sectionValue = specialIds.includes(seatId) ? '' : seatId;

  useEffect(() => {
    songTitleRef.current = t(currentTrack.titleKey);
    if (lyricRef.current && !lastLyricRef.current) {
      lyricRef.current.textContent = songTitleRef.current;
    }
  }, [t, currentTrack.titleKey]);

  // 开场遮罩关闭后，歌词胶囊挂载时先用歌名占位
  useEffect(() => {
    if (started && lyricRef.current && !lastLyricRef.current) {
      lyricRef.current.textContent = songTitleRef.current;
    }
  }, [started]);

  // 初始化 3D 场景
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    let engine: ConcertSceneEngine;
    try {
      engine = new ConcertSceneEngine(
        canvas,
        {
          onTick: (tick) => {
            if (progressRef.current && !seekingRef.current) {
              progressRef.current.style.width = `${(tick.progress * 100).toFixed(2)}%`;
            }
            if (timeRef.current && !seekingRef.current) {
              timeRef.current.textContent = formatClock(tick.time);
            }
            if (tick.chapterIndex !== chapterRef.current) {
              chapterRef.current = tick.chapterIndex;
              setChapterIndex(tick.chapterIndex);
            }
            if (tick.lyric !== lastLyricRef.current) {
              lastLyricRef.current = tick.lyric;
              if (lyricRef.current) {
                lyricRef.current.textContent = tick.lyric || songTitleRef.current;
              }
            }
            if (tick.audioActive !== audioActiveRef.current) {
              audioActiveRef.current = tick.audioActive;
              setAudioActive(tick.audioActive);
            }
            if (tick.playing !== playingRef.current) {
              playingRef.current = tick.playing;
              setPlaying(tick.playing);
            }
          },
          onEnded: () => {
            playingRef.current = false;
            setPlaying(false);
          },
        },
        {
          scene,
          trackIndex: initialTrack,
          labels: {
            songTitle:
              scene.tracks[initialTrack].screenTitle ??
              t(scene.tracks[initialTrack].titleKey),
            songCredit:
              scene.tracks[initialTrack].screenSubtitle ??
              t(scene.tracks[initialTrack].creditKey),
          },
        }
      );
    } catch (error) {
      console.error('ConcertScene init error:', error);
      setWebglError(true);
      return;
    }

    engineRef.current = engine;
    if (import.meta.env.DEV) {
      (window as unknown as { __concert?: ConcertSceneEngine }).__concert = engine;
    }
    engine.setSeat(initialSeat, true);
    engine.setAudienceDensity(audience);
    engine.setScreenBrightness(brightness);
    engine.setMuted(!soundOn);
    if (initialChapter > 0) engine.seekChapter(initialChapter);
    if (autoStart) {
      playingRef.current = true;
      engine.setPlaying(true);
    }
    setLoaded(true);

    const observer = new IntersectionObserver(
      ([entry]) => {
        inViewRef.current = entry.isIntersecting;
        engine.setActive(inViewRef.current && !document.hidden);
      },
      { threshold: 0.05 }
    );
    observer.observe(container);

    const handleVisibility = () => {
      engine.setActive(inViewRef.current && !document.hidden);
    };
    document.addEventListener('visibilitychange', handleVisibility);

    const handleWheel = (event: WheelEvent) => {
      event.preventDefault();
      engine.zoomBy(event.deltaY * 0.0006);
    };
    canvas.addEventListener('wheel', handleWheel, { passive: false });

    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', handleVisibility);
      canvas.removeEventListener('wheel', handleWheel);
      engine.dispose();
      engineRef.current = null;
      if (import.meta.env.DEV) {
        delete (window as unknown as { __concert?: ConcertSceneEngine }).__concert;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    engineRef.current?.setSeat(currentSeat);
  }, [currentSeat]);

  useEffect(() => {
    engineRef.current?.setPlaying(started && playing);
  }, [started, playing]);

  useEffect(() => {
    engineRef.current?.setScreenBrightness(brightness);
  }, [brightness]);

  useEffect(() => {
    engineRef.current?.setAudienceDensity(audience);
  }, [audience]);

  useEffect(() => {
    engineRef.current?.setMuted(!soundOn);
  }, [soundOn]);

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  const handleStart = useCallback(() => {
    setStarted(true);
    playingRef.current = true;
    setPlaying(true);
    engineRef.current?.setPlaying(true);
  }, []);

  const handleTogglePlay = useCallback(() => {
    if (!started) {
      handleStart();
      return;
    }
    const next = !playingRef.current;
    playingRef.current = next;
    setPlaying(next);
    engineRef.current?.setPlaying(next);
  }, [started, handleStart]);

  const handleSeatSelect = useCallback((seat: SeatView) => {
    setSeatId(seat.id);
    setZoneTab(seat.zone);
  }, []);

  const handleRandomSeat = useCallback(() => {
    const candidates = catalog.seatViews.filter(
      (seat) => !specialIds.includes(seat.id) && seat.id !== seatId
    );
    const next = candidates[Math.floor(Math.random() * candidates.length)];
    setSeatId(next.id);
    setZoneTab(next.zone);
  }, [catalog, specialIds, seatId]);

  const handleSeekChapter = useCallback((index: number) => {
    engineRef.current?.seekChapter(index);
    chapterRef.current = index;
    setChapterIndex(index);
  }, []);

  /** 切换曲目：引擎运行时切换音视频 / 歌词 / 章节 / 主题，界面同步回到起点 */
  const handleTrackSelect = useCallback(
    (index: number) => {
      if (index === trackIndex) return;
      const next = scene.tracks[index];
      if (!next) return;
      setTrackIndex(index);
      songTitleRef.current = t(next.titleKey);
      lastLyricRef.current = '';
      chapterRef.current = 0;
      setChapterIndex(0);
      if (lyricRef.current) lyricRef.current.textContent = songTitleRef.current;
      if (progressRef.current) progressRef.current.style.width = '0%';
      if (timeRef.current) timeRef.current.textContent = '00:00';
      engineRef.current?.setTrack(index, {
        songTitle: next.screenTitle ?? t(next.titleKey),
        songCredit: next.screenSubtitle ?? t(next.creditKey),
      });
    },
    [scene.tracks, t, trackIndex]
  );

  const seekFromClientX = useCallback(
    (clientX: number) => {
      const el = progressTrackRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
      const time = ratio * currentTrack.media.duration;
      if (progressRef.current) progressRef.current.style.width = `${ratio * 100}%`;
      if (timeRef.current) timeRef.current.textContent = formatClock(time);
      engineRef.current?.seekTo(time);
    },
    [currentTrack.media.duration]
  );

  const handleProgressDown = (event: React.PointerEvent<HTMLDivElement>) => {
    seekingRef.current = true;
    event.currentTarget.setPointerCapture(event.pointerId);
    seekFromClientX(event.clientX);
  };

  const handleProgressMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!seekingRef.current) return;
    seekFromClientX(event.clientX);
  };

  const handleProgressUp = (event: React.PointerEvent<HTMLDivElement>) => {
    seekingRef.current = false;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const toggleSound = useCallback(() => {
    const next = !soundOn;
    setSoundOn(next);
    engineRef.current?.setMuted(!next);
    if (next && started && playingRef.current) {
      engineRef.current?.setPlaying(true);
    }
  }, [soundOn, started]);

  const toggleFullscreen = useCallback(() => {
    if (document.fullscreenElement) {
      void document.exitFullscreen();
    } else {
      void containerRef.current?.requestFullscreen?.().catch(() => {});
    }
  }, []);

  const handlePointerDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
    dragRef.current = { active: true, x: event.clientX, y: event.clientY };
    event.currentTarget.setPointerCapture(event.pointerId);
    if (started && playingRef.current && !audioActiveRef.current) {
      engineRef.current?.setPlaying(true);
    }
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragRef.current.active) return;
    const dx = event.clientX - dragRef.current.x;
    const dy = event.clientY - dragRef.current.y;
    dragRef.current.x = event.clientX;
    dragRef.current.y = event.clientY;
    engineRef.current?.setLookDelta(dx, dy);
  };

  const handlePointerUp = (event: React.PointerEvent<HTMLCanvasElement>) => {
    dragRef.current.active = false;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const seatLabel = (seat: SeatView) => {
    if (seat.id === 'stage') return t('CityDetail.LiveScene.Seat.MainStage');
    if (seat.id === 'runway') return t('CityDetail.LiveScene.Seat.Runway');
    return `${seat.section}区`;
  };

  return (
    <div
      ref={containerRef}
      className={clsx(
        'relative w-full select-none overflow-hidden bg-[#05030d]/80 backdrop-blur-sm',
        isFullscreen
          ? 'h-screen rounded-none'
          : 'aspect-[16/11] min-h-[400px] rounded-2xl border border-primary/30 shadow-[0_0_50px_hsl(270_70%_60%/0.18)] sm:aspect-video'
      )}
    >
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={t(scene.meta.ariaKey)}
        className="absolute inset-0 h-full w-full cursor-grab touch-none active:cursor-grabbing"
        style={{ opacity: 0.93 }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onDoubleClick={() => engineRef.current?.resetLook()}
      />

      {webglError && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-gradient-to-br from-purple-950 via-background to-black p-6 text-center">
          <p className="font-display text-xl text-foreground">
            {t('CityDetail.LiveScene.Fallback.Title')}
          </p>
          <p className="max-w-md text-sm text-muted-foreground">
            {t(scene.meta.fallbackDescKey ?? 'CityDetail.LiveScene.Fallback.Desc')}
          </p>
        </div>
      )}

      {!loaded && !webglError && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#04030a]">
          <div className="h-10 w-10 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        </div>
      )}

      {/* 玻璃质感：整体柔光 + 内阴影，让现场画面更通透地融进卡片 */}
      <div className="pointer-events-none absolute inset-0 z-[5] bg-[radial-gradient(120%_90%_at_50%_0%,rgba(255,255,255,0.07),transparent_58%)] mix-blend-screen" />
      <div className="pointer-events-none absolute inset-0 z-[5] shadow-[inset_0_0_90px_rgba(4,3,10,0.55)]" />

      {/* 上下渐变，保证文字可读 */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 h-24 bg-gradient-to-b from-black/70 via-black/25 to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-44 bg-gradient-to-t from-black/90 via-black/45 to-transparent" />

      {/* 开场遮罩：标题 + 选座 + 开始 */}
      <AnimatePresence>
        {!started && !webglError && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.5 }}
            className="absolute inset-0 z-20 flex flex-col items-center justify-between bg-gradient-to-b from-black/60 via-black/15 to-black/85 px-4 pb-4 pt-16 sm:px-6 sm:pb-6 sm:pt-20"
          >
            <div className="flex flex-col items-center text-center">
              <p className="text-[10px] tracking-[0.42em] text-amber-200/85 sm:text-xs">
                {scene.meta.brand} · {scene.meta.cityLabel}
              </p>
              <h3 className="mt-3 font-display text-4xl font-black tracking-[0.1em] text-white drop-shadow-[0_4px_24px_rgba(0,0,0,0.85)] sm:text-6xl">
                {t(currentTrack.titleKey)}
              </h3>
              <p className="mt-3 text-xs text-white/65 sm:text-sm">
                {t(currentTrack.creditKey)}
              </p>
              {scene.tracks.length > 1 && (
                <TrackTabs
                  labels={trackTabLabels}
                  activeIndex={trackIndex}
                  onSelect={handleTrackSelect}
                  ariaLabel={t('CityDetail.LiveScene.Track.Select')}
                  className="pointer-events-auto mt-5 max-w-[calc(100vw-3rem)] rounded-full border border-white/10 bg-black/45 px-2 py-1.5 backdrop-blur-md sm:max-w-xl"
                />
              )}
              <p className="mt-2 text-[11px] text-white/45 sm:text-xs">
                {t(scene.meta.startHintKey)}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => setPanelOpen(true)}
                className="flex items-center gap-1.5 rounded-full border border-white/15 bg-black/50 px-3.5 py-2 text-[11px] font-medium text-white/85 backdrop-blur-md transition-colors hover:border-primary/60 hover:text-white sm:text-xs"
              >
                <MapPin className="h-3.5 w-3.5 text-amber-200" />
                <span className="max-w-[130px] truncate sm:max-w-none">
                  {currentSeat.name}
                </span>
                <span className="text-amber-200">
                  {t('CityDetail.LiveScene.Seat.Change')}
                </span>
              </button>
              <button
                type="button"
                onClick={handleStart}
                className="flex items-center gap-2 rounded-full bg-gradient-to-r from-amber-200 to-amber-400 px-6 py-2.5 text-sm font-black text-[#1c1206] shadow-[0_0_30px_rgba(251,191,36,0.45)] transition-transform hover:scale-[1.04] active:scale-95"
              >
                <Play className="h-4 w-4 fill-current" />
                {t('CityDetail.LiveScene.Start')}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 左上角标题 */}
      <div className="pointer-events-none absolute left-4 top-4 z-30 sm:left-6 sm:top-5">
        <div className="bg-gradient-to-r from-amber-200 via-amber-50 to-amber-300 bg-clip-text font-display text-lg font-black italic tracking-wide text-transparent drop-shadow-[0_2px_12px_rgba(0,0,0,0.65)] sm:text-2xl">
          {scene.meta.brand}
        </div>
        <div className="mt-1 flex items-center gap-2 text-[10px] tracking-[0.22em] text-white/70 sm:text-xs">
          <span>{t(scene.meta.venueKey)}</span>
          <span className="h-px w-4 bg-white/40" />
          <span>{scene.meta.date}</span>
        </div>
      </div>

      {/* 右上角控制 */}
      <div className="absolute right-4 top-4 z-30 flex items-center gap-2 sm:right-5 sm:top-5">
        <button
          type="button"
          onClick={toggleSound}
          aria-label={
            soundOn ? t('CityDetail.LiveScene.Mute') : t('CityDetail.LiveScene.Unmute')
          }
          className={clsx(
            'relative flex h-9 w-9 items-center justify-center rounded-full border bg-black/40 backdrop-blur-md transition-colors',
            soundOn
              ? 'border-white/15 text-white/85 hover:border-primary/60 hover:text-white'
              : 'border-amber-300/70 text-amber-200'
          )}
        >
          {soundOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
        </button>
        <button
          type="button"
          onClick={() => engineRef.current?.resetLook()}
          aria-label={t('CityDetail.LiveScene.Reset')}
          className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-black/40 text-white/80 backdrop-blur-md transition-colors hover:border-primary/60 hover:text-white"
        >
          <RotateCcw className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={toggleFullscreen}
          aria-label={t('CityDetail.LiveScene.Fullscreen')}
          className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-black/40 text-white/80 backdrop-blur-md transition-colors hover:border-primary/60 hover:text-white"
        >
          {isFullscreen ? (
            <Minimize2 className="h-4 w-4" />
          ) : (
            <Maximize2 className="h-4 w-4" />
          )}
        </button>
      </div>

      {/* 底部控制区 */}
      {started && (
        <div className="absolute inset-x-0 bottom-0 z-30 px-3 pb-3 sm:px-5 sm:pb-4">
          <div className="mb-2 flex justify-center sm:mb-3">
            <div
              ref={lyricRef}
              className="rounded-full border border-white/10 bg-black/45 px-4 py-1 text-xs text-white/90 backdrop-blur-sm sm:text-sm"
            />
          </div>

          {scene.tracks.length > 1 && (
            <TrackTabs
              labels={trackTabLabels}
              activeIndex={trackIndex}
              onSelect={handleTrackSelect}
              ariaLabel={t('CityDetail.LiveScene.Track.Select')}
              className="mb-2"
            />
          )}

          <div className="mb-2 flex items-center gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {currentTrack.chapters.map((chapter, index) => (
              <button
                key={chapter.id}
                type="button"
                onClick={() => handleSeekChapter(index)}
                className={clsx(
                  'shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors sm:text-xs',
                  index === chapterIndex
                    ? 'border-primary/70 bg-primary/25 text-white'
                    : 'border-white/10 bg-black/35 text-white/60 hover:border-white/25 hover:text-white'
                )}
              >
                {t(chapter.titleKey)}
              </button>
            ))}
          </div>

          <div
            ref={progressTrackRef}
            role="slider"
            aria-label={t('CityDetail.LiveScene.Hint')}
            aria-valuemin={0}
            aria-valuemax={Math.round(currentTrack.media.duration)}
            aria-valuenow={chapterIndex}
            tabIndex={0}
            onPointerDown={handleProgressDown}
            onPointerMove={handleProgressMove}
            onPointerUp={handleProgressUp}
            onPointerCancel={handleProgressUp}
            className="group relative mb-2.5 flex h-4 w-full cursor-pointer touch-none items-center"
          >
            <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-white/15">
              <div
                ref={progressRef}
                className="absolute inset-y-0 left-0 w-0 rounded-full bg-gradient-to-r from-primary via-amber-300 to-primary"
              />
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <button
                type="button"
                onClick={handleTogglePlay}
                aria-label={
                  playing
                    ? t('CityDetail.LiveScene.Pause')
                    : t('CityDetail.LiveScene.Play')
                }
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/10 text-white backdrop-blur-md transition-colors hover:bg-primary/40"
              >
                {playing ? (
                  <Pause className="h-3.5 w-3.5" />
                ) : (
                  <Play className="h-3.5 w-3.5" />
                )}
              </button>
              <span className="shrink-0 font-mono text-[11px] text-white/70">
                <span ref={timeRef}>00:00</span> /{' '}
                {formatClock(currentTrack.media.duration)}
              </span>
              {soundOn && !audioActive && (
                <button
                  type="button"
                  onClick={toggleSound}
                  className="shrink-0 rounded-full border border-amber-300/60 bg-amber-300/10 px-2 py-0.5 text-[10px] text-amber-100 transition-colors hover:bg-amber-300/20"
                >
                  {t('CityDetail.LiveScene.Sound.Off')}
                </button>
              )}
              <span className="hidden truncate text-[11px] text-white/40 lg:inline">
                {t('CityDetail.LiveScene.Hint')}
              </span>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPanelOpen(true)}
                className="flex items-center gap-1.5 rounded-full border border-white/15 bg-black/45 px-3 py-1.5 text-[11px] font-medium text-white/85 backdrop-blur-md transition-colors hover:border-primary/60 hover:text-white sm:text-xs"
              >
                <MapPin className="h-3 w-3 text-amber-200" />
                <span className="max-w-[110px] truncate sm:max-w-none">
                  {currentSeat.name}
                </span>
                <span className="text-amber-200">
                  {t('CityDetail.LiveScene.Seat.Change')}
                </span>
              </button>
              <button
                type="button"
                onClick={handleRandomSeat}
                className="hidden items-center gap-1 rounded-full border border-white/15 bg-black/45 px-3 py-1.5 text-[11px] font-medium text-white/85 backdrop-blur-md transition-colors hover:border-primary/60 hover:text-white sm:flex sm:text-xs"
              >
                <Shuffle className="h-3 w-3" />
                {t('CityDetail.LiveScene.Seat.Random')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 选座预览面板 */}
      <AnimatePresence>
        {panelOpen && (
          <motion.div
            initial={{ opacity: 0, x: isSP ? 0 : 24, y: isSP ? 24 : 0 }}
            animate={{ opacity: 1, x: 0, y: 0 }}
            exit={{ opacity: 0, x: isSP ? 0 : 24, y: isSP ? 24 : 0 }}
            transition={{ type: 'spring', stiffness: 320, damping: 30 }}
            className={clsx(
              'absolute z-40 overflow-y-auto rounded-2xl border border-white/10 bg-[#0d0918]/95 p-4 text-white shadow-[0_20px_60px_rgba(0,0,0,0.6)] backdrop-blur-xl',
              isSP
                ? 'inset-x-2 bottom-2 max-h-[84%]'
                : 'bottom-4 right-4 top-[4.25rem] w-[344px]'
            )}
          >
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h4 className="font-display text-base font-bold text-white">
                  {t('CityDetail.LiveScene.Seat.Select')}
                </h4>
                <span className="rounded-md bg-cyan-400/15 px-1.5 py-0.5 text-[10px] font-bold text-cyan-200">
                  ¥{currentSeat.price}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleRandomSeat}
                  className="flex items-center gap-1 rounded-full border border-white/15 px-2.5 py-1 text-[11px] text-white/80 transition-colors hover:border-primary/60 hover:text-white"
                >
                  <Shuffle className="h-3 w-3" />
                  {t('CityDetail.LiveScene.Seat.Random')}
                </button>
                <button
                  type="button"
                  onClick={() => setPanelOpen(false)}
                  aria-label={t('CityDetail.LiveScene.Close')}
                  className="flex h-7 w-7 items-center justify-center rounded-full border border-white/15 text-white/70 transition-colors hover:border-white/40 hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {/* 场馆座位图 */}
            <div className="mb-3 overflow-hidden rounded-xl border border-white/10 bg-[#080611] p-1.5">
              <svg
                viewBox={`0 0 ${scene.seatMap.width} ${scene.seatMap.height}`}
                className="h-auto w-full select-none"
                role="img"
                aria-label={t('CityDetail.LiveScene.Seat.Select')}
              >
                {/* 看台环形分区 */}
                {ringSectors.map(({ section, path, label }) => {
                  const active = section.id === seatId;
                  return (
                    <g
                      key={section.id}
                      className="cursor-pointer"
                      onClick={() => handleSeatSelect(catalog.getSeat(section.id))}
                    >
                      <path
                        d={path}
                        fill={section.color}
                        fillOpacity={active ? 1 : 0.82}
                        stroke={active ? '#fff3c4' : 'rgba(6,4,14,0.55)'}
                        strokeWidth={active ? 1.4 : 0.4}
                      />
                      <text
                        x={label[0]}
                        y={label[1]}
                        textAnchor="middle"
                        dominantBaseline="central"
                        fontSize="3.9"
                        fontWeight={700}
                        fill="#120e22"
                        pointerEvents="none"
                      >
                        {section.number}
                      </text>
                    </g>
                  );
                })}

                {/* 主舞台 */}
                {(() => {
                  const { stage } = scene.seatMap;
                  return (
                    <>
                      <rect
                        x={stage.x}
                        y={stage.y}
                        width={stage.width}
                        height={stage.height}
                        rx={stage.radius ?? 2}
                        fill="#2c2148"
                        stroke="rgba(200,170,255,0.35)"
                        strokeWidth="0.5"
                      />
                      <text
                        x={stage.x + stage.width / 2}
                        y={stage.y + stage.height / 2}
                        textAnchor="middle"
                        dominantBaseline="central"
                        fontSize="5"
                        fontWeight={700}
                        fill="#e9d5ff"
                        pointerEvents="none"
                      >
                        {t('CityDetail.LiveScene.Seat.Stage')}
                      </text>
                    </>
                  );
                })()}

                {/* 延伸台 */}
                {scene.seatMap.runway.map((rect, index) => (
                  <rect
                    key={index}
                    x={rect.x}
                    y={rect.y}
                    width={rect.width}
                    height={rect.height}
                    rx={rect.radius ?? 0}
                    fill="#6a5c96"
                  />
                ))}
                {runwayLabel && (
                  <text
                    x={runwayLabel.x + runwayLabel.width / 2}
                    y={runwayLabel.y + runwayLabel.height / 2}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize="3.8"
                    fontWeight={600}
                    fill="#f4ecff"
                    pointerEvents="none"
                  >
                    {t('CityDetail.LiveScene.Seat.Runway')}
                  </text>
                )}

                {/* 内场分区 */}
                {scene.seatMap.floorBlocks.map((block) => {
                  const active = block.id === seatId;
                  const [x, y, w, h] = block.map;
                  const lightText = block.color === '#e2574c';
                  return (
                    <g
                      key={block.id}
                      className="cursor-pointer"
                      onClick={() => handleSeatSelect(catalog.getSeat(block.id))}
                    >
                      <rect
                        x={x}
                        y={y}
                        width={w}
                        height={h}
                        rx="1.6"
                        fill={block.color}
                        fillOpacity={active ? 1 : 0.86}
                        stroke={active ? '#fff3c4' : 'rgba(6,4,14,0.5)'}
                        strokeWidth={active ? 1.4 : 0.4}
                      />
                      <text
                        x={x + w / 2}
                        y={y + h / 2}
                        textAnchor="middle"
                        dominantBaseline="central"
                        fontSize="5.2"
                        fontWeight={800}
                        fill={lightText ? '#fff4ec' : '#1a1206'}
                        pointerEvents="none"
                      >
                        {block.id}
                      </text>
                    </g>
                  );
                })}

                {/* 当前机位标记 */}
                {(() => {
                  const [mx, my] = catalog.getMapPos(currentSeat);
                  return (
                    <g pointerEvents="none">
                      <circle
                        cx={mx}
                        cy={my}
                        r="5.4"
                        fill="none"
                        stroke="#fde68a"
                        strokeWidth="0.9"
                        className="animate-pulse"
                      />
                      <circle
                        cx={mx}
                        cy={my}
                        r="2.6"
                        fill="#fde68a"
                        stroke="#1c1206"
                        strokeWidth="0.8"
                      />
                    </g>
                  );
                })()}
              </svg>
            </div>

            {/* 分区切换 */}
            <div className="mb-2.5 grid grid-cols-5 gap-1">
              {ZONE_TABS.map(({ zone, key }) => (
                <button
                  key={zone}
                  type="button"
                  onClick={() => setZoneTab(zone)}
                  className={clsx(
                    'rounded-lg border px-1 py-1.5 text-[11px] font-medium transition-colors',
                    zoneTab === zone
                      ? 'border-amber-300/70 bg-amber-300/15 text-amber-100'
                      : 'border-white/10 bg-white/[0.03] text-white/55 hover:text-white'
                  )}
                >
                  {t(key)}
                </button>
              ))}
            </div>

            {/* 按区号 / 特殊机位（主舞台 / 延伸台） */}
            <div className="mb-2.5 flex gap-1.5">
              <div className="relative min-w-0 flex-1">
                <select
                  value={sectionValue}
                  aria-label={t('CityDetail.LiveScene.Seat.BySection')}
                  onChange={(event) => {
                    if (event.target.value) {
                      handleSeatSelect(catalog.getSeat(event.target.value));
                    }
                  }}
                  className="w-full appearance-none rounded-lg border border-white/10 bg-white/[0.04] px-2 py-1.5 pr-5 text-[11px] text-white/80 outline-none transition-colors focus:border-primary/60"
                >
                  <option value="" disabled className="bg-[#140f24] text-white">
                    {t('CityDetail.LiveScene.Seat.BySection')}
                  </option>
                  {ZONE_TABS.map(({ zone, key }) => (
                    <optgroup key={zone} label={t(key)}>
                      {catalog
                        .getZoneSeats(zone)
                        .filter((seat) => !specialIds.includes(seat.id))
                        .map((seat) => (
                          <option
                            key={seat.id}
                            value={seat.id}
                            className="bg-[#140f24] text-white"
                          >
                            {seat.section}区
                          </option>
                        ))}
                    </optgroup>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-1.5 top-1/2 h-3 w-3 -translate-y-1/2 text-white/50" />
              </div>
              {scene.seatMap.specialViews.map((view) => (
                <button
                  key={view.id}
                  type="button"
                  onClick={() => handleSeatSelect(view)}
                  className={clsx(
                    'shrink-0 whitespace-nowrap rounded-lg border px-2 py-1.5 text-[11px] font-medium transition-colors',
                    seatId === view.id
                      ? 'border-amber-300/70 bg-amber-300/15 text-amber-100'
                      : 'border-white/10 bg-white/[0.03] text-white/70 hover:border-white/25 hover:text-white'
                  )}
                >
                  {seatLabel(view)}
                </button>
              ))}
            </div>

            {/* 当前分区座位列表 */}
            <div className="mb-3.5 grid max-h-[108px] grid-cols-4 gap-1.5 overflow-y-auto pr-1 [scrollbar-width:thin]">
              {zoneSeats.map((seat) => {
                const active = seat.id === seatId;
                return (
                  <button
                    key={seat.id}
                    type="button"
                    title={seat.name}
                    onClick={() => handleSeatSelect(seat)}
                    className={clsx(
                      'flex items-center justify-center gap-1 rounded-lg border px-1 py-2 text-[11px] transition-colors',
                      active
                        ? 'border-primary/70 bg-primary/25 text-white'
                        : 'border-white/10 bg-white/[0.03] text-white/70 hover:border-white/25 hover:text-white'
                    )}
                  >
                    <span className="truncate">{seatLabel(seat)}</span>
                    {active && <Check className="h-3 w-3 shrink-0 text-amber-200" />}
                  </button>
                );
              })}
            </div>

            {/* 现场参数 */}
            <div className="mb-4 space-y-3">
              <div>
                <div className="mb-1 flex items-center justify-between text-[11px] text-white/60">
                  <span>{t('CityDetail.LiveScene.Panel')}</span>
                  <span className="font-mono text-white/80">
                    {Math.round(brightness * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.4}
                  max={1.15}
                  step={0.01}
                  value={brightness}
                  aria-label={t('CityDetail.LiveScene.Panel')}
                  onChange={(event) => setBrightness(Number(event.target.value))}
                  className="w-full accent-[#a855f7]"
                />
              </div>
              <div>
                <div className="mb-1 flex items-center justify-between text-[11px] text-white/60">
                  <span>{t('CityDetail.LiveScene.Audience')}</span>
                  <span className="font-mono text-white/80">
                    {Math.round(audience * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.15}
                  max={1}
                  step={0.01}
                  value={audience}
                  aria-label={t('CityDetail.LiveScene.Audience')}
                  onChange={(event) => setAudience(Number(event.target.value))}
                  className="w-full accent-[#a855f7]"
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 border-t border-white/10 pt-3">
              <span className="flex min-w-0 items-center gap-1.5 text-[11px] text-white/65">
                <MapPin className="h-3 w-3 shrink-0 text-amber-200" />
                <span className="truncate">{currentSeat.name}</span>
              </span>
              <button
                type="button"
                onClick={() => setPanelOpen(false)}
                className="shrink-0 rounded-lg bg-gradient-to-r from-amber-200 to-amber-300 px-4 py-1.5 text-xs font-bold text-[#1c1206] transition-transform hover:scale-[1.03] active:scale-95"
              >
                {t('CityDetail.LiveScene.Seat.Confirm')}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default ConcertScene;
