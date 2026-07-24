import Phaser from 'phaser';
import { BootScene } from './scenes/BootScene';
import { GameOverScene } from './scenes/GameOverScene';
import { GameScene } from './scenes/GameScene';
import { HowToScene } from './scenes/HowToScene';
import { MenuScene } from './scenes/MenuScene';
import { WORLD } from './sim/constants';

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: 'app',
  width: WORLD.w,
  height: WORLD.h,
  backgroundColor: '#f4efe3',
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  render: { antialias: true },
  scene: [BootScene, MenuScene, HowToScene, GameScene, GameOverScene],
};

const fonts = ['400 16px Rubik', '500 16px Rubik', '700 16px Rubik'];
Promise.all(fonts.map((f) => document.fonts.load(f)))
  .catch(() => undefined)
  .then(() => {
    new Phaser.Game(config);
  });
