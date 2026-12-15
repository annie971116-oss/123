import { GAME_CONFIG } from '../config.js';
import { Tile } from './Tile.js';

/**
 * 蛇梯棋棋盤管理器 (100 格 10x10 蛇形排列 + SVG 蛇梯繪製引擎)
 */
export class Board {
  constructor(containerElement, svgOverlayElement = null) {
    this.container = containerElement;
    this.svgOverlay = svgOverlayElement;
    this.cols = GAME_CONFIG.GRID_COLUMNS; // 10
    this.rows = GAME_CONFIG.GRID_ROWS;    // 10
    this.totalTiles = GAME_CONFIG.TOTAL_TILES; // 100
    this.tiles = []; // Tile[] indexed 0..99 (tileNumber 1..100)
    this.tileMap = new Map(); // tileNumber -> Tile
    this.currentTheme = 'all';
  }

  setTheme(themeId) {
    this.currentTheme = themeId || 'all';
  }

  /**
   * 根據格號 (1~100) 計算 10x10 蛇形網格座標 (row: 0..9, col: 0..9)
   * 第 1 格在左下角 (row 9, col 0)，往右至第 10 格，往上左折 11..20，依此類推至第 100 格在左上角 (row 0, col 0)
   */
  getCoordsForNumber(tileNumber) {
    const idx = tileNumber - 1;
    const rowFromBottom = Math.floor(idx / this.cols); // 0..9
    const row = this.rows - 1 - rowFromBottom;         // 9..0
    const posInRow = idx % this.cols;                  // 0..9
    const col = rowFromBottom % 2 === 0 ? posInRow : this.cols - 1 - posInRow;
    return { row, col };
  }

  /**
   * 依格號計算對應知識王題目難度 (1~5 循序漸進)
   */
  getDifficultyForTile(tileNumber) {
    if (tileNumber <= 20) return 1;
    if (tileNumber <= 40) return 2;
    if (tileNumber <= 60) return 3;
    if (tileNumber <= 80) return 4;
    return 5;
  }

  /**
   * 生成 100 格蛇梯棋盤
   */
  generate(themeId = null) {
    if (themeId) this.setTheme(themeId);
    this.tiles = [];
    this.tileMap.clear();

    const ladderEnds = new Set(Object.values(GAME_CONFIG.LADDERS));
    const snakeTails = new Set(Object.values(GAME_CONFIG.SNAKES));

    for (let num = 1; num <= this.totalTiles; num++) {
      const { row, col } = this.getCoordsForNumber(num);
      const tile = new Tile({
        tileNumber: num,
        row,
        col,
        difficulty: this.getDifficultyForTile(num),
        ladderTo: GAME_CONFIG.LADDERS[num] || null,
        snakeTo: GAME_CONFIG.SNAKES[num] || null,
        isLadderEnd: ladderEnds.has(num),
        isSnakeTail: snakeTails.has(num),
      });
      this.tiles.push(tile);
      this.tileMap.set(num, tile);
    }
  }

  getTileByNumber(tileNumber) {
    return this.tileMap.get(tileNumber) || null;
  }

  /**
   * 在棋盤上方 SVG 圖層繪製生動立體的梯子與彎曲小蛇
   */
  drawSnakesAndLaddersSVG() {
    if (!this.svgOverlay || !this.container) return;

    const width = this.container.offsetWidth;
    const height = this.container.offsetHeight;
    if (width === 0 || height === 0) return;

    this.svgOverlay.setAttribute('viewBox', `0 0 ${width} ${height}`);
    this.svgOverlay.setAttribute('width', width);
    this.svgOverlay.setAttribute('height', height);

    const getCenter = (tileNum) => {
      const tile = this.getTileByNumber(tileNum);
      if (!tile || !tile.element) return null;
      return {
        x: tile.element.offsetLeft + tile.element.offsetWidth / 2,
        y: tile.element.offsetTop + tile.element.offsetHeight / 2,
      };
    };

    let svgContent = `
      <defs>
        <filter id="snl-shadow" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="1" dy="2" stdDeviation="2" flood-color="rgba(0,0,0,0.22)" />
        </filter>
      </defs>
    `;

    // 1. 繪製所有梯子 (木質暖色雙軌 + 橫階)
    for (const [startStr, endNum] of Object.entries(GAME_CONFIG.LADDERS)) {
      const startNum = Number(startStr);
      const p1 = getCenter(startNum);
      const p2 = getCenter(endNum);
      if (!p1 || !p2) continue;

      const dx = p2.x - p1.x;
      const dy = p2.y - p1.y;
      const len = Math.hypot(dx, dy);
      if (len < 1) continue;

      // 垂直於梯子方向的單位法向量
      const nx = (-dy / len) * 9;
      const ny = (dx / len) * 9;

      // 兩側梯柱
      const rail1 = `<line x1="${p1.x + nx}" y1="${p1.y + ny}" x2="${p2.x + nx}" y2="${p2.y + ny}" stroke="#C87A28" stroke-width="4.5" stroke-linecap="round" />`;
      const rail2 = `<line x1="${p1.x - nx}" y1="${p1.y - ny}" x2="${p2.x - nx}" y2="${p2.y - ny}" stroke="#C87A28" stroke-width="4.5" stroke-linecap="round" />`;
      const rail1Hi = `<line x1="${p1.x + nx}" y1="${p1.y + ny}" x2="${p2.x + nx}" y2="${p2.y + ny}" stroke="#F7B750" stroke-width="1.8" stroke-linecap="round" />`;
      const rail2Hi = `<line x1="${p1.x - nx}" y1="${p1.y - ny}" x2="${p2.x - nx}" y2="${p2.y - ny}" stroke="#F7B750" stroke-width="1.8" stroke-linecap="round" />`;

      // 中間橫踏階 (每 ~20px 一階)
      const steps = Math.max(3, Math.floor(len / 20));
      let rungs = '';
      for (let i = 1; i < steps; i++) {
        const t = i / steps;
        const cx = p1.x + dx * t;
        const cy = p1.y + dy * t;
        rungs += `<line x1="${cx + nx}" y1="${cy + ny}" x2="${cx - nx}" y2="${cy - ny}" stroke="#A65E18" stroke-width="3.5" stroke-linecap="round" />`;
      }

      svgContent += `<g filter="url(#snl-shadow)" opacity="0.88">${rungs}${rail1}${rail2}${rail1Hi}${rail2Hi}</g>`;
    }

    // 2. 繪製所有蛇 (S 型波浪蛇身 + 可愛蛇頭與眼睛)
    const snakePalette = [
      { body: '#FF6B8B', stripe: '#FFC2D1' },
      { body: '#9B59B6', stripe: '#E8DAEF' },
      { body: '#2ECC71', stripe: '#D5F5E3' },
      { body: '#FF8C42', stripe: '#FFE0B5' },
      { body: '#E74C3C', stripe: '#FADBD8' },
      { body: '#1ABC9C', stripe: '#D1F2EB' },
      { body: '#F39C12', stripe: '#FCF3CF' },
    ];

    let sIdx = 0;
    for (const [headStr, tailNum] of Object.entries(GAME_CONFIG.SNAKES)) {
      const headNum = Number(headStr);
      const pHead = getCenter(headNum);
      const pTail = getCenter(tailNum);
      if (!pHead || !pTail) continue;

      const palette = snakePalette[sIdx % snakePalette.length];
      sIdx++;

      const dx = pTail.x - pHead.x;
      const dy = pTail.y - pHead.y;
      const len = Math.hypot(dx, dy);
      const nx = -dy / (len || 1);
      const ny = dx / (len || 1);
      const waveAmp = Math.min(34, Math.max(18, len * 0.18));

      const c1x = pHead.x + dx * 0.33 + nx * waveAmp;
      const c1y = pHead.y + dy * 0.33 + ny * waveAmp;
      const c2x = pHead.x + dx * 0.66 - nx * waveAmp;
      const c2y = pHead.y + dy * 0.66 - ny * waveAmp;

      const pathD = `M ${pHead.x} ${pHead.y} C ${c1x} ${c1y}, ${c2x} ${c2y}, ${pTail.x} ${pTail.y}`;

      svgContent += `
        <g filter="url(#snl-shadow)" opacity="0.88">
          <path d="${pathD}" fill="none" stroke="${palette.body}" stroke-width="10" stroke-linecap="round" />
          <path d="${pathD}" fill="none" stroke="${palette.stripe}" stroke-width="4" stroke-dasharray="6 9" stroke-linecap="round" />
          <!-- 可愛蛇頭 -->
          <circle cx="${pHead.x}" cy="${pHead.y}" r="9" fill="${palette.body}" stroke="#FFFFFF" stroke-width="1.5" />
          <circle cx="${pHead.x - 3}" cy="${pHead.y - 2}" r="2.2" fill="#FFFFFF" />
          <circle cx="${pHead.x + 3}" cy="${pHead.y - 2}" r="2.2" fill="#FFFFFF" />
          <circle cx="${pHead.x - 3}" cy="${pHead.y - 2}" r="1" fill="#2C3E50" />
          <circle cx="${pHead.x + 3}" cy="${pHead.y - 2}" r="1" fill="#2C3E50" />
        </g>
      `;
    }

    this.svgOverlay.innerHTML = svgContent;
  }
}
