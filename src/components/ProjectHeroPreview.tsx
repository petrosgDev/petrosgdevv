'use client';

import { useState } from 'react';
import dynamic from 'next/dynamic';
import { ArrowUpRight, Globe, Maximize2, Play } from 'lucide-react';
import type { ProjectImage } from '@/data/portfolio';
import { formatLiveHost } from '@/lib/portfolioLogic';
import { EditorialImage } from '@/components/EditorialImage';
import { LightboxModal } from '@/components/LightboxModal';

const LiveSiteFrame = dynamic(
  () => import('@/components/LiveSiteFrame').then((mod) => mod.LiveSiteFrame),
  { ssr: false }
);

interface ProjectHeroPreviewProps {
  title: string;
  liveUrl?: string;
  heroImage?: ProjectImage;
}

export function ProjectHeroPreview({ title, liveUrl, heroImage }: ProjectHeroPreviewProps) {
  const [lightboxImage, setLightboxImage] = useState<ProjectImage | null>(null);
  const [liveMode, setLiveMode] = useState(false);

  const hasImage = Boolean(heroImage?.src?.trim());

  if (!liveUrl && !hasImage) {
    return null;
  }

  const isPortrait = heroImage?.aspect === 'portrait';
  const displayHost = liveUrl ? formatLiveHost(liveUrl) : '';

  return (
    <>
      <section className="py-10">
        <figure className="space-y-2.5">
          {liveUrl && (liveMode || !hasImage) ? (
            <LiveSiteFrame
              url={liveUrl}
              title={title}
              variant="hero"
              priority
            />
          ) : liveUrl && heroImage && hasImage ? (
            /* Fast Instant Screenshot Hero with One-Click Interactive Live Preview */
            <div className="flex flex-col w-full rounded-xl border border-black/[0.08] dark:border-white/[0.1] bg-[#F5F5F3] dark:bg-[#121211] overflow-hidden shadow-[0_16px_44px_rgba(0,0,0,0.06)] dark:shadow-[0_16px_44px_rgba(0,0,0,0.45)]">
              <div className="flex h-11 items-center justify-between gap-2 border-b border-black/[0.07] dark:border-white/[0.08] bg-[#F1F1EF] dark:bg-[#161615] px-3 sm:px-4">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="hidden sm:flex items-center gap-1.5 shrink-0" aria-hidden="true">
                    <span className="h-2 w-2 rounded-full border border-black/22 dark:border-white/22" />
                    <span className="h-2 w-2 rounded-full border border-black/22 dark:border-white/22" />
                    <span className="h-2 w-2 rounded-full border border-black/22 dark:border-white/22" />
                  </div>
                  <a
                    href={liveUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Open ${title} live website at ${displayHost}`}
                    className="inline-flex items-center gap-1.5 min-w-0 rounded-md bg-white/80 dark:bg-black/35 border border-black/[0.06] dark:border-white/[0.08] px-2.5 py-1 text-[10.5px] font-mono text-[#4A4A48] dark:text-[#A8A8A3] hover:text-[#1A1A1A] dark:hover:text-[#F0F0EE] transition-colors"
                  >
                    <Globe className="h-3 w-3 shrink-0 opacity-65" aria-hidden="true" />
                    <span className="truncate">{displayHost}</span>
                  </a>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setLiveMode(true)}
                    aria-label={`Launch interactive live preview for ${title}`}
                    className="inline-flex h-7 items-center gap-1.5 rounded-md bg-[#1A1A1A] dark:bg-[#F0F0EE] px-2.5 text-[10.5px] font-medium text-white dark:text-[#0A0A0A] hover:opacity-85 transition-opacity whitespace-nowrap cursor-pointer"
                  >
                    <Play className="h-3 w-3" aria-hidden="true" />
                    <span>Launch Live Preview</span>
                  </button>

                  <a
                    href={liveUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Open ${title} in a new tab`}
                    className="inline-flex h-7 items-center justify-center gap-1 rounded-md border border-black/[0.08] dark:border-white/[0.1] bg-white/75 dark:bg-black/30 px-2 text-[10.5px] font-medium text-[#555555] dark:text-[#A3A39E] hover:text-[#1A1A1A] dark:hover:text-[#F0F0EE] transition-colors"
                  >
                    <span className="hidden sm:inline">Open</span>
                    <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                  </a>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setLightboxImage(heroImage)}
                aria-label={`Inspect fullscreen screenshot of ${title}`}
                className="group relative block w-full aspect-[16/10] max-h-[640px] overflow-hidden bg-[#EAEAE6] dark:bg-[#0D0D0C] text-left cursor-zoom-in"
              >
                <EditorialImage
                  src={heroImage.src}
                  alt={heroImage.alt || `${title} website preview`}
                  fallbackTitle={title}
                  priority
                  fit="cover"
                  className="h-full w-full"
                  imgClassName="transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.01]"
                />
                <span className="absolute right-4 bottom-4 inline-flex items-center gap-1.5 rounded-full bg-[#1A1A1A]/85 px-3.5 py-1.5 text-[11px] font-medium text-white opacity-90 group-hover:opacity-100 transition-opacity backdrop-blur-sm">
                  <Maximize2 className="h-3 w-3" aria-hidden="true" />
                  <span>Inspect full view</span>
                </span>
              </button>
            </div>
          ) : heroImage ? (
            <button
              type="button"
              onClick={() => setLightboxImage(heroImage)}
              aria-label={`Open fullscreen preview of ${title}`}
              className={`group relative flex items-center justify-center w-full rounded-xl border border-black/[0.07] dark:border-white/[0.08] overflow-hidden text-left cursor-zoom-in ${
                isPortrait
                  ? 'bg-[#141413] py-10 px-6 max-h-[620px]'
                  : 'bg-[#F6F6F5] dark:bg-[#141413] p-4 sm:p-8 lg:p-10'
              }`}
            >
              <EditorialImage
                src={heroImage.src}
                alt={heroImage.alt}
                fallbackTitle={title}
                priority
                fit="contain"
                transparentBg
                className={`flex items-center justify-center ${
                  isPortrait ? 'h-[500px] w-full' : 'w-full'
                }`}
                imgClassName={`rounded-md transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.01] ${
                  isPortrait
                    ? 'max-h-[500px] w-auto shadow-lg'
                    : 'w-full h-auto max-h-[620px] object-contain border border-black/8 dark:border-white/10'
                }`}
              />
              <span className="absolute right-4 bottom-4 inline-flex items-center gap-1.5 rounded-full bg-[#1A1A1A]/85 px-3.5 py-1.5 text-[11px] font-medium text-white opacity-90 group-hover:opacity-100 transition-opacity backdrop-blur-sm">
                <Maximize2 className="h-3 w-3" aria-hidden="true" />
                <span>Inspect full view</span>
              </span>
            </button>
          ) : null}
          <figcaption className="text-[11.5px] text-[#666666] dark:text-[#9A9A96]">
            {liveUrl
              ? liveMode
                ? `Live interactive website preview — ${title}`
                : `${title} — ${displayHost} (click “Launch Live Preview” to interact live)`
              : heroImage?.caption || title}
          </figcaption>
        </figure>
      </section>

      <LightboxModal
        image={lightboxImage}
        projectTitle={title}
        onClose={() => setLightboxImage(null)}
      />
    </>
  );
}
