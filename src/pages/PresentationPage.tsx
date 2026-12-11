import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Edit3,
  FileText,
  Grid,
  Maximize2,
  Minimize2,
  Printer,
  RotateCcw,
} from 'lucide-react';
import { SlideRenderer } from '../components/presentation/SlideRenderer';
import { INITIAL_PRESENTATION_SLIDES, type SlideDefinition } from '../data/presentationSlides';

const STORAGE_KEY = 'aura_pitch_deck_slides_v1';

function loadPersistedSlides(): SlideDefinition[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_PRESENTATION_SLIDES;
    const parsed = JSON.parse(raw) as SlideDefinition[];
    if (!Array.isArray(parsed) || parsed.length !== INITIAL_PRESENTATION_SLIDES.length) {
      return INITIAL_PRESENTATION_SLIDES;
    }
    return parsed;
  } catch {
    return INITIAL_PRESENTATION_SLIDES;
  }
}

export function PresentationPage() {
  const [slides, setSlides] = useState<SlideDefinition[]>(loadPersistedSlides);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [viewMode, setViewMode] = useState<'stage' | 'grid'>('stage');
  const [showNotes, setShowNotes] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const stageContainerRef = useRef<HTMLDivElement | null>(null);

  const [liveHealth, setLiveHealth] = useState<{
    geminiModel?: string;
    geminiConnected?: boolean;
    sarvamConnected?: boolean;
    firestoreConnected?: boolean;
  }>({});

  // Fetch real live system telemetry for Slides 05, 12, and 17
  useEffect(() => {
    let cancelled = false;
    fetch('/api/health')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data || cancelled) return;
        const integrations = Array.isArray(data.integrations) ? data.integrations : [];
        const gemini = integrations.find((i: { id: string }) => i.id === 'gemini_orchestrator');
        const sarvam = integrations.find((i: { id: string }) => i.id === 'sarvam_voice');
        const fs = integrations.find((i: { id: string }) => i.id === 'firebase_persistence');
        setLiveHealth({
          geminiModel: data.geminiModel,
          geminiConnected: gemini?.status === 'connected',
          sarvamConnected: sarvam?.status === 'connected',
          firestoreConnected: fs?.status === 'connected',
        });
      })
      .catch(() => {
        // Leave fallback labels untouched if health endpoint unreachable
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Persist inline edits cleanly
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(slides));
    } catch {
      // Ignore storage quota errors
    }
  }, [slides]);

  const activeSlide = slides[currentIndex] || slides[0];

  const goNext = useCallback(() => {
    setCurrentIndex((idx) => Math.min(slides.length - 1, idx + 1));
  }, [slides.length]);

  const goPrev = useCallback(() => {
    setCurrentIndex((idx) => Math.max(0, idx - 1));
  }, []);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        await (stageContainerRef.current || document.documentElement).requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      setIsFullscreen((v) => !v);
    }
  }, []);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Keyboard Keynote Navigation (disabled while typing inside inputs/textareas)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      ) {
        return;
      }
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === 'PageDown' || e.key === ' ') {
        e.preventDefault();
        goNext();
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp' || e.key === 'PageUp') {
        e.preventDefault();
        goPrev();
      } else if (e.key.toLowerCase() === 'g') {
        setViewMode((m) => (m === 'stage' ? 'grid' : 'stage'));
      } else if (e.key.toLowerCase() === 'n') {
        setShowNotes((v) => !v);
      } else if (e.key.toLowerCase() === 'e') {
        setIsEditing((v) => !v);
      } else if (e.key.toLowerCase() === 'f') {
        void toggleFullscreen();
      } else if (e.key === 'Escape' && viewMode === 'grid') {
        setViewMode('stage');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [goNext, goPrev, toggleFullscreen, viewMode]);

  const handleUpdateSlide = (patch: Partial<SlideDefinition>) => {
    setSlides((prev) =>
      prev.map((s, idx) => (idx === currentIndex ? { ...s, ...patch } : s))
    );
  };

  const resetDeck = () => {
    localStorage.removeItem(STORAGE_KEY);
    setSlides(INITIAL_PRESENTATION_SLIDES);
    setIsEditing(false);
  };

  return (
    <div
      ref={stageContainerRef}
      className="min-h-screen bg-[#07100D] text-[#F3F0E7] flex flex-col select-none"
    >
      {/* Top Presentation Studio Control Bar */}
      <header className="no-print border-b border-[#C5AB7C]/18 bg-[#0B1814]/90 backdrop-blur-md px-5 py-2.5 flex items-center justify-between gap-4 z-40">
        <div className="flex items-center gap-4 min-w-0">
          <Link
            to="/"
            className="glass-btn-dark inline-flex items-center gap-1.5 px-3 py-1.5 text-xs whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-[#C5AB7C]" />
            <span>Back to App</span>
          </Link>
          <div className="hidden md:flex items-center gap-2.5 text-xs font-mono truncate">
            <span className="font-display text-lg text-[#F3F0E7]">AURA Care AI</span>
            <span className="text-[#C5AB7C]">·</span>
            <span className="text-[#B8C9B5] text-[11px] truncate">
              {activeSlide.number} / {slides.length} — {activeSlide.sectionLabel}
            </span>
          </div>
        </div>

        {/* Center Slide Stepper */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={goPrev}
            disabled={currentIndex === 0}
            className="glass-btn-dark p-1.5"
            aria-label="Previous Slide"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="font-mono text-xs tabular-nums px-2 text-[#C5AB7C]">
            {activeSlide.number} / {String(slides.length).padStart(2, '0')}
          </span>
          <button
            type="button"
            onClick={goNext}
            disabled={currentIndex === slides.length - 1}
            className="glass-btn-dark p-1.5"
            aria-label="Next Slide"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* Right Studio Mode Controls */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setViewMode((m) => (m === 'stage' ? 'grid' : 'stage'))}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs whitespace-nowrap ${
              viewMode === 'grid' ? 'glass-btn-sage text-[#0B1814] font-semibold' : 'glass-btn-dark'
            }`}
          >
            <Grid className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{viewMode === 'grid' ? 'Stage' : 'All 20'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowNotes((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs whitespace-nowrap ${
              showNotes ? 'glass-btn-sage text-[#0B1814] font-semibold' : 'glass-btn-dark'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">Notes</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setViewMode('stage');
              setIsEditing((v) => !v);
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs whitespace-nowrap ${
              isEditing ? 'glass-btn-primary' : 'glass-btn-dark'
            }`}
          >
            <Edit3 className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">{isEditing ? 'Done Editing' : 'Edit Copy'}</span>
          </button>

          {isEditing ? (
            <button
              type="button"
              onClick={resetDeck}
              className="glass-btn-dark p-1.5"
              title="Reset slides & speaker notes to default"
            >
              <RotateCcw className="w-3.5 h-3.5 text-[#C5AB7C]" />
            </button>
          ) : null}

          <button
            type="button"
            onClick={() => window.print()}
            className="glass-btn-dark inline-flex items-center gap-1.5 px-3 py-1.5 text-xs whitespace-nowrap"
            title="Export 16:9 PDF via browser print dialog"
          >
            <Printer className="w-3.5 h-3.5 text-[#C5AB7C]" />
            <span className="hidden xl:inline">Export PDF</span>
          </button>

          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            className="glass-btn-primary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium whitespace-nowrap"
          >
            {isFullscreen ? (
              <Minimize2 className="w-3.5 h-3.5" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" />
            )}
            <span>{isFullscreen ? 'Exit' : 'Present'}</span>
          </button>
        </div>
      </header>

      {/* Interactive Main Canvas OR 20-Slide Contact Sheet Grid */}
      {viewMode === 'grid' ? (
        <main className="no-print flex-1 overflow-y-auto p-6 lg:p-10">
          <div className="max-w-7xl mx-auto">
            <div className="flex items-end justify-between border-b border-[#C5AB7C]/20 pb-4 mb-6">
              <div>
                <p className="font-mono text-[10px] tracking-[0.2em] text-[#C5AB7C] uppercase">
                  CONTACT SHEET · 20 SLIDES
                </p>
                <h1 className="font-display text-3xl text-[#F3F0E7] mt-1">
                  CodeRed &apos;26 Presentation Sequence
                </h1>
              </div>
              <span className="font-mono text-xs text-[#B8C9B5]">
                Click any slide to jump to 16:9 stage
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {slides.map((s, idx) => {
                const selected = idx === currentIndex;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      setCurrentIndex(idx);
                      setViewMode('stage');
                    }}
                    className={`group text-left border transition-all duration-150 overflow-hidden flex flex-col justify-between p-4 aspect-[16/9] ${
                      s.theme === 'ivory'
                        ? 'bg-[#F3F0E7] text-[#232725]'
                        : s.theme === 'forest'
                        ? 'bg-[#123D30] text-[#F3F0E7]'
                        : 'bg-[#0B1814] text-[#F3F0E7]'
                    } ${
                      selected
                        ? 'ring-2 ring-[#C5AB7C] border-[#C5AB7C]'
                        : 'border-[#C5AB7C]/25 hover:border-[#C5AB7C]'
                    }`}
                  >
                    <div className="flex items-center justify-between font-mono text-[9.5px] opacity-80 w-full">
                      <span className="truncate pr-2">{s.sectionLabel}</span>
                      <span className="text-[#C5AB7C] tabular-nums">{s.number}</span>
                    </div>
                    <div className="font-display text-xl leading-tight line-clamp-2">
                      {s.headline}
                    </div>
                    <div className="font-mono text-[9px] opacity-60 flex items-center justify-between w-full">
                      <span>{s.theme.toUpperCase()}</span>
                      <span>{s.timingHint}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </main>
      ) : (
        <main className="no-print flex-1 flex flex-col items-center justify-center px-4 py-4 min-h-0 overflow-hidden">
          {/* Strict 16:9 Responsive Keynote Stage */}
          <div className="w-full max-w-[1260px] aspect-[16/9] max-h-[calc(100vh-12rem)] shadow-[0_36px_90px_-20px_rgba(0,0,0,0.85)] border border-[#C5AB7C]/25 relative overflow-hidden">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeSlide.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                className="w-full h-full"
              >
                <SlideRenderer
                  slide={activeSlide}
                  isEditing={isEditing}
                  onUpdateSlide={handleUpdateSlide}
                  liveHealth={liveHealth}
                />
              </motion.div>
            </AnimatePresence>
          </div>

          {/* Minimal 20-dot Editorial Progress Strip */}
          <div className="mt-3 flex items-center gap-1.5">
            {slides.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setCurrentIndex(idx)}
                title={`Slide ${s.number}: ${s.headline}`}
                className={`h-1.5 transition-all duration-150 ${
                  idx === currentIndex
                    ? 'w-7 bg-[#C5AB7C]'
                    : 'w-2 bg-[#B8C9B5]/30 hover:bg-[#B8C9B5]/65'
                }`}
              />
            ))}
          </div>
        </main>
      )}

      {/* Collapsible Speaker Notes Drawer */}
      {!isFullscreen && showNotes && viewMode === 'stage' ? (
        <section className="no-print border-t border-[#C5AB7C]/20 bg-[#0B1814] px-6 py-3">
          <div className="max-w-[1260px] mx-auto grid grid-cols-12 gap-6 items-start">
            <div className="col-span-3 font-mono text-[10px] space-y-1 text-[#B8C9B5]">
              <div className="text-[#C5AB7C] uppercase tracking-wider">
                SPEAKER NOTES · SLIDE {activeSlide.number}
              </div>
              <div>Pacing: {activeSlide.timingHint} min</div>
              <div className="opacity-70">Keys: ←/→ navigate · G grid · N notes · E edit · F present</div>
            </div>
            <div className="col-span-9">
              {isEditing ? (
                <textarea
                  value={activeSlide.speakerNotes}
                  onChange={(e) => handleUpdateSlide({ speakerNotes: e.target.value })}
                  rows={2}
                  className="w-full bg-[#07100D] border border-[#C5AB7C]/45 px-3 py-2 text-xs text-[#F3F0E7] leading-relaxed focus:outline-none"
                />
              ) : (
                <p className="text-xs text-[#F3F0E7]/85 leading-relaxed select-text">
                  {activeSlide.speakerNotes}
                </p>
              )}
            </div>
          </div>
        </section>
      ) : null}

      {/* Hidden Print-Ready All-20-Slides Export Stack (16:9 Landscape Pages) */}
      <div className="hidden print-deck-only">
        {slides.map((s) => (
          <div key={s.id} className="print-slide-page">
            <SlideRenderer
              slide={s}
              isEditing={false}
              onUpdateSlide={() => {}}
              liveHealth={liveHealth}
              printMode
            />
          </div>
        ))}
      </div>
    </div>
  );
}
