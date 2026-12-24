import { addAmbientBackdrop, burstFX } from '../ui/GameFX';
import Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { GAME_CONSTANTS, GameState, PALETTE, SCENES } from '../config/constants';
import { platformAdapter } from '../platform';
import { saveManager } from '../storage/SaveManager';
import { formatScore, getTextResolution } from '../utils/helpers';

export class GameScene extends Phaser.Scene {
  private state: GameState = 'PLAYING';
  private gfx!: Phaser.GameObjects.Graphics;
  private hudText!: Phaser.GameObjects.Text;
  private size = 4;
  private a = { r: 0, c: 0 }; private b = { r: 0, c: 3 };
  private goalA = { r: 3, c: 3 }; private goalB = { r: 3, c: 0 };
  private level = 1; private score = 0; private transitioning = false;
  constructor() { super(SCENES.GAME); }
  public create(): void {
    this.cameras.main.setBackgroundColor(PALETTE.bgDeep);
    addAmbientBackdrop(this, PALETTE.accent, 14);
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => { if (this.state === 'PLAYING') burstFX(this, p.x, p.y, PALETTE.accent, 12); });
    this.state = 'PLAYING'; this.level = 1; this.score = 0;
    this.gfx = this.add.graphics();
    this.hudText = this.add.text(20, 18, '', { fontFamily: GAME_CONSTANTS.MONO_FAMILY, fontSize: '14px', fontStyle: 'bold', color: PALETTE.accentCss }).setResolution(getTextResolution()).setDepth(5);
    const pBtn = this.add.text(this.scale.width - 22, 22, '⏸', { fontSize: '22px', color: '#f8fafc' }).setOrigin(1, 0).setInteractive({ useHandCursor: true }).setDepth(5);
    pBtn.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => { e.stopPropagation(); this.pauseGame(); });
    this.loadLevel();
    const onKey = (e: KeyboardEvent) => {
      if (this.state !== 'PLAYING') return;
      if (e.code === 'ArrowUp' || e.code === 'KeyW') this.step(-1, 0);
      else if (e.code === 'ArrowDown' || e.code === 'KeyS') this.step(1, 0);
      else if (e.code === 'ArrowLeft' || e.code === 'KeyA') this.step(0, -1);
      else if (e.code === 'ArrowRight' || e.code === 'KeyD') this.step(0, 1);
      else if (e.code === 'Escape' || e.code === 'KeyP') this.pauseGame();
    };
    window.addEventListener('keydown', onKey); this.events.once('shutdown', () => window.removeEventListener('keydown', onKey));
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (this.state !== 'PLAYING') return;
      const dx = p.x - this.scale.width / 2; const dy = p.y - this.scale.height / 2;
      if (Math.abs(dx) > Math.abs(dy)) this.step(0, dx > 0 ? 1 : -1); else this.step(dy > 0 ? 1 : -1, 0);
    });
    platformAdapter.reportGameStart(); this.expose();
  }
  private loadLevel(): void {
    this.transitioning = false;
    this.a = { r: 0, c: 0 }; this.b = { r: 0, c: 3 };
    this.goalA = { r: 3, c: 3 - (this.level % 2) }; this.goalB = { r: 3, c: this.level % 2 };
    this.render();
  }
  private step(dr: number, dc: number): void {
    if (this.transitioning) return;
    audioManager.unlock(); audioManager.playClick();
    this.a.r = Phaser.Math.Clamp(this.a.r + dr, 0, this.size - 1);
    this.a.c = Phaser.Math.Clamp(this.a.c + dc, 0, this.size - 1);
    // Mirrored horizontal direction for second explorer!
    this.b.r = Phaser.Math.Clamp(this.b.r + dr, 0, this.size - 1);
    this.b.c = Phaser.Math.Clamp(this.b.c - dc, 0, this.size - 1);
    if (this.a.r === this.goalA.r && this.a.c === this.goalA.c && this.b.r === this.goalB.r && this.b.c === this.goalB.c) {
      this.score += 120; this.level += 1;
      if (this.level > 4) {
        this.state = 'GAME_OVER';
        const isNewBest = saveManager.recordRun(this.score, this.score, 0);
        platformAdapter.reportScore(this.score);
        this.scene.launch(SCENES.GAME_OVER, { score: this.score, bestScore: saveManager.getBestScore(), isNewBest, label: 'BOTH EXITS UNLOCKED!' });
      } else {
        this.transitioning = true;
        this.time.delayedCall(250, () => this.loadLevel());
      }
    }
    this.render(); this.expose();
  }
  public pauseGame(): void { if (this.state !== 'PLAYING') return; this.state = 'PAUSED'; this.scene.pause(); this.scene.launch(SCENES.PAUSE); this.expose(); }
  public resumeFromPause(): void { if (this.state !== 'PAUSED') return; this.state = 'PLAYING'; this.scene.resume(); this.expose(); }
  private render(): void {
    const { width, height } = this.scale;
    const cell = Math.min(54, Math.floor((Math.min(width / 2 - 40, height - 160)) / this.size));
    const gx1 = width / 2 - cell * this.size - 18;
    const gx2 = width / 2 + 18;
    const gy = (height - cell * this.size) / 2 + 16;
    const g = this.gfx; g.clear(); 
    for (let r = 0; r < this.size; r++) for (let c = 0; c < this.size; c++) {
      g.fillStyle(PALETTE.panel, 1).fillRoundedRect(gx1 + c * cell + 3, gy + r * cell + 3, cell - 6, cell - 6, 8);
      g.fillStyle(PALETTE.panel, 1).fillRoundedRect(gx2 + c * cell + 3, gy + r * cell + 3, cell - 6, cell - 6, 8);
    }
    g.lineStyle(3, 0xfbbf24, 0.9).strokeRoundedRect(gx1 + this.goalA.c * cell + 8, gy + this.goalA.r * cell + 8, cell - 16, cell - 16, 6);
    g.lineStyle(3, 0xfbbf24, 0.9).strokeRoundedRect(gx2 + this.goalB.c * cell + 8, gy + this.goalB.r * cell + 8, cell - 16, cell - 16, 6);
    g.fillStyle(PALETTE.accent, 1).fillCircle(gx1 + this.a.c * cell + cell / 2, gy + this.a.r * cell + cell / 2, cell * 0.28);
    g.fillStyle(PALETTE.accentLight, 1).fillCircle(gx2 + this.b.c * cell + cell / 2, gy + this.b.r * cell + cell / 2, cell * 0.28);
    this.hudText.setText(`ROOM ${this.level}/4 · ARROWS/TAP TO MIRROR MOVE · SCORE ${formatScore(this.score)}`);
  }
  private expose(): void { (window as unknown as Record<string, unknown>).__TWO_KEYS__ = { state: this.state, score: this.score, level: this.level }; }
}

