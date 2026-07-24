import type Phaser from 'phaser';
import { WORLD } from '../sim/constants';

/**
 * Device pixel ratio the game renders at. The canvas backing store is
 * WORLD * DPR and every scene camera zooms by DPR, so game code keeps using
 * 1600x1000 world coordinates while the output stays crisp on any display.
 * Clamped to [1, 2]: 1 for regular monitors (no extra cost), 2 covers
 * Retina/4K laptops; fractional ratios (1.25/1.5 Windows scaling) also work.
 */
export const DPR = Math.min(Math.max(window.devicePixelRatio || 1, 1), 2);

export function setupCamera(scene: Phaser.Scene): void {
  scene.cameras.main.setZoom(DPR).centerOn(WORLD.w / 2, WORLD.h / 2);
}
