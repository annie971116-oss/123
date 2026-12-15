import { GAME_CONFIG } from '../config.js';
import { Tile } from './Tile.js';

/**
 * 蛇梯棋棋盤管理器 (100 格 10x10 蛇形排列 + 隨機合理蛇梯配置 + SVG 蛇梯繪製引擎)
 */
export class Board {
  constructor(containerElement, svgOverlayElement = null) {
    this.container = containerElement;
    this.svgOverlay = svgOverlayElement;
    this.cols = GAME_CONFIG.GRID_COLUMNS; // 10
    this.rows = GAME_CONFIG.GRID_ROWS;    // 10
    this.totalTiles = GAME_CONFIG.TOTAL_TILES; // 100
    this.tiles = [];
    this.tileMap = new Map();
    this.currentTheme = 'all';

    // 本局隨機生成的梯子與蛇配置 { startTile: endTile }
    this.ladders = {};
    this.snakes = {};
  }

  setTheme(themeId) {
    this.currentTheme = themeId || 'all';
  }

  /**
   * 根據格號 (1~100) 計算 10x10 蛇形網格座標 (row: 0..9, col: 0..9)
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
   * 依 20 格為一區間，建立精確百分比分佈的難度洗牌池（1~100格）
   * (1)  1~20格：50% 一星 (10題), 50% 二星 (10題)
   * (2) 21~40格：40% 一星 (8題),  40% 二星 (8題),  20% 三星 (4題)
   * (3) 41~60格：25% 一星 (5題),  40% 二星 (8題),  25% 三星 (5題), 10% 四星 (2題)
   * (4) 61~80格：10% 一星 (2題),  30% 二星 (6題),  30% 三星 (6題), 20% 四星 (4題), 10% 五星 (2題)
   * (5) 81~100格：10% 二星 (2題), 20% 三星 (4題),  35% 四星 (7題), 35% 五星 (7題)
   */
  generateBandDifficultyList() {
    const bands = [
      { 1: 10, 2: 10 },
      { 1: 8, 2: 8, 3: 4 },
      { 1: 5, 2: 8, 3: 5, 4: 2 },
      { 1: 2, 2: 6, 3: 6, 4: 4, 5: 2 },
      { 2: 2, 3: 4, 4: 7, 5: 7 },
    ];

    const result = [];
    for (const spec of bands) {
      const pool = [];
      for (const [starStr, count] of Object.entries(spec)) {
        const star = Number(starStr);
        for (let i = 0; i < count; i++) {
          pool.push(star);
        }
      }
      result.push(...this.shuffleArray(pool));
    }
    return result;
  }

  /**
   * 依格號取得備用難度
   */
  getDifficultyForTile(tileNumber) {
    if (tileNumber <= 20) return Math.random() < 0.5 ? 1 : 2;
    if (tileNumber <= 40) {
      const r = Math.random();
      return r < 0.4 ? 1 : r < 0.8 ? 2 : 3;
    }
    if (tileNumber <= 60) {
      const r = Math.random();
      return r < 0.25 ? 1 : r < 0.65 ? 2 : r < 0.9 ? 3 : 4;
    }
    if (tileNumber <= 80) {
      const r = Math.random();
      return r < 0.1 ? 1 : r < 0.4 ? 2 : r < 0.7 ? 3 : r < 0.9 ? 4 : 5;
    }
    const r = Math.random();
    return r < 0.1 ? 2 : r < 0.3 ? 3 : r < 0.65 ? 4 : 5;
  }

  /**
   * 洗牌輔助函式
   */
  shuffleArray(arr) {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  /**
   * 隨機且合理生成固定數量的梯子 (7 座) 與蛇 (7 條)
   * 規則：
   * 1. 避開起點(1)與終點(100)，且所有起終點 28 格互不重疊
   * 2. 跨度限制：每座梯子上升 1~3 列 (10~28 格)，每條蛇滑落 1~3 列 (10~28 格)，杜絕 10->96 等誇張跨越
   * 3. 水平偏移 <= 3 欄，視覺線條整齊易辨識，且分散於棋盤各區域
   */
  generateRandomSnakesAndLadders() {
    const ladderZones = [
      [3, 12],
      [13, 22],
      [23, 34],
      [35, 48],
      [49, 60],
      [61, 72],
      [73, 84],
    ];

    const snakeZones = [
      [14, 25],
      [26, 38],
      [39, 50],
      [51, 63],
      [64, 75],
      [76, 88],
      [89, 98],
    ];

    for (let attempt = 0; attempt < 80; attempt++) {
      const used = new Set([1, 100]);
      const ladders = {};
      const snakes = {};
      let failed = false;

      // 1. 生成 7 座梯子
      for (const [minS, maxS] of ladderZones) {
        const startCandidates = [];
        for (let n = minS; n <= maxS; n++) {
          if (!used.has(n)) startCandidates.push(n);
        }

        let placed = false;
        for (const start of this.shuffleArray(startCandidates)) {
          const sCoord = this.getCoordsForNumber(start);
          const endCandidates = [];
          const maxEnd = Math.min(99, start + 28);
          for (let end = start + 10; end <= maxEnd; end++) {
            if (used.has(end)) continue;
            const eCoord = this.getCoordsForNumber(end);
            const rowDiff = sCoord.row - eCoord.row; // 往上爬為正
            const colDiff = Math.abs(sCoord.col - eCoord.col);
            if (rowDiff >= 1 && rowDiff <= 3 && colDiff <= 3) {
              endCandidates.push(end);
            }
          }

          if (endCandidates.length > 0) {
            const chosenEnd = endCandidates[Math.floor(Math.random() * endCandidates.length)];
            ladders[start] = chosenEnd;
            used.add(start);
            used.add(chosenEnd);
            placed = true;
            break;
          }
        }

        if (!placed) {
          failed = true;
          break;
        }
      }

      if (failed) continue;

      // 2. 生成 7 條蛇
      for (const [minH, maxH] of snakeZones) {
        const headCandidates = [];
        for (let n = minH; n <= maxH; n++) {
          if (!used.has(n)) headCandidates.push(n);
        }

        let placed = false;
        for (const head of this.shuffleArray(headCandidates)) {
          const hCoord = this.getCoordsForNumber(head);
          const tailCandidates = [];
          const minTail = Math.max(2, head - 28);
          for (let tail = head - 10; tail >= minTail; tail--) {
            if (used.has(tail)) continue;
            const tCoord = this.getCoordsForNumber(tail);
            const rowDiff = tCoord.row - hCoord.row; // 往下滑為正
            const colDiff = Math.abs(hCoord.col - tCoord.col);
            if (rowDiff >= 1 && rowDiff <= 3 && colDiff <= 3) {
              tailCandidates.push(tail);
            }
          }

          if (tailCandidates.length > 0) {
            const chosenTail = tailCandidates[Math.floor(Math.random() * tailCandidates.length)];
            snakes[head] = chosenTail;
            used.add(head);
            used.add(chosenTail);
            placed = true;
            break;
          }
        }

        if (!placed) {
          failed = true;
          break;
        }
      }

      if (!failed) {
        return { ladders, snakes };
      }
    }

    // 安全備援配置
    return {
      ladders: { ...GAME_CONFIG.LADDERS },
      snakes: { ...GAME_CONFIG.SNAKES },
    };
  }

  /**
   * 生成 100 格蛇梯棋盤 (每次開局隨機配置梯子與蛇)
   */
  generate(themeId = null) {
    if (themeId) this.setTheme(themeId);
    const { ladders, snakes } = this.generateRandomSnakesAndLadders();
    this.ladders = ladders;
    this.snakes = snakes;
    const difficulties = this.generateBandDifficultyList();
    this.buildTiles(difficulties);
  }

  /**
   * 依據 this.ladders / this.snakes 與難度陣列建構 100 格實體
   */
  buildTiles(difficulties = null) {
    this.tiles = [];
    this.tileMap.clear();

    const ladderEnds = new Set(Object.values(this.ladders));
    const snakeTails = new Set(Object.values(this.snakes));

    for (let num = 1; num <= this.totalTiles; num++) {
      const { row, col } = this.getCoordsForNumber(num);
      const diff = Array.isArray(difficulties) && difficulties[num - 1]
        ? difficulties[num - 1]
        : this.getDifficultyForTile(num);

      const tile = new Tile({
        tileNumber: num,
        row,
        col,
        difficulty: diff,
        ladderTo: this.ladders[num] || null,
        snakeTo: this.snakes[num] || null,
        isLadderEnd: ladderEnds.has(num),
        isSnakeTail: snakeTails.has(num),
      });
      this.tiles.push(tile);
      this.tileMap.set(num, tile);
    }
  }

  /**
   * 匯出本局棋盤佈局 (供線上模式房主同步給訪客)
   */
  exportLayout() {
    return {
      ladders: this.ladders,
      snakes: this.snakes,
      difficulties: this.tiles.map((t) => t.difficulty),
    };
  }

  /**
   * 匯入遠端同步的棋盤佈局 (確保雙人看到完全一致的隨機蛇梯位置與難度)
   */
  importLayout({ ladders, snakes, difficulties }) {
    this.ladders = ladders || { ...GAME_CONFIG.LADDERS };
    this.snakes = snakes || { ...GAME_CONFIG.SNAKES };
    this.buildTiles(difficulties || null);
  }

  getTileByNumber(tileNumber) {
    return this.tileMap.get(tileNumber) || null;
  }

  /**
   * 在棋盤上方 SVG 圖層繪製本局隨機生成的梯子與彎曲小蛇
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
    for (const [startStr, endNum] of Object.entries(this.ladders)) {
      const startNum = Number(startStr);
      const p1 = getCenter(startNum);
      const p2 = getCenter(endNum);
      if (!p1 || !p2) continue;

      const dx = p2.x - p1.x;
      const dy = p2.y - p1.y;
      const len = Math.hypot(dx, dy);
      if (len < 1) continue;

      const nx = (-dy / len) * 9;
      const ny = (dx / len) * 9;

      const rail1 = `<line x1="${p1.x + nx}" y1="${p1.y + ny}" x2="${p2.x + nx}" y2="${p2.y + ny}" stroke="#C87A28" stroke-width="4.5" stroke-linecap="round" />`;
      const rail2 = `<line x1="${p1.x - nx}" y1="${p1.y - ny}" x2="${p2.x - nx}" y2="${p2.y - ny}" stroke="#C87A28" stroke-width="4.5" stroke-linecap="round" />`;
      const rail1Hi = `<line x1="${p1.x + nx}" y1="${p1.y + ny}" x2="${p2.x + nx}" y2="${p2.y + ny}" stroke="#F7B750" stroke-width="1.8" stroke-linecap="round" />`;
      const rail2Hi = `<line x1="${p1.x - nx}" y1="${p1.y - ny}" x2="${p2.x - nx}" y2="${p2.y - ny}" stroke="#F7B750" stroke-width="1.8" stroke-linecap="round" />`;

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
    for (const [headStr, tailNum] of Object.entries(this.snakes)) {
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
