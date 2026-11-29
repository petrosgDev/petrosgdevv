import type { ProjectItem } from '../data/portfolio';

export interface SpiralSlot {
  slotIndex: number;
  projectIndex: number;
  cycleIndex: number;
  project: ProjectItem;
  liveUrl: string;
}

export interface HelixCardPose {
  x: number;
  y: number;
  z: number;
  rotateX: number;
  rotateY: number;
  rotateZ: number;
  scale: number;
  opacity: number;
  veilOpacity: number;
  zIndex: number;
  glareOpacity: number;
  glareDirection: 'left' | 'right';
  isVisible: boolean;
  isFront: boolean;
  cardWidth: number;
  cardHeight: number;
}

/**
 * Euclidean modulo that always returns a value in [0, modulus).
 */
export function normalizeModulo(value: number, modulus: number): number {
  if (modulus <= 0 || !Number.isFinite(value)) {
    return 0;
  }
  const rem = value % modulus;
  return rem < 0 ? rem + modulus : rem;
}

/**
 * Wraps any continuous delta cleanly into [-totalSlots / 2, +totalSlots / 2)
 * so cards seamlessly loop around the 3D helix without popping.
 */
export function wrapSignedDelta(rawDelta: number, totalSlots: number): number {
  if (totalSlots <= 0 || !Number.isFinite(rawDelta)) {
    return 0;
  }
  const half = totalSlots / 2;
  let wrapped = (((rawDelta + half) % totalSlots) + totalSlots) % totalSlots - half;
  if (Object.is(wrapped, -0)) {
    wrapped = 0;
  }
  return wrapped;
}

/**
 * Filters projects that have a valid live HTTP(S) URL and builds a balanced cyclic ring
 * (defaulting to minSlots = 6 so 6 live projects render once each with zero duplicate iframes,
 * while filtered 2-3 project subsets still populate a full 3D helical ribbon).
 */
export function buildSpiralSlots(
  projects: readonly ProjectItem[],
  minSlots = 6
): SpiralSlot[] {
  const liveProjects = projects.filter((project) => {
    const url = project.liveUrl?.trim();
    if (!url) return false;
    return /^https?:\/\//i.test(url);
  });

  if (liveProjects.length === 0) {
    return [];
  }

  const targetCount = Math.max(liveProjects.length, minSlots);
  const cycles = Math.max(1, Math.ceil(targetCount / liveProjects.length));
  const totalSlots = liveProjects.length * cycles;

  const slots: SpiralSlot[] = [];
  for (let i = 0; i < totalSlots; i += 1) {
    const projectIndex = i % liveProjects.length;
    const cycleIndex = Math.floor(i / liveProjects.length);
    const project = liveProjects[projectIndex];
    slots.push({
      slotIndex: i,
      projectIndex,
      cycleIndex,
      project,
      liveUrl: project.liveUrl!.trim(),
    });
  }

  return slots;
}

/**
 * Maps any continuous scroll position (including negative values) to the active
 * integer slot index in [0, totalSlots - 1].
 */
export function getActiveSlotIndex(scrollPos: number, totalSlots: number): number {
  if (totalSlots <= 0) return 0;
  return normalizeModulo(Math.round(scrollPos), totalSlots);
}

/**
 * Maps any continuous scroll position to the active unique project index in [0, projectCount - 1].
 */
export function getActiveProjectIndex(scrollPos: number, projectCount: number): number {
  if (projectCount <= 0) return 0;
  return normalizeModulo(Math.round(scrollPos), projectCount);
}

/**
 * Computes the shortest continuous scroll target to bring a clicked slot to the front center.
 */
export function computeShortestScrollTarget(
  currentPos: number,
  targetSlotIndex: number,
  totalSlots: number
): number {
  if (totalSlots <= 0) return currentPos;
  const currentMod = normalizeModulo(currentPos, totalSlots);
  const signedOffset = wrapSignedDelta(targetSlotIndex - currentMod, totalSlots);
  return currentPos + signedOffset;
}

/**
 * Computes responsive base card dimensions (16:10 desktop web aspect ratio)
 * so the focal card commands presence on 1440px desktops and stays within mobile bounds.
 */
export function computeSpiralCardSize(
  viewportWidth: number,
  viewportHeight: number
): { width: number; height: number } {
  const safeW = Math.max(320, viewportWidth || 1280);
  const safeH = Math.max(480, viewportHeight || 760);

  let width: number;
  if (safeW < 640) {
    width = Math.min(safeW - 56, 304);
  } else if (safeW < 1024) {
    width = Math.min(safeW * 0.46, 390);
  } else {
    width = Math.min(safeW * 0.33, 464);
  }

  const maxHeight = Math.max(176, safeH * 0.41);
  const rawHeight = width * 0.625; // 16:10
  if (rawHeight > maxHeight) {
    const height = Math.round(maxHeight);
    return { width: Math.round(height / 0.625), height };
  }

  return { width: Math.round(width), height: Math.round(rawHeight) };
}

/**
 * Computes the 3D cylindrical helix pose, GPU-pure atmospheric mist veil opacity,
 * specular glare, and painter z-index for a card at signed offset `delta` from front-center.
 *
 * Geometry mirrors the diagonal 3D helical ribbon:
 * - delta = 0: crisp, level, front-center focal website card
 * - delta = -1: upper-left foreground curving inward
 * - delta = +1: lower-right foreground curving inward
 * - delta = -2 / +2: rear helix curving toward top-right and bottom-left with atmospheric depth veil
 * - |delta| -> half-ring seam: smoothly fades to opacity 0 to guarantee pop-free infinite looping
 */
export function computeHelixCardPose(
  delta: number,
  viewportWidth = 1440,
  viewportHeight = 820,
  totalSlots = 6
): HelixCardPose {
  const { width: cardWidth, height: cardHeight } = computeSpiralCardSize(
    viewportWidth,
    viewportHeight
  );
  const isCompact = viewportWidth < 768;

  // Angular spacing around cylinder tuned so 6 cards form a full sweeping S-helix turn
  const angleStep = totalSlots <= 7 ? (isCompact ? 1.52 : 1.62) : isCompact ? 1.05 : 0.96;
  const angle = delta * angleStep;

  const radiusX = isCompact
    ? Math.min(viewportWidth * 0.35, 150)
    : Math.min(viewportWidth * 0.305, 425);
  const radiusZ = isCompact ? 190 : 330;
  const verticalStep = isCompact
    ? Math.min(viewportHeight * 0.145, 96)
    : Math.min(viewportHeight * 0.168, 136);

  const sinA = Math.sin(angle);
  const cosA = Math.cos(angle);

  // Gentle diagonal sweep aligns top-right to bottom-left spiral composition
  const diagonalBias = -delta * (isCompact ? 10 : 28);
  const x = sinA * radiusX + diagonalBias;
  const y = delta * verticalStep;
  const z = (cosA - 1) * radiusZ;

  // Normalized depth factor: 1.0 at front center (cosA=1), 0.0 at rear (cosA=-1)
  const depthFactor = (cosA + 1) * 0.5;
  const absDelta = Math.abs(delta);

  // Smooth helical banking (level at delta=0, sculpted inward curve on flanks, never edge-on)
  const rotateY = Math.max(-56, Math.min(56, -sinA * 44 - (1 - depthFactor) * (delta >= 0 ? 10 : -10)));
  const rotateX = Math.max(-16, Math.min(16, -delta * 4.2));
  const rotateZ = Math.max(-10, Math.min(10, -sinA * 6.2));

  // Perspective scale taper
  const distanceAtten = Math.max(0.58, 1 - absDelta * 0.09);
  const depthScale = 0.78 + depthFactor * 0.22;
  const scale = Number((distanceAtten * depthScale).toFixed(4));

  // Smooth visibility envelope fading cleanly to 0 before the wrap seam (half-ring)
  const halfRing = Math.max(2.5, totalSlots / 2);
  const fadeEnd = Math.min(3.8, halfRing - 0.08);
  const fadeStart = Math.max(1.5, fadeEnd - 0.85);
  let edgeFade = 1;
  if (absDelta >= fadeEnd) {
    edgeFade = 0;
  } else if (absDelta > fadeStart) {
    const t = (absDelta - fadeStart) / (fadeEnd - fadeStart);
    edgeFade = 1 - t * t * (3 - 2 * t);
  }

  // Rear-cylinder opacity attenuation
  const depthOpacity = 0.42 + Math.pow(depthFactor, 1.15) * 0.58;
  const opacity = Number((depthOpacity * edgeFade).toFixed(4));

  // GPU-pure atmospheric mist veil (replaces costly per-frame CSS filter blur on live iframes)
  const veilOpacity =
    absDelta < 0.25 ? 0 : Number(Math.min(0.54, (1 - depthFactor) * 0.46 + absDelta * 0.04).toFixed(3));

  // Deterministic painter's z-index derived from true Z depth and proximity to center
  const zIndex = Math.round(500 + z * 0.85 - absDelta * 22);

  // Specular curved-glass highlight increases as card banks away from viewer
  const glareOpacity = Number(Math.min(0.28, Math.abs(sinA) * 0.24).toFixed(3));
  const glareDirection: 'left' | 'right' = sinA >= 0 ? 'left' : 'right';

  return {
    x: Number(x.toFixed(2)),
    y: Number(y.toFixed(2)),
    z: Number(z.toFixed(2)),
    rotateX: Number(rotateX.toFixed(2)),
    rotateY: Number(rotateY.toFixed(2)),
    rotateZ: Number(rotateZ.toFixed(2)),
    scale,
    opacity,
    veilOpacity,
    zIndex,
    glareOpacity,
    glareDirection,
    isVisible: opacity > 0.015,
    isFront: absDelta < 0.42,
    cardWidth,
    cardHeight,
  };
}

/**
 * Computes normalized [0, 1] scroll progress through a sticky runway container.
 */
export function computeScrollRunwayProgress(
  sectionTop: number,
  sectionHeight: number,
  viewportHeight: number
): number {
  const scrollableDistance = sectionHeight - viewportHeight;
  if (scrollableDistance <= 0) {
    return 0;
  }
  const traveled = -sectionTop;
  return Math.max(0, Math.min(1, traveled / scrollableDistance));
}

/**
 * Formats a zero-padded two-digit editorial index (e.g. 0 -> "01", 9 -> "10").
 */
export function formatEditorialIndex(index: number): string {
  const oneBased = Math.max(1, Math.floor(index) + 1);
  return oneBased < 10 ? `0${oneBased}` : String(oneBased);
}
