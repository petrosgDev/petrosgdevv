'use client';

import { LiveSiteFrame } from '@/components/LiveSiteFrame';

interface ProjectHeroPreviewProps {
  title: string;
  liveUrl?: string;
}

export function ProjectHeroPreview({ title, liveUrl }: ProjectHeroPreviewProps) {
  if (!liveUrl) {
    return null;
  }

  return (
    <section className="py-10">
      <figure className="space-y-2.5">
        <LiveSiteFrame
          url={liveUrl}
          title={title}
          variant="hero"
          priority
        />
        <figcaption className="text-[11.5px] text-[#666666] dark:text-[#9A9A96]">
          Live interactive website preview — {title}
        </figcaption>
      </figure>
    </section>
  );
}
