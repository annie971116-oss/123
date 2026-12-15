/**
 * 蛇梯棋格子實體 (Tile Entity)
 * 對應 1 ~ 100 號蛇形格位，顯示格號、蛇/梯起終點標記與棋子停駐區
 */
export class Tile {
  constructor({
    tileNumber,
    col,
    row,
    difficulty = 1,
    ladderTo = null,
    snakeTo = null,
    isLadderEnd = false,
    isSnakeTail = false,
  }) {
    this.id = `snl_${tileNumber}`;
    this.tileNumber = tileNumber; // 1 ~ 100
    this.col = col;               // 0 ~ 9
    this.row = row;               // 0 ~ 9 (0 為頂排 100..91, 9 為底排 1..10)
    this.difficulty = difficulty; // 題目難度 1 ~ 5

    this.ladderTo = ladderTo;     // 梯子終點格號 (若有梯子由此格向上)
    this.snakeTo = snakeTo;       // 蛇尾終點格號 (若有蛇頭於此格向下)
    this.isLadderEnd = isLadderEnd;
    this.isSnakeTail = isSnakeTail;

    this.isStart = tileNumber === 1;
    this.isFinish = tileNumber === 100;

    this.element = null;
  }

  /**
   * 渲染格子內容與停駐棋子
   * @param {Array<{factionId: string, avatar: string, name: string}>} pawnsHere
   * @param {boolean} isHighlighted - 是否為當前正在作答或剛抵達的焦點格子
   */
  render(pawnsHere = [], isHighlighted = false) {
    if (!this.element) return;

    this.element.className = 'snl-tile';
    this.element.style.gridColumn = `${this.col + 1}`;
    this.element.style.gridRow = `${this.row + 1}`;

    // 棋盤交叉淡色視覺
    const colorBand = (this.row + this.col) % 4;
    this.element.classList.add(`band-${colorBand}`);

    if (this.isStart) this.element.classList.add('tile-start');
    if (this.isFinish) this.element.classList.add('tile-finish');
    if (this.ladderTo) this.element.classList.add('tile-ladder-start');
    if (this.snakeTo) this.element.classList.add('tile-snake-head');
    if (isHighlighted) this.element.classList.add('tile-active-target');

    // 格子特殊標記
    let specialTag = '';
    if (this.isStart) {
      specialTag = `<div class="snl-badge badge-start">🏁 起點</div>`;
    } else if (this.isFinish) {
      specialTag = `<div class="snl-badge badge-finish">👑 終點</div>`;
    } else if (this.ladderTo) {
      specialTag = `<div class="snl-badge badge-ladder" title="梯子格！答對題目可沿梯爬升至第 ${this.ladderTo} 格，答錯則停留本格">🪜▲${this.ladderTo}</div>`;
    } else if (this.snakeTo) {
      specialTag = `<div class="snl-badge badge-snake" title="蛇頭格！答對題目可閃避小蛇停留本格，答錯將滑落至第 ${this.snakeTo} 格">🐍▼${this.snakeTo}</div>`;
    }

    // 棋子顯示
    let pawnsHtml = '';
    if (pawnsHere.length > 0) {
      const tokens = pawnsHere
        .map(
          (p) =>
            `<span class="pawn-token pawn-${p.factionId}" title="${p.name} (第 ${this.tileNumber} 格)">${p.avatar}</span>`
        )
        .join('');
      pawnsHtml = `<div class="tile-pawns">${tokens}</div>`;
    }

    this.element.innerHTML = `
      <div class="snl-num">${this.tileNumber}</div>
      ${specialTag}
      ${pawnsHtml}
    `;
  }
}
