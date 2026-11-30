'use client';

import { memo, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import type { ProjectItem } from '@/data/portfolio';
import { formatLiveHost } from '@/lib/portfolioLogic';
import { resolveProjectScreenshot } from '@/lib/projectScreenshots';
import type { HelixCardPose } from '@/lib/spiralShowcase';

interface SpiralLiveCardProps {
  project: ProjectItem;
  liveUrl: string;
  slotIndex: number;
  initialPose: HelixCardPose;
  isActiveFront: boolean;
  cardRef: (el: HTMLDivElement | null) => void;
  glareRef: (el: HTMLDivElement | null) => void;
  veilRef: (el: HTMLDivElement | null) => void;
  onSelectCard: (slotIndex: number) => void;
  onOpenCaseStudy: (slug: string) => void;
}

export const SpiralLiveCard = memo(function SpiralLiveCard({
  project,
  liveUrl,
  slotIndex,
  initialPose,
  isActiveFront,
  cardRef,
  glareRef,
  veilRef,
  onSelectCard,
  onOpenCaseStudy,
}: SpiralLiveCardProps) {
  const [imgFailed, setImgFailed] = useState(false);

  const host = formatLiveHost(liveUrl);
  const screenshotSrc = resolveProjectScreenshot(project.slug, project.heroImage?.src);
  const showImage = Boolean(screenshotSrc) && !imgFailed;

  const initialTransform = `translate3d(${initialPose.x}px, ${initialPose.y}px, ${initialPose.z}px) rotateY(${initialPose.rotateY}deg) rotateX(${initialPose.rotateX}deg) rotateZ(${initialPose.rotateZ}deg) scale(${initialPose.scale})`;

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
        contain: 'layout style paint',
      }}
      className={`group/card absolute left-1/2 top-1/2 rounded-2xl overflow-hidden bg-[#F5F5F3] dark:bg-[#141413] transition-shadow duration-300 ${
        isActiveFront
          ? 'ring-1 ring-black/[0.14] dark:ring-white/[0.18] shadow-[0_28px_72px_-16px_rgba(0,0,0,0.22),0_10px_28px_-10px_rgba(0,0,0,0.12)] dark:shadow-[0_28px_72px_-16px_rgba(0,0,0,0.75),0_10px_28px_-10px_rgba(0,0,0,0.55)]'
          : 'ring-1 ring-black/[0.08] dark:ring-white/[0.1] shadow-[0_18px_46px_-18px_rgba(0,0,0,0.16)] dark:shadow-[0_18px_46px_-18px_rgba(0,0,0,0.6)]'
      }`}
    >
      {/* Full-Bleed Crisp Project Screenshot */}
      <div className="relative h-full w-full overflow-hidden bg-[#F4F4F2] dark:bg-[#121211]">
        {showImage ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={screenshotSrc}
            alt={project.heroImage?.alt || `${project.title} website preview`}
            width={1280}
            height={800}
            loading={isActiveFront || slotIndex <= 2 ? 'eager' : 'lazy'}
            decoding="async"
            fetchPriority={isActiveFront ? 'high' : 'auto'}
            draggable={false}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="h-full w-full object-cover object-top select-none pointer-events-none"
          />
        ) : (
          <div className="absolute inset-0 flex flex-col justify-between p-5 bg-[#F4F4F2] dark:bg-[#151514]">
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
        )}

        {/* GPU-Pure Atmospheric Depth Veil */}
        <div
          ref={veilRef}
          aria-hidden="true"
          style={{ opacity: initialPose.veilOpacity }}
          className="pointer-events-none absolute inset-0 z-10 bg-white dark:bg-[#0A0A0A]"
        />

        {/* Curved-Surface Specular Light Reflection */}
        <div
          ref={glareRef}
          aria-hidden="true"
          style={{
            opacity: initialPose.glareOpacity,
            background:
              initialPose.glareDirection === 'left'
                ? 'linear-gradient(105deg, rgba(255,255,255,0.45) 0%, rgba(255,255,255,0.05) 38%, rgba(0,0,0,0.12) 100%)'
                : 'linear-gradient(255deg, rgba(255,255,255,0.45) 0%, rgba(255,255,255,0.05) 38%, rgba(0,0,0,0.12) 100%)',
          }}
          className="pointer-events-none absolute inset-0 z-10 mix-blend-overlay"
        />

        {/* Subtle Inner Specular Rim */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 rounded-2xl ring-1 ring-inset ring-white/25 dark:ring-white/10"
        />

        {/* Click / Focus Overlay */}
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
              : `Bring ${project.title} to front`
          }
          className="absolute inset-0 z-20 flex items-end justify-between p-3.5 text-left bg-transparent hover:bg-black/[0.02] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1A1A1A] dark:focus-visible:ring-[#F0F0EE] cursor-pointer transition-colors"
        >
          {isActiveFront && (
            <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-[#111110]/85 dark:bg-white/90 px-3 py-1 text-[11px] font-medium text-white dark:text-[#0A0A0A] opacity-0 translate-y-1 group-hover/card:opacity-100 group-hover/card:translate-y-0 group-focus-visible/card:opacity-100 group-focus-visible/card:translate-y-0 transition-all duration-200 backdrop-blur-md">
              <span>View Case Study</span>
              <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
            </span>
          )}
        </button>
      </div>
    </div>
  );
});
