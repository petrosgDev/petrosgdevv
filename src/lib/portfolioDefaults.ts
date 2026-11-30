import type { PortfolioBundle } from '../data/portfolio';
import { getDefaultPortfolioBundle } from '../data/portfolio';
import { resolveProjectScreenshot } from './projectScreenshots';

const LEGACY_HERO_INTRO =
  "I'm Petros Geto, a software engineer building full-stack applications and AI-powered solutions. I turn ideas into functional, scalable digital products through clean code, thoughtful design, and engineering-driven problem solving.";

/**
 * Normalizes a persisted portfolio bundle (Firestore, disk CMS, or local cache)
 * against current built-in defaults so:
 * - Legacy Wende records automatically upgrade to Luxury Interior & Finishing.
 * - Live-URL projects resolve verified local screenshots for instant, zero-lag rendering.
 * - Non-deployed projects preserve or backfill their verified preview imagery.
 * - Older snapshots automatically receive the newly added 3D Web & Motion skill
 *   category, 3D technical interest, and updated default intro without overwriting
 *   custom edits authored in the CMS.
 */
export function normalizePortfolioWithDefaults(raw: PortfolioBundle): PortfolioBundle {
  const defaults = getDefaultPortfolioBundle();
  const defaultBySlug = new Map(defaults.PROJECTS.map((p) => [p.slug, p]));
  const luxuryDefault = defaultBySlug.get('luxury-interior-design');

  const projects = (Array.isArray(raw.PROJECTS) ? raw.PROJECTS : defaults.PROJECTS).map(
    (project) => {
      const isLegacyWende =
        project.id === 'wende-dubai-interior-design' ||
        project.slug === 'wende-dubai-interior-design' ||
        /wende-dubai-interiordesign\.vercel\.app/i.test(project.liveUrl ?? '');

      const sourceProject =
        isLegacyWende && luxuryDefault
          ? (JSON.parse(JSON.stringify(luxuryDefault)) as typeof project)
          : project;

      const fallback = defaultBySlug.get(sourceProject.slug);
      const hasLiveUrl = Boolean(sourceProject.liveUrl && sourceProject.liveUrl.trim().length > 0);
      const resolvedSrc = hasLiveUrl
        ? resolveProjectScreenshot(
            sourceProject.slug,
            sourceProject.heroImage?.src || fallback?.heroImage?.src
          )
        : sourceProject.heroImage?.src?.trim() || fallback?.heroImage?.src || '';

      const resolvedGallery = hasLiveUrl
        ? []
        : Array.isArray(sourceProject.gallery) && sourceProject.gallery.length > 0
        ? sourceProject.gallery
        : fallback?.gallery ?? [];

      return {
        ...sourceProject,
        heroImage: {
          ...sourceProject.heroImage,
          src: resolvedSrc,
        },
        gallery: resolvedGallery,
      };
    }
  );

  // Backfill the 3D Web & Motion skill category for older snapshots that predate it
  const rawSkills =
    Array.isArray(raw.SKILL_CATEGORIES) && raw.SKILL_CATEGORIES.length > 0
      ? raw.SKILL_CATEGORIES
      : defaults.SKILL_CATEGORIES;
  const has3DSkill = rawSkills.some(
    (cat) =>
      cat.id === '3d-web' ||
      /3d|three\.js|webgl/i.test(`${cat.name} ${cat.description} ${cat.items.join(' ')}`)
  );
  const default3DSkill = defaults.SKILL_CATEGORIES.find((cat) => cat.id === '3d-web');

  let normalizedSkills = rawSkills;
  if (!has3DSkill && default3DSkill) {
    const frontendIdx = rawSkills.findIndex((cat) => cat.id === 'frontend');
    const insertAt = frontendIdx >= 0 ? frontendIdx + 1 : Math.min(2, rawSkills.length);
    const merged = [
      ...rawSkills.slice(0, insertAt),
      default3DSkill,
      ...rawSkills.slice(insertAt),
    ];
    normalizedSkills = merged.map((cat, idx) => ({
      ...cat,
      index: String(idx + 1).padStart(2, '0'),
    }));
  }

  // Backfill the 3D Websites technical interest for older snapshots that predate it
  const rawInterests =
    Array.isArray(raw.TECHNICAL_INTERESTS) && raw.TECHNICAL_INTERESTS.length > 0
      ? raw.TECHNICAL_INTERESTS
      : defaults.TECHNICAL_INTERESTS;
  const has3DInterest = rawInterests.some((interest) =>
    /3d|three\.js|webgl/i.test(`${interest.title} ${interest.description}`)
  );
  const default3DInterest = defaults.TECHNICAL_INTERESTS.find((interest) =>
    /3d/i.test(interest.title)
  );

  const normalizedInterests =
    !has3DInterest && default3DInterest
      ? [
          ...rawInterests.slice(0, 1),
          default3DInterest,
          ...rawInterests.slice(1),
        ]
      : rawInterests;

  // Upgrade only the exact unmodified legacy heroIntro string (never clobber custom owner edits)
  const rawProfile = raw.SITE_PROFILE ?? defaults.SITE_PROFILE;
  const normalizedProfile =
    rawProfile.heroIntro?.trim() === LEGACY_HERO_INTRO
      ? {
          ...rawProfile,
          heroIntro: defaults.SITE_PROFILE.heroIntro,
        }
      : rawProfile;

  return {
    ...defaults,
    ...raw,
    SITE_PROFILE: normalizedProfile,
    PROJECTS: projects,
    SKILL_CATEGORIES: normalizedSkills,
    TECHNICAL_INTERESTS: normalizedInterests,
    THEME_TOKENS: raw.THEME_TOKENS ?? defaults.THEME_TOKENS,
    SEO_SETTINGS: raw.SEO_SETTINGS ?? defaults.SEO_SETTINGS,
    BLOG_SETTINGS: raw.BLOG_SETTINGS ?? defaults.BLOG_SETTINGS,
  };
}
