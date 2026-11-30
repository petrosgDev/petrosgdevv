'use client';

import { useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { ArrowUpRight, Globe, Play } from 'lucide-react';
import type { ProjectItem } from '@/data/portfolio';
import { formatLiveHost } from '@/lib/portfolioLogic';
import { resolveProjectScreenshot } from '@/lib/projectScreenshots';
import { EditorialImage } from '@/components/EditorialImage';

const LiveSiteFrame = dynamic(
  () => import('@/components/LiveSiteFrame').then((mod) => mod.LiveSiteFrame),
  { ssr: false }
);

interface ProjectCardProps {
  project: ProjectItem;
  aspectClass?: string;
  priority?: boolean;
}

export function ProjectCard({
  project,
  aspectClass = 'aspect-[16/10]',
  priority = false,
}: ProjectCardProps) {
  const [livePreviewOpen, setLivePreviewOpen] = useState(false);

  const isPortrait = project.heroImage.aspect === 'portrait';
  const screenshotSrc = project.liveUrl
    ? resolveProjectScreenshot(project.slug, project.heroImage?.src)
    : project.heroImage?.src?.trim() || '';
  const hasScreenshot = Boolean(screenshotSrc);
  const displayHost = project.liveUrl ? formatLiveHost(project.liveUrl) : '';

  return (
    <article className="group flex flex-col">
      {project.liveUrl && (livePreviewOpen || !hasScreenshot) ? (
        <LiveSiteFrame
          url={project.liveUrl}
          title={project.title}
          variant="card"
          href={`/work/${project.slug}`}
          aspectClass={aspectClass}
          priority
        />
      ) : project.liveUrl && hasScreenshot ? (
        /* Instant Zero-Lag Screenshot Card in Minimal Monochrome Browser Chrome */
        <div className="flex flex-col w-full rounded-xl border border-black/[0.08] dark:border-white/[0.1] bg-[#F5F5F3] dark:bg-[#121211] overflow-hidden transition-all duration-300 group-hover:border-black/18 dark:group-hover:border-white/22 group-hover:shadow-[0_12px_32px_rgba(0,0,0,0.07)] dark:group-hover:shadow-[0_12px_32px_rgba(0,0,0,0.42)]">
          <div className="flex h-9 items-center justify-between gap-2 border-b border-black/[0.07] dark:border-white/[0.08] bg-[#F1F1EF] dark:bg-[#161615] px-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="hidden sm:flex items-center gap-1.5 shrink-0" aria-hidden="true">
                <span className="h-2 w-2 rounded-full border border-black/22 dark:border-white/22" />
                <span className="h-2 w-2 rounded-full border border-black/22 dark:border-white/22" />
                <span className="h-2 w-2 rounded-full border border-black/22 dark:border-white/22" />
              </div>

              <a
                href={project.liveUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Open ${project.title} live website at ${displayHost}`}
                className="inline-flex items-center gap-1.5 min-w-0 rounded-md bg-white/80 dark:bg-black/35 border border-black/[0.06] dark:border-white/[0.08] px-2.5 py-1 text-[10.5px] font-mono text-[#4A4A48] dark:text-[#A8A8A3] hover:text-[#1A1A1A] dark:hover:text-[#F0F0EE] transition-colors"
              >
                <Globe className="h-3 w-3 shrink-0 opacity-65" aria-hidden="true" />
                <span className="truncate">{displayHost}</span>
              </a>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setLivePreviewOpen(true)}
                aria-label={`Load live interactive preview for ${project.title}`}
                title="Load live interactive site"
                className="inline-flex items-center gap-1 rounded-md border border-black/[0.08] dark:border-white/[0.1] bg-white/75 dark:bg-black/30 px-2 py-0.5 text-[10.5px] font-medium text-[#555555] dark:text-[#A3A39E] hover:text-[#1A1A1A] dark:hover:text-[#F0F0EE] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Play className="h-2.5 w-2.5" aria-hidden="true" />
                <span>Live</span>
              </button>

              <a
                href={project.liveUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Open ${project.title} in a new tab`}
                className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-black/[0.08] dark:border-white/[0.1] bg-white/75 dark:bg-black/30 text-[#555555] dark:text-[#A3A39E] hover:text-[#1A1A1A] dark:hover:text-[#F0F0EE] transition-colors"
              >
                <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
              </a>
            </div>
          </div>

          <Link
            href={`/work/${project.slug}`}
            aria-label={`View ${project.title} case study`}
            className={`relative block w-full overflow-hidden bg-[#EAEAE6] dark:bg-[#0D0D0C] ${aspectClass}`}
          >
            <EditorialImage
              src={screenshotSrc}
              alt={project.heroImage.alt || `${project.title} website screenshot`}
              fallbackTitle={project.title}
              priority={priority}
              fit="cover"
              className="h-full w-full"
              imgClassName="transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.02]"
            />
            <span className="pointer-events-none absolute right-3 bottom-3 inline-flex items-center gap-1 rounded-md bg-[#111110]/85 px-2.5 py-1 text-[10.5px] font-medium text-white opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-200 backdrop-blur-sm">
              <span>Case Study</span>
              <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
            </span>
          </Link>
        </div>
      ) : hasScreenshot ? (
        /* Clean Modern Minimalist Studio Matte Frame for Desktop & Mobile Native Apps */
        <Link
          href={`/work/${project.slug}`}
          aria-label={`View ${project.title} case study`}
          className={`flex items-center justify-center w-full rounded-xl border border-black/[0.07] dark:border-white/[0.08] overflow-hidden transition-all duration-300 group-hover:border-black/15 dark:group-hover:border-white/20 group-hover:shadow-[0_12px_32px_rgba(0,0,0,0.06)] dark:group-hover:shadow-[0_12px_32px_rgba(0,0,0,0.4)] ${
            isPortrait
              ? 'bg-[#141413] p-5 sm:p-7'
              : 'bg-[#F6F6F5] dark:bg-[#141413] p-4 sm:p-6'
          } ${aspectClass}`}
        >
          <EditorialImage
            src={screenshotSrc}
            alt={project.heroImage.alt}
            fallbackTitle={project.title}
            priority={priority}
            fit="contain"
            transparentBg
            className="h-full w-full flex items-center justify-center"
            imgClassName={`max-h-full max-w-full w-auto h-auto rounded-md transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.02] ${
              isPortrait
                ? 'shadow-lg'
                : 'border border-black/8 dark:border-white/10'
            }`}
          />
        </Link>
      ) : null}

      {/* Quiet Small-Font Minimalist Metadata */}
      <div
        className={`${
          project.liveUrl || hasScreenshot
            ? 'mt-4'
            : 'rounded-xl border border-black/[0.08] dark:border-white/[0.1] bg-[#FAFAFA] dark:bg-[#111110] p-5 sm:p-6'
        } flex flex-col gap-2`}
      >
        <div className="flex items-center justify-between gap-4 text-[11px] text-[#666666] dark:text-[#9A9A96]">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="truncate">{project.category}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums shrink-0">{project.year}</span>
          </div>
          <span className="shrink-0">{project.status}</span>
        </div>

        <h3 className="font-display text-[22px] sm:text-[24px] font-bold uppercase tracking-[0.01em] leading-tight text-[#1A1A1A] dark:text-[#F0F0EE]">
          <Link
            href={`/work/${project.slug}`}
            className="hover:opacity-65 transition-opacity"
          >
            {project.title}
          </Link>
        </h3>

        <p className="text-[13px] leading-[1.65] text-[#666666] dark:text-[#9A9A96] max-w-[58ch]">
          {project.summary}
        </p>

        <p className="text-[11px] font-mono text-[#666666] dark:text-[#9A9A96]">
          {project.technologies.join(' / ')}
        </p>

        <div className="mt-1.5 flex flex-wrap items-center gap-x-5 gap-y-2 pt-2.5 border-t border-[#EAEAEA] dark:border-[#222220] text-[12px]">
          <Link
            href={`/work/${project.slug}`}
            className="inline-flex items-center gap-1 font-medium text-[#1A1A1A] dark:text-[#F0F0EE] underline underline-offset-4 hover:opacity-65 transition-opacity whitespace-nowrap"
          >
            <span>Case Study</span>
            <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
          </Link>

          {project.liveUrl && (
            <a
              href={project.liveUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[#666666] dark:text-[#9A9A96] hover:text-[#1A1A1A] dark:hover:text-[#F0F0EE] transition-colors whitespace-nowrap"
            >
              <span>Live Site</span>
              <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
            </a>
          )}

          {project.githubUrl && (
            <a
              href={project.githubUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[#666666] dark:text-[#9A9A96] hover:text-[#1A1A1A] dark:hover:text-[#F0F0EE] transition-colors whitespace-nowrap"
            >
              <span>GitHub</span>
              <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
            </a>
          )}
        </div>
      </div>
    </article>
  );
}
