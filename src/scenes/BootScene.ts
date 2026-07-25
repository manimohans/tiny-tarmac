import Phaser from 'phaser';
import { AIRPORTS } from '../config/airports';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('boot');
  }

  preload() {
    this.load.image('image3-brand-mark', '/assets/ui/image3-brand-mark.png');
    this.load.image('calendar-icon', '/assets/ui/calendar-icon.png');
    this.load.image('book-icon', '/assets/ui/book-icon.png');
    this.load.image('postal-mark', '/assets/ui/postal-mark.webp');
    this.load.image('medal-badge', '/assets/ui/medal-badge.png');
    this.load.image('medal-earned', '/assets/ui/medal-earned.png');
    this.load.image('medal-unearned', '/assets/ui/medal-unearned.png');
    this.load.image('cta-plane', '/assets/ui/cta-plane.png');
    const cityIds = [
      'queenstown',
      'santorini',
      'marrakesh',
      'manchester',
      'chennai',
      'rio',
      'sydney',
      'tokyo',
      'dubai',
      'losangeles',
    ];
    for (const id of cityIds) {
      this.load.image(`hero-${id}`, `/assets/cities/${id}.webp`);
    }
    for (const id of cityIds.filter((id) => id !== 'dubai')) {
      this.load.image(`ticket-${id}`, `/assets/tickets/${id}.png`);
    }
  }

  create() {
    if (import.meta.env.DEV) {
      const airportId = new URLSearchParams(window.location.search).get('airport');
      if (airportId && AIRPORTS.some((airport) => airport.id === airportId)) {
        this.scene.start('game', { airportId, seed: 424242 });
        return;
      }
    }
    this.scene.start('menu');
  }
}
