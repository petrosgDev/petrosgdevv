/**
 * Verified local 16:10 (1280×800) screenshots captured directly from each deployed
 * project URL. Used by the 3D showcase, Gallery, and Case Study hero for instant,
 * zero-lag first paint without mounting heavy simultaneous external iframes.
 */
export const PROJECT_LIVE_SCREENSHOTS: Readonly<Record<string, string>> = {
  'aman-pay': '/images/projects/aman-pay.jpg',
  'event-hub': '/images/projects/event-hub.jpg',
  'ethio-massage': '/images/projects/ethio-massage.jpg',
  'luxury-interior-design': '/images/projects/luxury-interior-design.jpg',
  'lock-in': '/images/projects/lock-in.jpg',
  'raman-caffe': '/images/projects/raman-caffe.jpg',
};

const LEGACY_LIVE_IMAGE_PATTERN = /^\/images\/project-[^/]+\.(png|jpe?g|webp)$/i;

export function resolveProjectScreenshot(slug: string, currentSrc?: string | null): string {
  const verified = PROJECT_LIVE_SCREENSHOTS[slug];
  const trimmed = currentSrc?.trim();
  if (trimmed && !(verified && LEGACY_LIVE_IMAGE_PATTERN.test(trimmed))) {
    return trimmed;
  }
  return verified ?? '';
}
