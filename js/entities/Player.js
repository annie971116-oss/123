import { GAME_CONFIG } from '../config.js';

/**
 * 玩家實體 (蛇梯棋 1~100 格位置與答題戰績統計)
 * 已移除所有技能與道具，純粹以骰子步數與知識王答題競速至第 100 格
 */
export class Player {
  constructor(factionId) {
    this.faction = GAME_CONFIG.FACTIONS[factionId];
    this.factionId = factionId; // 'cat' | 'dog'

    this.position = 1;       // 當前所在格子編號 (1 ~ 100)
    this.prevPosition = 1;   // 擲骰移動前所在位置 (答錯退回此格)
    this.lastDice = null;    // 最近一次擲出的骰子點數

    this.correctCount = 0;   // 答對題數
    this.wrongCount = 0;     // 答錯題數
    this.ladderCount = 0;    // 踩中梯子次數
    this.snakeCount = 0;     // 踩中小蛇次數
  }

  reset() {
    this.position = 1;
    this.prevPosition = 1;
    this.lastDice = null;
    this.correctCount = 0;
    this.wrongCount = 0;
    this.ladderCount = 0;
    this.snakeCount = 0;
  }

  getProgressPercent() {
    return Math.min(100, Math.max(0, Math.round(((this.position - 1) / 99) * 100)));
  }

  getAccuracy() {
    const total = this.correctCount + this.wrongCount;
    if (total === 0) return 0;
    return Math.round((this.correctCount / total) * 100);
  }
}
