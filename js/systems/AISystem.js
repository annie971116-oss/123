import { GAME_CONFIG } from '../config.js';

/**
 * 電腦 AI 決策系統 (AI System) - 蛇梯棋知識王版
 * 支援三段強度：🟢 呆萌幼幼 (簡單) / 🟡 活潑寵物 (普通) / 🔴 戰神霸王 (困難)
 * 純粹進行擲骰前進與依題目難度答題，無任何技能
 */
export class AISystem {
  constructor(aiDifficultyKey = 'normal') {
    this.timer = null;
    this.isActive = false;
    this.setDifficulty(aiDifficultyKey);
  }

  setDifficulty(diffKey) {
    this.difficultyKey = diffKey;
    this.diffConfig = GAME_CONFIG.AI_DIFFICULTIES[diffKey] || GAME_CONFIG.AI_DIFFICULTIES.normal;
  }

  start() {
    this.isActive = true;
  }

  stop() {
    this.isActive = false;
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }

  /**
   * 取得 AI 回合前思考延遲 (ms)
   */
  getRollDelay() {
    const { thinkTimeMin, thinkTimeMax } = this.diffConfig;
    return thinkTimeMin + Math.random() * (thinkTimeMax - thinkTimeMin);
  }

  /**
   * 取得 AI 作答思考延遲 (ms)
   */
  getAnswerDelay() {
    const { answerDelayMin, answerDelayMax } = this.diffConfig;
    return answerDelayMin + Math.random() * (answerDelayMax - answerDelayMin);
  }

  /**
   * 根據題目難度 (1~5) 判定 AI 是否答對
   */
  decideAnswer(questionDifficulty) {
    const accuracy = this.diffConfig.accuracyByDiff[questionDifficulty] || 0.7;
    return Math.random() < accuracy;
  }
}
