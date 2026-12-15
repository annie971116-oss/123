import { GAME_CONFIG } from '../config.js';

/**
 * 遊戲 HUD 資訊儀表板管理器 - 蛇梯棋版
 * 顯示雙方目前位置 (第 X / 100 格)、進度條、已用時間、當前回合與回到主畫面按鈕 (已移除所有技能欄)
 */
export class HUD {
  constructor({ onReturnMenuClick = () => {} } = {}) {
    this.onReturnMenuClick = onReturnMenuClick;

    this.timerEl = document.getElementById('hud-timer');
    this.turnBadgeEl = document.getElementById('hud-turn-badge');
    this.stageBadgeEl = document.getElementById('hud-stage-badge');

    // 左側：玩家 1
    this.p1CardEl = document.querySelector('.p1-card');
    this.p1AvatarEl = document.getElementById('p1-avatar');
    this.p1NameEl = document.getElementById('p1-name');
    this.p1PosEl = document.getElementById('p1-position');
    this.p1ProgressEl = document.getElementById('p1-progress-bar');

    // 右側：玩家 2
    this.p2CardEl = document.querySelector('.p2-card');
    this.p2AvatarEl = document.getElementById('p2-avatar');
    this.p2NameEl = document.getElementById('p2-name');
    this.p2PosEl = document.getElementById('p2-position');
    this.p2ProgressEl = document.getElementById('p2-progress-bar');

    // 戰況快訊橫幅
    this.combatBannerEl = document.getElementById('combat-banner');
    this.bannerTimer = null;

    this.btnReturnMenu = document.getElementById('btn-return-menu');
    if (this.btnReturnMenu) {
      this.btnReturnMenu.addEventListener('click', (e) => {
        e.preventDefault();
        this.onReturnMenuClick();
      });
    }
  }

  /**
   * 設定關卡主題標籤顯示
   */
  setStageTheme(themeKey) {
    const theme = GAME_CONFIG.THEMES[themeKey] || GAME_CONFIG.THEMES.all;
    if (this.stageBadgeEl) {
      this.stageBadgeEl.innerHTML = `<span class="badge-icon">${theme.icon}</span> 主題：${theme.name}`;
      this.stageBadgeEl.title = theme.desc;
    }
  }

  /**
   * 初始化雙方身分與頭像名稱
   */
  setupPlayers(player1, player2) {
    if (this.p1AvatarEl) this.p1AvatarEl.textContent = player1.faction.avatar;
    if (this.p1NameEl) this.p1NameEl.textContent = player1.faction.name;

    if (this.p2AvatarEl) this.p2AvatarEl.textContent = player2.faction.avatar;
    if (this.p2NameEl) this.p2NameEl.textContent = player2.faction.name;

    this.updateStats(player1, player2);
  }

  /**
   * 更新雙方目前位置 (第 X / 100 格) 與進度條
   */
  updateStats(p1, p2) {
    if (!p1 || !p2) return;

    if (this.p1PosEl) {
      this.p1PosEl.textContent = `第 ${p1.position} / 100 格`;
    }
    if (this.p1ProgressEl) {
      this.p1ProgressEl.style.width = `${p1.position}%`;
    }

    if (this.p2PosEl) {
      this.p2PosEl.textContent = `第 ${p2.position} / 100 格`;
    }
    if (this.p2ProgressEl) {
      this.p2ProgressEl.style.width = `${p2.position}%`;
    }
  }

  /**
   * 更新經過時間顯示 (MM:SS)
   */
  updateTimer(elapsedSeconds) {
    if (!this.timerEl) return;
    const minutes = Math.floor(elapsedSeconds / 60);
    const seconds = elapsedSeconds % 60;
    this.timerEl.textContent = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }

  /**
   * 更新當前回合引導與玩家卡片高亮
   */
  updateTurnBadge(currentTurnFaction, p1FactionId, gameMode) {
    const isP1Turn = currentTurnFaction === p1FactionId;
    this.p1CardEl?.classList.toggle('active-turn', isP1Turn);
    this.p2CardEl?.classList.toggle('active-turn', !isP1Turn);

    if (!this.turnBadgeEl) return;
    const faction = GAME_CONFIG.FACTIONS[currentTurnFaction] || GAME_CONFIG.FACTIONS.cat;

    if (gameMode === 'ai' && !isP1Turn) {
      this.turnBadgeEl.innerHTML = `${faction.avatar} 電腦【${faction.name}】思考擲骰中...`;
      this.turnBadgeEl.className = `turn-pill pill-${currentTurnFaction}`;
    } else if (gameMode === 'online' && !isP1Turn) {
      this.turnBadgeEl.innerHTML = `${faction.avatar} 等待對手【${faction.name}】擲骰中...`;
      this.turnBadgeEl.className = `turn-pill pill-${currentTurnFaction}`;
    } else {
      this.turnBadgeEl.innerHTML = `${faction.avatar} 現在輪到【${faction.name}】擲骰前進！`;
      this.turnBadgeEl.className = `turn-pill pill-${currentTurnFaction}`;
    }
  }

  /**
   * 彈出戰況動態橫幅快訊
   */
  showCombatBanner(message, type = 'info', duration = 3000) {
    if (!this.combatBannerEl) return;

    if (this.bannerTimer) {
      clearTimeout(this.bannerTimer);
    }

    this.combatBannerEl.className = `combat-banner banner-${type} pop-in`;
    this.combatBannerEl.innerHTML = message;
    this.combatBannerEl.classList.remove('hidden');

    this.bannerTimer = setTimeout(() => {
      this.combatBannerEl.classList.add('hidden');
    }, duration);
  }
}
