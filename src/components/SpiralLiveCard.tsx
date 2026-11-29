'use client';

import { useEffect, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import type { ProjectItem } from '@/data/portfolio';
import { computeIframePreviewMetrics, formatLiveHost } from '@/lib/portfolioLogic';
import type { HelixCardPose } from '@/lib/spiralShowcase';

interface SpiralLiveCardProps {
  project: ProjectItem;
  liveUrl: string;
  slotIndex: number;
  initialPose: HelixCardPose;
  isActiveFront: boolean;
  isInteractive: boolean;
  mountDelayMs: number;
  shouldLoad: boolean;
  cardRef: (el: HTMLDivElement | null) => void;
  glareRef: (el: HTMLDivElement | null) => void;
  veilRef: (el: HTMLDivElement | null) => void;
  onSelectCard: (slotIndex: number) => void;
  onOpenCaseStudy: (slug: string) => void;
}

export function SpiralLiveCard({
  project,
  liveUrl,
  slotIndex,
  initialPose,
  isActiveFront,
  isInteractive,
  mountDelayMs,
  shouldLoad,
  cardRef,
  glareRef,
  veilRef,
  onSelectCard,
  onOpenCaseStudy,
}: SpiralLiveCardProps) {
  const [iframeMounted, setIframeMounted] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);

  const host = formatLiveHost(liveUrl);
  const metrics = computeIframePreviewMetrics(
    initialPose.cardWidth,
    initialPose.cardHeight,
    1440
  );

  // Stagger iframe mounting so front-center cards paint immediately without contention
  useEffect(() => {
    if (!shouldLoad || iframeMounted) {
      return;
    }
    if (mountDelayMs <= 0) {
      setIframeMounted(true);
      return;
    }
    const timer = window.setTimeout(() => {
      setIframeMounted(true);
    }, mountDelayMs);
    return () => window.clearTimeout(timer);
  }, [shouldLoad, iframeMounted, mountDelayMs]);

  // Safety reveal in case a slow external subresource delays the iframe load event
  useEffect(() => {
    if (!iframeMounted || isLoaded) {
      return;
    }
    const timer = window.setTimeout(() => {
      setIsLoaded(true);
    }, 2600);
    return () => window.clearTimeout(timer);
  }, [iframeMounted, isLoaded]);

  const initialTransform = `translate3d(${initialPose.x}px, ${initialPose.y}px, ${initialPose.z}px) rotateY(${initialPose.rotateY}deg) rotateX(${initialPose.rotateX}deg) rotateZ(${initialPose.rotateZ}deg) scale(${initialPose.scale})`;

  const allowIframePointer = isActiveFront && isInteractive;

  return (
    <div
      ref={cardRef}
      data-testid={`spiral-card-${slotIndex}`}
      data-project-slug={project.slug}
      data-is-front={isActiveFront ? 'true' : 'false'}
      style={{
        width: `${initialPose.cardWidth}px`,
        height: `${initialPose.cardHeight}px`,
        marginLeft: `${-initialPose.cardWidth / 2}px`,
        marginTop: `${-initialPose.cardHeight / 2}px`,
        transform: initialTransform,
        opacity: initialPose.opacity,
        zIndex: initialPose.zIndex,
        visibility: initialPose.isVisible ? 'visible' : 'hidden',
        willChange: 'transform, opacity',
      }}
      className={`group/card absolute left-1/2 top-1/2 rounded-2xl overflow-hidden bg-[#F5F5F3] dark:bg-[#141413] transition-shadow duration-300 ${
        isActiveFront
          ? 'ring-1 ring-black/[0.14] dark:ring-white/[0.18] shadow-[0_28px_72px_-16px_rgba(0,0,0,0.22),0_10px_28px_-10px_rgba(0,0,0,0.12)] dark:shadow-[0_28px_72px_-16px_rgba(0,0,0,0.75),0_10px_28px_-10px_rgba(0,0,0,0.55)]'
          : 'ring-1 ring-black/[0.08] dark:ring-white/[0.1] shadow-[0_18px_46px_-18px_rgba(0,0,0,0.16)] dark:shadow-[0_18px_46px_-18px_rgba(0,0,0,0.6)]'
      }`}
    >
      {/* Full-Bleed Scaled Live Website Viewport */}
      <div className="relative h-full w-full overflow-hidden bg-[#FAFAFA] dark:bg-[#10100F]">
        {/* Architectural Editorial Veil while Live URL Loads */}
        <div
          aria-hidden={isLoaded}
          className={`absolute inset-0 z-10 flex flex-col justify-between p-5 bg-[#F4F4F2] dark:bg-[#151514] transition-opacity duration-500 ${
            isLoaded ? 'opacity-0 pointer-events-none' : 'opacity-100'
          }`}
        >
          <div className="flex items-center justify-between text-[10px] font-mono text-[#666666] dark:text-[#9A9A96]">
            <span>{project.category}</span>
            <span className="tabular-nums">{project.year}</span>
          </div>
          <div className="space-y-1">
            <p className="font-display text-2xl font-bold uppercase tracking-tight text-[#1A1A1A] dark:text-[#F0F0EE]">
              {project.title}
            </p>
            <p className="font-mono text-[11px] text-[#666666] dark:text-[#9A9A96] truncate">
              {host}
            </p>
          </div>
        </div>

        {/* Real Live URL Website Iframe */}
        {iframeMounted && (
          <iframe
            src={liveUrl}
            title={`${project.title} live website`}
            loading="eager"
            referrerPolicy="no-referrer"
            sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox"
            onLoad={() => setIsLoaded(true)}
            style={{
              width: `${metrics.iframeWidth}px`,
              height: `${metrics.iframeHeight}px`,
              transform: `scale(${metrics.scale})`,
              transformOrigin: 'top left',
            }}
            className={`absolute left-0 top-0 border-0 bg-white transition-opacity duration-500 ${
              isLoaded ? 'opacity-100' : 'opacity-0'
            } ${allowIframePointer ? 'pointer-events-auto' : 'pointer-events-none'}`}
          />
        )}

        {/* GPU-Pure Atmospheric Depth Veil (replaces costly per-frame blur repaints on rear cards) */}
        <div
          ref={veilRef}
          aria-hidden="true"
          style={{ opacity: initialPose.veilOpacity }}
          className="pointer-events-none absolute inset-0 z-20 bg-white dark:bg-[#0A0A0A]"
        />

        {/* Curved-Surface Specular Light Reflection (driven by 3D helix banking angle) */}
        <div
          ref={glareRef}
          aria-hidden="true"
          style={{
            opacity: initialPose.glareOpacity,
            background:
              initialPose.glareDirection === 'left'
                ? 'linear-gradient(105deg, rgba(255,255,255,0.5) 0%, rgba(255,255,255,0.06) 38%, rgba(0,0,0,0.14) 100%)'
                : 'linear-gradient(255deg, rgba(255,255,255,0.5) 0%, rgba(255,255,255,0.06) 38%, rgba(0,0,0,0.14) 100%)',
          }}
          className="pointer-events-none absolute inset-0 z-20 mix-blend-overlay"
        />

        {/* Subtle Inner Top Specular Rim */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-20 rounded-2xl ring-1 ring-inset ring-white/25 dark:ring-white/10"
        />

        {/* Click/Focus Overlay (disabled while user is directly interacting with live center site) */}
        {!allowIframePointer && (
          <button
            type="button"
            onClick={() => {
              if (isActiveFront) {
                onOpenCaseStudy(project.slug);
              } else {
                onSelectCard(slotIndex);
              }
            }}
            aria-label={
              isActiveFront
                ? `Open ${project.title} case study`
                : `Bring ${project.title} live website to front`
            }
            className="absolute inset-0 z-30 flex items-end justify-between p-3.5 text-left bg-transparent hover:bg-black/[0.02] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1A1A1A] dark:focus-visible:ring-[#F0F0EE] cursor-pointer transition-colors"
          >
            {isActiveFront && (
              <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-[#111110]/85 dark:bg-white/90 px-3 py-1 text-[11px] font-medium text-white dark:text-[#0A0A0A] opacity-0 translate-y-1 group-hover/card:opacity-100 group-hover/card:translate-y-0 group-focus-visible/card:opacity-100 group-focus-visible/card:translate-y-0 transition-all duration-200 backdrop-blur-md">
                <span>View Case Study</span>
                <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
              </span>
            )}
          </button>
        )}
      </div>
    </div>
  );
}
