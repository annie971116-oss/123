/**
 * 貓狗大戰：知識王蛇梯棋 - 遊戲經過時間計時器 (GameLoop)
 * 記錄對戰經過秒數 (無時間上限限制，以最先到達第 100 格為勝)
 */
export class GameLoop {
  constructor({ onTick } = {}) {
    this.onTick = onTick || (() => {});
    this.timerId = null;
    this.running = false;
    this.elapsedSeconds = 0;
    this.startTime = 0;
  }

  /**
   * 啟動經過時間計時器
   */
  start() {
    this.stop();
    this.elapsedSeconds = 0;
    this.running = true;
    this.startTime = Date.now();

    this.onTick(0);

    this.timerId = setInterval(() => {
      if (!this.running) return;
      const secs = Math.floor((Date.now() - this.startTime) / 1000);
      if (secs !== this.elapsedSeconds) {
        this.elapsedSeconds = secs;
        this.onTick(this.elapsedSeconds);
      }
    }, 250);
  }

  /**
   * 停止計時器
   */
  stop() {
    this.running = false;
    if (this.timerId) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
  }
}
