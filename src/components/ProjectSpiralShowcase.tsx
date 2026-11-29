'use client';

import type { KeyboardEvent, PointerEvent } from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Hand,
  Lock,
  Pause,
  Play,
} from 'lucide-react';
import type { ProjectItem } from '@/data/portfolio';
import { formatLiveHost } from '@/lib/portfolioLogic';
import {
  buildSpiralSlots,
  computeHelixCardPose,
  computeScrollRunwayProgress,
  computeShortestScrollTarget,
  formatEditorialIndex,
  getActiveProjectIndex,
  getActiveSlotIndex,
  wrapSignedDelta,
} from '@/lib/spiralShowcase';
import { SpiralLiveCard } from '@/components/SpiralLiveCard';
import { LiveSiteFrame } from '@/components/LiveSiteFrame';

type ViewMode = 'spiral' | 'list';

interface ProjectSpiralShowcaseProps {
  projects: readonly ProjectItem[];
  sectionIndex?: string;
  heading?: string;
  yearRange?: string;
  totalProjectsCount?: number;
  showAllProjectsLink?: boolean;
  enableScrollRunway?: boolean;
  initialMode?: ViewMode;
  onModeChange?: (mode: ViewMode) => void;
  showModeToggle?: boolean;
}

export function ProjectSpiralShowcase({
  projects,
  sectionIndex = '01',
  heading = 'Selected Works',
  yearRange = '2025 — 2026',
  totalProjectsCount,
  showAllProjectsLink = false,
  enableScrollRunway = true,
  initialMode = 'spiral',
  onModeChange,
  showModeToggle = true,
}: ProjectSpiralShowcaseProps) {
  const router = useRouter();
  const sectionRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);

  const [viewMode, setViewMode] = useState<ViewMode>(initialMode);
  const [stageSize, setStageSize] = useState<{ width: number; height: number }>({
    width: 1440,
    height: 820,
  });
  const [activeProjectIdx, setActiveProjectIdx] = useState(0);
  const [activeSlotIdx, setActiveSlotIdx] = useState(0);
  const [isAutoLoop, setIsAutoLoop] = useState(true);
  const [isInteractive, setIsInteractive] = useState(false);
  const [stageInView, setStageInView] = useState(true);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  // Build balanced 6-slot helical ring (each of the 6 live URLs mounts once—zero duplicate iframes!)
  const liveProjects = useMemo(
    () => projects.filter((p) => Boolean(p.liveUrl && /^https?:\/\//i.test(p.liveUrl.trim()))),
    [projects]
  );
  const slots = useMemo(() => buildSpiralSlots(projects, 6), [projects]);

  // DOM refs for 60fps imperative 3D compositor-only updates (zero React re-renders or layout mutations)
  const cardElRefs = useRef<Array<HTMLDivElement | null>>([]);
  const glareElRefs = useRef<Array<HTMLDivElement | null>>([]);
  const veilElRefs = useRef<Array<HTMLDivElement | null>>([]);
  const lastRenderedPosRef = useRef<number>(Number.NaN);

  // Continuous physics/scroll refs
  const currentPosRef = useRef(0);
  const targetPosRef = useRef(0);
  const manualOffsetRef = useRef(0);
  const scrollOffsetRef = useRef(0);
  const dragStateRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    startManual: number;
    moved: boolean;
    lastX: number;
    lastY: number;
    velocity: number;
  }>({
    active: false,
    startX: 0,
    startY: 0,
    startManual: 0,
    moved: false,
    lastX: 0,
    lastY: 0,
    velocity: 0,
  });

  const isHoveringStageRef = useRef(false);
  const pauseAutoUntilRef = useRef(0);
  const isAutoLoopRef = useRef(isAutoLoop);
  const isInteractiveRef = useRef(isInteractive);
  const reducedMotionRef = useRef(prefersReducedMotion);
  const stageSizeRef = useRef(stageSize);
  const lastActiveProjectRef = useRef(0);
  const lastActiveSlotRef = useRef(0);

  // Give visitors a brief 1.2s calm frame on initial entry before gentle ambient drift starts
  useEffect(() => {
    pauseAutoUntilRef.current = performance.now() + 1200;
  }, []);

  useEffect(() => {
    isAutoLoopRef.current = isAutoLoop;
  }, [isAutoLoop]);

  useEffect(() => {
    isInteractiveRef.current = isInteractive;
  }, [isInteractive]);

  useEffect(() => {
    reducedMotionRef.current = prefersReducedMotion;
  }, [prefersReducedMotion]);

  useEffect(() => {
    stageSizeRef.current = stageSize;
    // Force a clean re-apply when stage dimensions change
    lastRenderedPosRef.current = Number.NaN;
  }, [stageSize]);

  // Sync external initialMode changes if parent controls it
  useEffect(() => {
    setViewMode(initialMode);
  }, [initialMode]);

  // Respect prefers-reduced-motion
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReducedMotion(mq.matches);
    const handler = (event: MediaQueryListEvent) => setPrefersReducedMotion(event.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  // Observe stage dimensions for responsive 3D helix geometry
  useEffect(() => {
    const node = stageRef.current;
    if (!node) return;

    const measure = () => {
      const rect = node.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setStageSize((prev) => {
          const w = Math.round(rect.width);
          const h = Math.round(rect.height);
          if (prev.width === w && prev.height === h) return prev;
          return { width: w, height: h };
        });
      }
    };

    measure();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', measure);
      return () => window.removeEventListener('resize', measure);
    }

    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [viewMode]);

  // Pause rAF loop when section is far off-screen to preserve CPU/battery
  useEffect(() => {
    const node = sectionRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        setStageInView(entries.some((entry) => entry.isIntersecting));
      },
      { rootMargin: '250px 0px' }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  // Sticky scroll runway listener: natural vertical scroll winds smoothly through the 3D loop
  useEffect(() => {
    if (!enableScrollRunway || viewMode !== 'spiral' || liveProjects.length === 0) {
      scrollOffsetRef.current = 0;
      return;
    }

    const updateFromScroll = () => {
      const sec = sectionRef.current;
      if (!sec) return;
      const rect = sec.getBoundingClientRect();
      const progress = computeScrollRunwayProgress(rect.top, rect.height, window.innerHeight);
      scrollOffsetRef.current = progress * Math.max(liveProjects.length, 6) * 1.08;
      targetPosRef.current = manualOffsetRef.current + scrollOffsetRef.current;
    };

    updateFromScroll();
    window.addEventListener('scroll', updateFromScroll, { passive: true });
    window.addEventListener('resize', updateFromScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', updateFromScroll);
      window.removeEventListener('resize', updateFromScroll);
    };
  }, [enableScrollRunway, viewMode, liveProjects.length]);

  // Apply GPU-pure compositor properties (transform, opacity, zIndex, veil) directly to DOM nodes
  const applyPosesToDom = useCallback(
    (pos: number) => {
      const total = slots.length;
      if (total === 0) return;
      if (Math.abs(pos - lastRenderedPosRef.current) < 0.00025) return;
      lastRenderedPosRef.current = pos;

      const { width, height } = stageSizeRef.current;

      for (let i = 0; i < total; i += 1) {
        const el = cardElRefs.current[i];
        if (!el) continue;

        const delta = wrapSignedDelta(i - pos, total);
        const pose = computeHelixCardPose(delta, width, height, total);

        el.style.transform = `translate3d(${pose.x}px, ${pose.y}px, ${pose.z}px) rotateY(${pose.rotateY}deg) rotateX(${pose.rotateX}deg) rotateZ(${pose.rotateZ}deg) scale(${pose.scale})`;
        el.style.opacity = String(pose.opacity);
        el.style.zIndex = String(pose.zIndex);
        el.style.visibility = pose.isVisible ? 'visible' : 'hidden';

        const veil = veilElRefs.current[i];
        if (veil) {
          veil.style.opacity = String(pose.veilOpacity);
        }

        const glare = glareElRefs.current[i];
        if (glare) {
          glare.style.opacity = String(pose.glareOpacity);
          glare.style.background =
            pose.glareDirection === 'left'
              ? 'linear-gradient(105deg, rgba(255,255,255,0.5) 0%, rgba(255,255,255,0.06) 38%, rgba(0,0,0,0.14) 100%)'
              : 'linear-gradient(255deg, rgba(255,255,255,0.5) 0%, rgba(255,255,255,0.06) 38%, rgba(0,0,0,0.14) 100%)';
        }
      }

      const nextSlot = getActiveSlotIndex(pos, total);
      const nextProject = getActiveProjectIndex(pos, liveProjects.length);

      if (nextSlot !== lastActiveSlotRef.current) {
        lastActiveSlotRef.current = nextSlot;
        setActiveSlotIdx(nextSlot);
      }
      if (nextProject !== lastActiveProjectRef.current) {
        lastActiveProjectRef.current = nextProject;
        setActiveProjectIdx(nextProject);
        if (isInteractiveRef.current) {
          setIsInteractive(false);
        }
      }
    },
    [slots.length, liveProjects.length]
  );

  // Main 60fps requestAnimationFrame smooth spring & continuous auto-loop engine
  useEffect(() => {
    if (viewMode !== 'spiral' || slots.length === 0 || !stageInView) {
      return;
    }

    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const canAutoDrift =
        isAutoLoopRef.current &&
        !reducedMotionRef.current &&
        !isInteractiveRef.current &&
        !dragStateRef.current.active &&
        !isHoveringStageRef.current &&
        now >= pauseAutoUntilRef.current;

      if (canAutoDrift) {
        manualOffsetRef.current += dt * 0.18;
      }

      targetPosRef.current = manualOffsetRef.current + scrollOffsetRef.current;

      const diff = targetPosRef.current - currentPosRef.current;
      if (reducedMotionRef.current || Math.abs(diff) < 0.0002) {
        currentPosRef.current = targetPosRef.current;
      } else {
        const alpha = 1 - Math.exp(-dt * 8.2);
        currentPosRef.current += diff * alpha;
      }

      applyPosesToDom(currentPosRef.current);
      rafId = window.requestAnimationFrame(tick);
    };

    lastRenderedPosRef.current = Number.NaN;
    applyPosesToDom(currentPosRef.current);
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [viewMode, slots.length, stageInView, applyPosesToDom]);

  // Toggle continuous auto-loop and snap cleanly to nearest level card when pausing
  const toggleAutoLoop = useCallback(() => {
    setIsAutoLoop((prev) => {
      const next = !prev;
      if (!next) {
        const snapped = Math.round(targetPosRef.current);
        manualOffsetRef.current = snapped - scrollOffsetRef.current;
        targetPosRef.current = snapped;
      }
      return next;
    });
  }, []);

  // Step forward or backward by 1 card in the infinite loop
  const stepSpiral = useCallback((direction: 1 | -1) => {
    setIsInteractive(false);
    pauseAutoUntilRef.current = performance.now() + 4500;
    const snappedCurrent = Math.round(targetPosRef.current);
    const desiredTotal = snappedCurrent + direction;
    manualOffsetRef.current = desiredTotal - scrollOffsetRef.current;
    targetPosRef.current = desiredTotal;
  }, []);

  // Orbit shortest angular path to bring a clicked card to front-center
  const handleSelectCard = useCallback(
    (slotIndex: number) => {
      if (dragStateRef.current.moved) return;
      setIsInteractive(false);
      pauseAutoUntilRef.current = performance.now() + 5000;
      const desiredTotal = computeShortestScrollTarget(
        currentPosRef.current,
        slotIndex,
        slots.length
      );
      manualOffsetRef.current = desiredTotal - scrollOffsetRef.current;
      targetPosRef.current = desiredTotal;
    },
    [slots.length]
  );

  const handleOpenCaseStudy = useCallback(
    (slug: string) => {
      if (dragStateRef.current.moved) return;
      router.push(`/work/${slug}`);
    },
    [router]
  );

  // Pointer drag / touch swipe for fluid looping interaction
  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (isInteractive) return;
    // Do not hijack drags starting on interactive controls/links
    const target = event.target as HTMLElement | null;
    if (target?.closest('a, button[data-spiral-control="true"]')) {
      return;
    }

    dragStateRef.current = {
      active: true,
      startX: event.clientX,
      startY: event.clientY,
      startManual: manualOffsetRef.current,
      moved: false,
      lastX: event.clientX,
      lastY: event.clientY,
      velocity: 0,
    };
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    if (!drag.active || isInteractive) return;

    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (!drag.moved && Math.hypot(dx, dy) > 8) {
      drag.moved = true;
    }

    if (drag.moved) {
      // Combine vertical & horizontal drag smoothly for intuitive orbital spinning
      const stepDx = event.clientX - drag.lastX;
      const stepDy = event.clientY - drag.lastY;
      const deltaUnits = -(stepDy * 0.0052 + stepDx * 0.0046);
      manualOffsetRef.current += deltaUnits;
      drag.velocity = deltaUnits;
      targetPosRef.current = manualOffsetRef.current + scrollOffsetRef.current;
    }

    drag.lastX = event.clientX;
    drag.lastY = event.clientY;
  };

  const handlePointerUpOrCancel = () => {
    const drag = dragStateRef.current;
    if (!drag.active) return;

    const wasDragged = drag.moved;
    drag.active = false;

    if (wasDragged) {
      pauseAutoUntilRef.current = performance.now() + 4200;
      // Add subtle inertia & settle softly onto nearest card
      const projected = manualOffsetRef.current + scrollOffsetRef.current + drag.velocity * 5.5;
      const snapped = Math.round(projected);
      manualOffsetRef.current = snapped - scrollOffsetRef.current;
      targetPosRef.current = snapped;

      // Clear moved flag on next tick so subsequent clicks work cleanly
      window.setTimeout(() => {
        dragStateRef.current.moved = false;
      }, 40);
    }
  };

  // Horizontal trackpad wheel / shift-wheel spins the infinite spiral directly without trapping vertical scroll
  const handleWheel = (event: React.WheelEvent<HTMLDivElement>) => {
    if (isInteractive || viewMode !== 'spiral') return;
    const useHorizontal = Math.abs(event.deltaX) > Math.abs(event.deltaY) * 0.9;
    if (useHorizontal || event.shiftKey) {
      const raw = useHorizontal ? event.deltaX : event.deltaY;
      manualOffsetRef.current += raw * 0.0032;
      targetPosRef.current = manualOffsetRef.current + scrollOffsetRef.current;
      pauseAutoUntilRef.current = performance.now() + 3500;
    }
  };

  // Keyboard navigation on stage
  const handleStageKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape' && isInteractive) {
      setIsInteractive(false);
      return;
    }
    if (isInteractive) return;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      event.preventDefault();
      stepSpiral(1);
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      event.preventDefault();
      stepSpiral(-1);
    }
  };

  const handleModeSwitch = (nextMode: ViewMode) => {
    setIsInteractive(false);
    setViewMode(nextMode);
    onModeChange?.(nextMode);
  };

  const activeProject = liveProjects[activeProjectIdx] ?? liveProjects[0];
  const displayTotalCount = totalProjectsCount ?? projects.length;

  // Empty fallback if no projects have live URLs (e.g., filtered to Desktop/Mobile on /work)
  if (liveProjects.length === 0) {
    return (
      <section
        aria-label="Live projects 3D showcase"
        className="rounded-2xl border border-[#EAEAEA] dark:border-[#222220] px-8 py-16 text-center space-y-3"
      >
        <p className="text-[11px] font-mono text-[#666666] dark:text-[#9A9A96]">
          3D Live Showcase
        </p>
        <h2 className="font-display text-2xl font-bold uppercase text-[#1A1A1A] dark:text-[#F0F0EE]">
          No live web deployments in this filter
        </h2>
        <p className="mx-auto max-w-[52ch] text-[13px] text-[#666666] dark:text-[#9A9A96]">
          The 3D spiral renders live interactive websites directly from their deployed URLs. Switch
          to List view to inspect desktop and mobile engineering case studies.
        </p>
        {showModeToggle && (
          <button
            type="button"
            onClick={() => handleModeSwitch('list')}
            className="inline-flex h-10 items-center gap-2 rounded-full bg-[#1A1A1A] dark:bg-[#F0F0EE] px-5 text-[12px] font-medium text-white dark:text-[#0A0A0A] hover:opacity-85 transition-opacity cursor-pointer"
          >
            <span>Switch to List View</span>
          </button>
        )}
      </section>
    );
  }

  return (
    <section
      ref={sectionRef}
      id="selected-works"
      aria-label={`${heading} — 3D live website showcase`}
      data-testid="project-spiral-showcase"
      data-view-mode={viewMode}
      data-active-project={activeProject?.slug ?? ''}
      className={`relative border-t border-[#EAEAEA] dark:border-[#222220] bg-white dark:bg-[#0A0A0A] ${
        viewMode === 'spiral' && enableScrollRunway
          ? 'min-h-[100svh] md:h-[265vh]'
          : 'min-h-0'
      }`}
    >
      {/* 3D Spiral Stage — kept mounted (visually hidden when in List mode) so toggling Spiral ↔ List is instant with zero iframe reloads */}
      <div
        ref={stageRef}
        tabIndex={viewMode === 'spiral' ? 0 : -1}
        aria-hidden={viewMode !== 'spiral'}
        onKeyDown={handleStageKeyDown}
        onMouseEnter={() => {
          isHoveringStageRef.current = true;
          if (!dragStateRef.current.active && !isInteractiveRef.current) {
            const snapped = Math.round(targetPosRef.current);
            manualOffsetRef.current = snapped - scrollOffsetRef.current;
            targetPosRef.current = snapped;
          }
        }}
        onMouseLeave={() => {
          isHoveringStageRef.current = false;
          handlePointerUpOrCancel();
        }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUpOrCancel}
        onPointerCancel={handlePointerUpOrCancel}
        onWheel={handleWheel}
        className={`${viewMode === 'spiral' ? 'block' : 'hidden'} ${
          enableScrollRunway
            ? 'sticky top-0 h-[100svh] min-h-[640px]'
            : 'relative h-[76svh] min-h-[580px] max-h-[820px] rounded-2xl border border-[#EAEAEA] dark:border-[#222220]'
        } w-full overflow-hidden select-none outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1A1A1A]/30 dark:focus-visible:ring-[#F0F0EE]/30 ${
          isInteractive ? 'cursor-default' : 'cursor-grab active:cursor-grabbing'
        }`}
      >
        {/* Architectural 76px Radial-Masked Grid Background (matching reference aesthetic) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-70 dark:opacity-55 [mask-image:radial-gradient(72%_72%_at_50%_50%,black_30%,transparent_100%)]"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(161,161,170,0.22) 1px, transparent 1px), linear-gradient(to bottom, rgba(161,161,170,0.22) 1px, transparent 1px)',
            backgroundSize: '76px 76px',
          }}
        />

        {/* Top Editorial Overlay Bar inside 3D Stage */}
        <div
          className={`pointer-events-none absolute inset-x-0 z-40 mx-auto flex max-w-[1200px] items-center justify-between gap-4 px-5 md:px-10 ${
            enableScrollRunway ? 'top-[68px] md:top-[84px]' : 'top-5 md:top-6'
          }`}
        >
            {/* Left Editorial Kicker */}
            <div className="pointer-events-auto hidden sm:flex items-center gap-2 text-[11px] font-mono tracking-[0.12em] text-[#666666] dark:text-[#9A9A96]">
              <span>
                {sectionIndex}. {heading}
              </span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{yearRange}</span>
            </div>

            {/* Center Segmented Mode Toggle (Spiral | List) */}
            {showModeToggle && (
              <div
                role="tablist"
                aria-label="Portfolio showcase view mode"
                className="pointer-events-auto mx-auto sm:mx-0 sm:absolute sm:left-1/2 sm:-translate-x-1/2 inline-flex items-center rounded-full border border-black/[0.1] dark:border-white/[0.12] bg-white/92 dark:bg-[#141413]/92 p-1 backdrop-blur-xl shadow-[0_8px_24px_rgba(0,0,0,0.06)] dark:shadow-[0_10px_28px_rgba(0,0,0,0.5)]"
              >
                <button
                  type="button"
                  role="tab"
                  data-spiral-control="true"
                  aria-selected={viewMode === 'spiral'}
                  onClick={() => handleModeSwitch('spiral')}
                  className="inline-flex h-8 items-center justify-center rounded-full bg-[#1A1A1A] dark:bg-[#F0F0EE] px-4 text-[12px] font-medium text-white dark:text-[#0A0A0A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Spiral
                </button>
                <button
                  type="button"
                  role="tab"
                  data-spiral-control="true"
                  aria-selected={false}
                  onClick={() => handleModeSwitch('list')}
                  className="inline-flex h-8 items-center justify-center rounded-full px-4 text-[12px] font-medium text-[#555553] dark:text-[#A3A39E] hover:text-[#1A1A1A] dark:hover:text-[#F0F0EE] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  List
                </button>
              </div>
            )}

            {/* Right Action Link */}
            <div className="pointer-events-auto hidden sm:flex items-center gap-4">
              {showAllProjectsLink ? (
                <Link
                  href="/work"
                  className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#1A1A1A] dark:text-[#F0F0EE] underline underline-offset-4 hover:opacity-65 transition-opacity whitespace-nowrap shrink-0"
                >
                  <span>All {displayTotalCount} projects</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              ) : (
                <span className="text-[11px] font-mono text-[#666666] dark:text-[#9A9A96] tabular-nums whitespace-nowrap">
                  {liveProjects.length} live sites
                </span>
              )}
            </div>
          </div>

          {/* 3D Perspective Helical Stage */}
          <div
            aria-label="3D looping spiral of live project websites"
            className="absolute inset-0 flex items-center justify-center"
            style={{
              perspective: '1380px',
              perspectiveOrigin: '50% 48%',
            }}
          >
            <div
              className="relative h-full w-full"
              style={{ transformStyle: 'preserve-3d' }}
            >
              {slots.map((slot) => {
                const initialDelta = wrapSignedDelta(slot.slotIndex, slots.length);
                const initialPose = computeHelixCardPose(
                  initialDelta,
                  stageSize.width,
                  stageSize.height,
                  slots.length
                );
                const isFront = slot.slotIndex === activeSlotIdx;
                // Mount front-facing 5 cards immediately, stagger rear ring cleanly
                const absInit = Math.abs(initialDelta);
                const mountDelayMs = absInit <= 2 ? 0 : Math.min(700, Math.round(absInit * 130));

                return (
                  <SpiralLiveCard
                    key={`${slot.project.id}-cycle-${slot.cycleIndex}`}
                    project={slot.project}
                    liveUrl={slot.liveUrl}
                    slotIndex={slot.slotIndex}
                    initialPose={initialPose}
                    isActiveFront={isFront}
                    isInteractive={isInteractive && isFront}
                    mountDelayMs={mountDelayMs}
                    shouldLoad={stageInView}
                    cardRef={(el) => {
                      cardElRefs.current[slot.slotIndex] = el;
                    }}
                    glareRef={(el) => {
                      glareElRefs.current[slot.slotIndex] = el;
                    }}
                    veilRef={(el) => {
                      veilElRefs.current[slot.slotIndex] = el;
                    }}
                    onSelectCard={handleSelectCard}
                    onOpenCaseStudy={handleOpenCaseStudy}
                  />
                );
              })}
            </div>
          </div>

          {/* Bottom Editorial HUD — Active Project Title + OPEN ↗ (Left) & Loop Controls (Right, safely clear of floating assistant) */}
          {activeProject && (
            <div
              className={`pointer-events-none absolute inset-x-0 bottom-0 z-40 mx-auto flex max-w-[1200px] flex-col gap-3 sm:flex-row sm:items-end sm:justify-between px-5 md:px-10 ${
                enableScrollRunway ? 'pb-20 md:pb-8 lg:pr-[210px]' : 'pb-5 md:pb-7'
              }`}
            >
              {/* Left: Editorial Index + Italic Title + Open Live CTA (inspired by reference bottom-left HUD) */}
              <div className="pointer-events-auto flex flex-col gap-1.5 min-w-0 max-w-[680px] rounded-2xl bg-white/82 dark:bg-[#0A0A0A]/82 px-4 py-3 backdrop-blur-md border border-black/[0.06] dark:border-white/[0.08] sm:border-transparent sm:bg-transparent sm:dark:bg-transparent sm:backdrop-blur-none sm:p-0">
                <div className="flex flex-wrap items-baseline gap-x-3.5 gap-y-1">
                  <span
                    data-testid="spiral-active-index"
                    className="font-mono text-[12px] font-semibold tracking-[0.14em] text-[#666666] dark:text-[#9A9A96] tabular-nums shrink-0"
                  >
                    {formatEditorialIndex(activeProjectIdx)}
                    <span className="opacity-45"> / {formatEditorialIndex(liveProjects.length - 1)}</span>
                  </span>

                  <h2
                    data-testid="spiral-active-title"
                    className="font-display text-[1.65rem] sm:text-[2.25rem] font-bold italic leading-none tracking-[-0.01em] text-[#111110] dark:text-[#F5F5F3]"
                  >
                    {activeProject.title}
                  </h2>

                  <a
                    href={activeProject.liveUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Open ${activeProject.title} live website in a new tab`}
                    className="inline-flex items-center gap-1 font-mono text-[11.5px] font-bold tracking-[0.14em] uppercase text-[#D9531E] dark:text-[#FB7A3C] hover:opacity-75 transition-opacity whitespace-nowrap shrink-0"
                  >
                    <span>OPEN</span>
                    <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                </div>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] text-[#666666] dark:text-[#9A9A96]">
                  <span className="font-mono truncate max-w-[220px] sm:max-w-none">
                    {formatLiveHost(activeProject.liveUrl ?? '')}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{activeProject.category}</span>
                  <span aria-hidden="true">·</span>
                  <Link
                    href={`/work/${activeProject.slug}`}
                    className="font-medium text-[#1A1A1A] dark:text-[#F0F0EE] underline underline-offset-4 hover:opacity-65 transition-opacity whitespace-nowrap"
                  >
                    Case Study
                  </Link>
                  <span aria-hidden="true">·</span>
                  <button
                    type="button"
                    data-spiral-control="true"
                    onClick={() => setIsInteractive((prev) => !prev)}
                    aria-pressed={isInteractive}
                    aria-label={
                      isInteractive
                        ? `Lock ${activeProject.title} live preview`
                        : `Interact directly with ${activeProject.title} live website`
                    }
                    className={`inline-flex items-center gap-1 font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      isInteractive
                        ? 'text-[#D9531E] dark:text-[#FB7A3C]'
                        : 'text-[#1A1A1A] dark:text-[#F0F0EE] hover:opacity-65'
                    }`}
                  >
                    {isInteractive ? (
                      <>
                        <Lock className="h-3 w-3" aria-hidden="true" />
                        <span>Done browsing</span>
                      </>
                    ) : (
                      <>
                        <Hand className="h-3 w-3" aria-hidden="true" />
                        <span>Interact live</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Right: Infinite Loop Navigation Controls */}
              <div className="pointer-events-auto flex items-center justify-between sm:justify-end gap-2.5 shrink-0">
                {/* Project Index Quick-Jump Indicators */}
                <div
                  role="group"
                  aria-label="Jump to live project"
                  className="hidden md:flex items-center gap-1.5 mr-2"
                >
                  {liveProjects.map((proj, idx) => {
                    const isCurrent = idx === activeProjectIdx;
                    return (
                      <button
                        key={proj.id}
                        type="button"
                        data-spiral-control="true"
                        onClick={() => handleSelectCard(idx)}
                        aria-label={`Focus ${proj.title}`}
                        aria-current={isCurrent ? 'true' : undefined}
                        className={`h-1.5 rounded-full transition-all duration-200 cursor-pointer ${
                          isCurrent
                            ? 'w-6 bg-[#1A1A1A] dark:bg-[#F0F0EE]'
                            : 'w-1.5 bg-black/20 dark:bg-white/25 hover:bg-black/45 dark:hover:bg-white/50'
                        }`}
                      />
                    );
                  })}
                </div>

                <div className="inline-flex items-center gap-1 rounded-full border border-black/[0.1] dark:border-white/[0.12] bg-white/92 dark:bg-[#141413]/92 p-1 backdrop-blur-xl shadow-[0_8px_24px_rgba(0,0,0,0.06)] dark:shadow-[0_10px_28px_rgba(0,0,0,0.5)]">
                  <button
                    type="button"
                    data-spiral-control="true"
                    onClick={() => stepSpiral(-1)}
                    aria-label="Previous live project"
                    className="inline-flex h-9 w-9 items-center justify-center rounded-full text-[#1A1A1A] dark:text-[#F0F0EE] hover:bg-black/[0.05] dark:hover:bg-white/[0.08] active:scale-95 transition-all cursor-pointer"
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    data-spiral-control="true"
                    onClick={toggleAutoLoop}
                    aria-pressed={isAutoLoop}
                    aria-label={isAutoLoop ? 'Pause continuous loop' : 'Resume continuous loop'}
                    title={isAutoLoop ? 'Pause auto-loop' : 'Play auto-loop'}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-full text-[#1A1A1A] dark:text-[#F0F0EE] hover:bg-black/[0.05] dark:hover:bg-white/[0.08] active:scale-95 transition-all cursor-pointer"
                  >
                    {isAutoLoop ? (
                      <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <Play className="h-3.5 w-3.5 translate-x-[0.5px]" aria-hidden="true" />
                    )}
                  </button>

                  <button
                    type="button"
                    data-spiral-control="true"
                    onClick={() => stepSpiral(1)}
                    aria-label="Next live project"
                    className="inline-flex h-9 w-9 items-center justify-center rounded-full text-[#1A1A1A] dark:text-[#F0F0EE] hover:bg-black/[0.05] dark:hover:bg-white/[0.08] active:scale-95 transition-all cursor-pointer"
                  >
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          )}
      </div>

      {/* Editorial List View (clean monochrome index with live previews) */}
      {viewMode === 'list' && (
        <div className="mx-auto max-w-[1200px] px-5 py-14 md:px-10 md:py-20">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between pb-10 border-b border-[#EAEAEA] dark:border-[#222220]">
            <div className="space-y-1.5">
              <p className="text-[11px] font-mono text-[#666666] dark:text-[#9A9A96]">
                {sectionIndex}. {heading} · {yearRange}
              </p>
              <h2 className="font-display text-[28px] sm:text-[34px] font-bold uppercase tracking-tight text-[#1A1A1A] dark:text-[#F0F0EE]">
                Live Web Deployments
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-4">
              {showModeToggle && (
                <div
                  role="tablist"
                  aria-label="Portfolio showcase view mode"
                  className="inline-flex items-center rounded-full border border-black/[0.1] dark:border-white/[0.12] bg-[#F6F6F5] dark:bg-[#141413] p-1"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={false}
                    onClick={() => handleModeSwitch('spiral')}
                    className="inline-flex h-8 items-center justify-center rounded-full px-4 text-[12px] font-medium text-[#555553] dark:text-[#A3A39E] hover:text-[#1A1A1A] dark:hover:text-[#F0F0EE] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Spiral
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={viewMode === 'list'}
                    onClick={() => handleModeSwitch('list')}
                    className="inline-flex h-8 items-center justify-center rounded-full bg-[#1A1A1A] dark:bg-[#F0F0EE] px-4 text-[12px] font-medium text-white dark:text-[#0A0A0A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    List
                  </button>
                </div>
              )}

              {showAllProjectsLink && (
                <Link
                  href="/work"
                  className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#1A1A1A] dark:text-[#F0F0EE] underline underline-offset-4 hover:opacity-65 transition-opacity whitespace-nowrap"
                >
                  <span>View all {displayTotalCount} projects</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              )}
            </div>
          </div>

          <ul className="divide-y divide-[#EAEAEA] dark:divide-[#222220]">
            {liveProjects.map((project, idx) => (
              <li
                key={project.id}
                className="group py-8 md:py-9 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-center transition-colors"
              >
                <div className="lg:col-span-7 flex flex-col gap-2.5">
                  <div className="flex items-center gap-3 text-[11.5px] text-[#666666] dark:text-[#9A9A96]">
                    <span className="font-mono font-semibold tabular-nums text-[#1A1A1A] dark:text-[#F0F0EE]">
                      {formatEditorialIndex(idx)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{project.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{project.year}</span>
                  </div>

                  <h3 className="font-display text-[26px] sm:text-[32px] font-bold uppercase tracking-tight leading-none text-[#1A1A1A] dark:text-[#F0F0EE] group-hover:translate-x-1.5 transition-transform duration-200">
                    <Link href={`/work/${project.slug}`} className="hover:opacity-75">
                      {project.title}
                    </Link>
                  </h3>

                  <p className="text-[13px] leading-[1.7] text-[#666666] dark:text-[#9A9A96] max-w-[58ch]">
                    {project.summary}
                  </p>

                  <p className="text-[11px] font-mono text-[#666666] dark:text-[#9A9A96]">
                    {project.technologies.join(' / ')}
                  </p>

                  <div className="pt-2 flex flex-wrap items-center gap-5 text-[12px]">
                    <Link
                      href={`/work/${project.slug}`}
                      className="inline-flex items-center gap-1 font-medium text-[#1A1A1A] dark:text-[#F0F0EE] underline underline-offset-4 hover:opacity-65 transition-opacity whitespace-nowrap"
                    >
                      <span>Case Study</span>
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>

                    {project.liveUrl && (
                      <a
                        href={project.liveUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-mono text-[11.5px] font-semibold uppercase tracking-[0.1em] text-[#D9531E] dark:text-[#FB7A3C] hover:opacity-75 transition-opacity whitespace-nowrap"
                      >
                        <span>Open Live</span>
                        <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </a>
                    )}
                  </div>
                </div>

                {project.liveUrl && (
                  <div className="lg:col-span-5">
                    <LiveSiteFrame
                      url={project.liveUrl}
                      title={project.title}
                      variant="card"
                      href={`/work/${project.slug}`}
                      aspectClass="aspect-[16/10]"
                    />
                  </div>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
