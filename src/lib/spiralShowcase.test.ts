import test from 'node:test';
import assert from 'node:assert/strict';
import { PROJECTS } from '../data/portfolio';
import {
  buildSpiralSlots,
  computeHelixCardPose,
  computeScrollRunwayProgress,
  computeShortestScrollTarget,
  computeSpiralCardSize,
  formatEditorialIndex,
  getActiveProjectIndex,
  getActiveSlotIndex,
  normalizeModulo,
  wrapSignedDelta,
} from './spiralShowcase';

test('buildSpiralSlots selects only live-URL projects without unnecessary duplicates', () => {
  const slots = buildSpiralSlots(PROJECTS, 6);
  // 6 verified live-URL projects -> 6 unique slots (zero duplicate iframes!)
  assert.equal(slots.length, 6);
  assert.ok(slots.every((slot) => /^https?:\/\//i.test(slot.liveUrl)));
  assert.equal(slots[0].project.slug, 'aman-pay');
  assert.equal(slots[5].project.slug, 'raman-caffe');

  // Smaller subsets (e.g. 2 hospitality live sites) expand cleanly to 6 slots for a full helix
  const hospitality = PROJECTS.filter((p) => p.category === 'Brand & Hospitality');
  const hospitalitySlots = buildSpiralSlots(hospitality, 6);
  assert.equal(hospitalitySlots.length, 6);
  assert.equal(hospitalitySlots[0].project.slug, hospitalitySlots[2].project.slug);

  // Handles projects with no live URLs gracefully
  const desktopOnly = PROJECTS.filter((p) => !p.liveUrl);
  assert.equal(buildSpiralSlots(desktopOnly).length, 0);
});

test('normalizeModulo and wrapSignedDelta enable seamless infinite loop math in both directions', () => {
  assert.equal(normalizeModulo(0, 6), 0);
  assert.equal(normalizeModulo(-1, 6), 5);
  assert.equal(normalizeModulo(7, 6), 1);
  assert.equal(normalizeModulo(-13, 6), 5);

  assert.equal(wrapSignedDelta(0, 6), 0);
  assert.equal(wrapSignedDelta(5, 6), -1);
  assert.equal(wrapSignedDelta(-5, 6), 1);
  assert.equal(wrapSignedDelta(6, 6), 0);
  assert.equal(wrapSignedDelta(-6, 6), 0);
  assert.equal(wrapSignedDelta(2.5, 6), 2.5);
  assert.equal(wrapSignedDelta(3.5, 6), -2.5);
});

test('getActiveSlotIndex and getActiveProjectIndex wrap seamlessly across infinite scrolling', () => {
  assert.equal(getActiveSlotIndex(0, 6), 0);
  assert.equal(getActiveSlotIndex(6.1, 6), 0);
  assert.equal(getActiveSlotIndex(-0.8, 6), 5);
  assert.equal(getActiveProjectIndex(6, 6), 0);
  assert.equal(getActiveProjectIndex(-1, 6), 5);
  assert.equal(getActiveProjectIndex(14.2, 6), 2);
});

test('computeShortestScrollTarget finds minimum angular path across wrap boundary', () => {
  const targetBack = computeShortestScrollTarget(0.1, 5, 6);
  assert.ok(Math.abs(targetBack - -1) < 1e-6);

  const targetForward = computeShortestScrollTarget(5.2, 0, 6);
  assert.ok(Math.abs(targetForward - 6) < 1e-6);
});

test('computeHelixCardPose centers active card sharply and sweeps flanks in a 3D S-helix', () => {
  const center = computeHelixCardPose(0, 1440, 820, 6);
  assert.equal(center.x, 0);
  assert.equal(center.y, 0);
  assert.equal(center.z, 0);
  assert.equal(center.rotateY, 0);
  assert.equal(center.rotateX, 0);
  assert.equal(center.rotateZ, 0);
  assert.equal(center.scale, 1);
  assert.equal(center.opacity, 1);
  assert.equal(center.veilOpacity, 0);
  assert.equal(center.isFront, true);
  assert.equal(center.isVisible, true);

  const upperLeft = computeHelixCardPose(-1, 1440, 820, 6);
  const lowerRight = computeHelixCardPose(1, 1440, 820, 6);
  assert.ok(upperLeft.x < 0 && upperLeft.y < 0, 'delta -1 sits upper-left');
  assert.ok(lowerRight.x > 0 && lowerRight.y > 0, 'delta +1 sits lower-right');
  assert.ok(center.zIndex > upperLeft.zIndex, 'center card stacks above adjacent cards');
  assert.ok(center.scale > upperLeft.scale, 'center card is larger than adjacent cards');

  const upperRear = computeHelixCardPose(-2, 1440, 820, 6);
  const lowerRear = computeHelixCardPose(2, 1440, 820, 6);
  assert.ok(upperRear.x > 0 && upperRear.y < 0, 'delta -2 sweeps back toward top-right');
  assert.ok(lowerRear.x < 0 && lowerRear.y > 0, 'delta +2 sweeps back toward bottom-left');
  assert.ok(upperRear.veilOpacity > 0.25, 'rear cards get GPU-pure atmospheric depth veil');

  const seam = computeHelixCardPose(2.96, 1440, 820, 6);
  assert.equal(seam.opacity, 0, 'cards at wrap seam fade completely to zero');
  assert.equal(seam.isVisible, false);
});

test('computeSpiralCardSize stays cleanly bounded on mobile and desktop viewports', () => {
  const mobile = computeSpiralCardSize(390, 844);
  assert.ok(mobile.width <= 340 && mobile.width >= 260);
  assert.ok(mobile.height <= 220);

  const desktop = computeSpiralCardSize(1440, 900);
  assert.ok(desktop.width >= 420 && desktop.width <= 480);
  assert.ok(desktop.height >= 260 && desktop.height <= 310);
});

test('computeScrollRunwayProgress and formatEditorialIndex behave deterministically', () => {
  assert.equal(computeScrollRunwayProgress(200, 2600, 900), 0);
  assert.equal(computeScrollRunwayProgress(0, 2600, 900), 0);
  assert.ok(Math.abs(computeScrollRunwayProgress(-850, 2600, 900) - 0.5) < 1e-6);
  assert.equal(computeScrollRunwayProgress(-1700, 2600, 900), 1);
  assert.equal(computeScrollRunwayProgress(-2500, 2600, 900), 1);

  assert.equal(formatEditorialIndex(0), '01');
  assert.equal(formatEditorialIndex(5), '06');
  assert.equal(formatEditorialIndex(13), '14');
});
