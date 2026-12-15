import { GAME_CONFIG } from './config.js?v=5.0';
import { questionManager } from './data/questions.js?v=5.0';
import { AudioSystem } from './core/AudioSystem.js?v=5.0';
import { GameLoop } from './core/GameLoop.js?v=5.0';
import { RoomManager } from './systems/RoomManager.js?v=5.0';
import { AISystem } from './systems/AISystem.js?v=5.0';
import { Player } from './entities/Player.js?v=5.0';
import { Board } from './entities/Board.js?v=5.0';
import { HUD } from './ui/HUD.js?v=5.0';
import { QuizModal } from './ui/QuizModal.js?v=5.0';
import { Menu } from './ui/Menu.js?v=5.0';

/**
 * 貓狗大戰：知識王蛇梯棋 - 主控制器 (Main Application Controller)
 * 100 格蛇梯棋、骰子決定步數、知識王題庫作答 (題目上方顯示題目類型)
 * 答對待在格子上並觸發梯子/小蛇、答錯退回原本格子、最先到達第 100 格者獲勝 (無技能)
 */
class GameApp {
  constructor() {
    this.audio = new AudioSystem();
    this.roomManager = new RoomManager();

    this.hud = new HUD({
      onReturnMenuClick: () => this.quitToMainMenu(),
    });

    this.boardEl = document.getElementById('game-board');
    this.boardSvgEl = document.getElementById('board-svg-overlay');
    this.board = new Board(this.boardEl, this.boardSvgEl);

    this.quizModal = new QuizModal();

    this.gameLoop = new GameLoop({
      onTick: (elapsedSeconds) => this.hud.updateTimer(elapsedSeconds),
    });

    this.menu = new Menu({
      audioSystem: this.audio,
      roomManager: this.roomManager,
      onStartGame: (params) => this.startGame(params),
    });

    // 骰子控制介面 DOM
    this.diceCubeEl = document.getElementById('dice-cube');
    this.diceFaceEl = document.getElementById('dice-face');
    this.diceStatusTitleEl = document.getElementById('dice-status-title');
    this.diceStatusDescEl = document.getElementById('dice-status-desc');
    this.btnRollDice = document.getElementById('btn-roll-dice');

    // 對戰狀態
    this.gameMode = 'ai'; // 'ai' | 'online' | 'hotseat'
    this.selectedStage = 'all';
    this.aiDifficulty = 'normal';
    this.myFaction = 'cat';
    this.opponentFaction = 'dog';
    this.myPlayer = null;
    this.opponentPlayer = null;
    this.players = {};
    this.currentTurnFaction = 'cat';
    this.highlightedTileNum = null;
    this.isHost = true;
    this.isGameOver = false;
    this.isTurnBusy = false;

    this.aiSystem = null;
    this.aiPendingTimer = null;

    this.initDiceListener();
    window.addEventListener('resize', () => {
      if (!this.isGameOver && this.board.tiles.length > 0) {
        this.board.drawSnakesAndLaddersSVG();
      }
    });
  }

  init() {
    this.audio.init();
    this.initQuitModal();
    this.menu.showMenu();
  }

  initDiceListener() {
    if (this.btnRollDice) {
      this.btnRollDice.addEventListener('click', () => {
        if (this.isGameOver || this.isTurnBusy) return;
        this.handleHumanRollClick();
      });
    }
  }

  /**
   * 初始化「回到主畫面」按鈕與確認彈窗
   */
  initQuitModal() {
    const btnQuitGame = document.getElementById('btn-return-menu');
    if (btnQuitGame) {
      btnQuitGame.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.audio.playClick();
        const quitModal = document.getElementById('quit-modal');
        if (quitModal) {
          quitModal.classList.remove('hidden');
        } else {
          this.quitToMainMenu();
        }
      });
    }

    const btnConfirmQuit = document.getElementById('btn-confirm-quit');
    if (btnConfirmQuit) {
      btnConfirmQuit.addEventListener('click', () => {
        this.audio.playClick();
        const quitModal = document.getElementById('quit-modal');
        if (quitModal) quitModal.classList.add('hidden');
        this.quitToMainMenu();
      });
    }

    const btnCancelQuit = document.getElementById('btn-cancel-quit');
    if (btnCancelQuit) {
      btnCancelQuit.addEventListener('click', () => {
        this.audio.playClick();
        const quitModal = document.getElementById('quit-modal');
        if (quitModal) quitModal.classList.add('hidden');
      });
    }
  }

  /**
   * 立即結束戰局並返回主畫面
   */
  quitToMainMenu() {
    this.isGameOver = true;
    this.isTurnBusy = false;

    if (this.aiPendingTimer) {
      clearTimeout(this.aiPendingTimer);
      this.aiPendingTimer = null;
    }
    if (this.aiSystem) {
      this.aiSystem.stop();
      this.aiSystem = null;
    }

    this.gameLoop.stop();
    this.audio.stopBGM();
    this.quizModal.close();

    const quitModal = document.getElementById('quit-modal');
    if (quitModal) quitModal.classList.add('hidden');

    const gameOverModal = document.getElementById('gameover-modal');
    if (gameOverModal) gameOverModal.classList.add('hidden');

    if (this.gameMode === 'online' && this.roomManager.isConnected) {
      try {
        this.roomManager.send({ type: 'REMOTE_SURRENDER' });
      } catch (e) {}
      this.roomManager.cleanup();
    }

    this.menu.showMenu();
  }

  /**
   * 啟動新蛇梯棋戰局
   */
  startGame({ mode, stage = 'all', aiDifficulty = 'normal', avatar = 'cat', isHost = true }) {
    this.gameMode = mode;
    this.selectedStage = stage;
    this.aiDifficulty = aiDifficulty;
    this.isHost = isHost;
    this.isGameOver = false;
    this.isTurnBusy = false;
    this.highlightedTileNum = null;

    if (this.aiPendingTimer) {
      clearTimeout(this.aiPendingTimer);
      this.aiPendingTimer = null;
    }
    if (this.aiSystem) {
      this.aiSystem.stop();
      this.aiSystem = null;
    }

    questionManager.setTheme(this.selectedStage);
    questionManager.resetSession();
    this.board.setTheme(this.selectedStage);
    this.hud.setStageTheme(this.selectedStage);

    if (this.gameMode === 'online') {
      this.setupOnlineGame({ avatar, isHost });
    } else if (this.gameMode === 'hotseat') {
      this.setupHotseatGame({ avatar });
    } else {
      this.setupAIGame({ avatar });
    }
  }

  /**
   * 單人電腦對抗模式
   */
  setupAIGame({ avatar }) {
    this.myFaction = avatar;
    this.opponentFaction = avatar === 'cat' ? 'dog' : 'cat';

    this.myPlayer = new Player(this.myFaction);
    this.opponentPlayer = new Player(this.opponentFaction);
    this.players = {
      [this.myFaction]: this.myPlayer,
      [this.opponentFaction]: this.opponentPlayer,
    };
    this.currentTurnFaction = this.myFaction;

    this.board.generate(this.selectedStage);
    this.hud.setupPlayers(this.myPlayer, this.opponentPlayer);
    this.hud.updateTurnBadge(this.currentTurnFaction, this.myFaction, this.gameMode);
    this.renderBoard();
    this.updateDicePanel();

    this.gameLoop.start();
    this.aiSystem = new AISystem(this.aiDifficulty);
    this.aiSystem.start();

    const themeName = GAME_CONFIG.THEMES[this.selectedStage]?.name || '全能知識王擂台';
    this.hud.showCombatBanner(
      `🎲 【${themeName}】蛇梯棋開跑！擲骰前進並答對題目，最先抵達第 100 格獲勝！`,
      'info',
      4500
    );
  }

  /**
   * 雙人同機輪流對戰模式
   */
  setupHotseatGame({ avatar }) {
    this.myFaction = avatar;
    this.opponentFaction = avatar === 'cat' ? 'dog' : 'cat';

    this.myPlayer = new Player(this.myFaction);
    this.opponentPlayer = new Player(this.opponentFaction);
    this.players = {
      [this.myFaction]: this.myPlayer,
      [this.opponentFaction]: this.opponentPlayer,
    };
    this.currentTurnFaction = this.myFaction;

    this.board.generate(this.selectedStage);
    this.hud.setupPlayers(this.myPlayer, this.opponentPlayer);
    this.hud.updateTurnBadge(this.currentTurnFaction, this.myFaction, this.gameMode);
    this.renderBoard();
    this.updateDicePanel();

    this.gameLoop.start();
    this.hud.showCombatBanner(
      '👥 雙人同機蛇梯棋開始！雙方輪流擲骰並作答，最先抵達第 100 格獲勝！',
      'info',
      4500
    );
  }

  /**
   * 雙人線上 P2P 即時對戰模式
   */
  setupOnlineGame({ avatar, isHost }) {
    this.isHost = isHost;
    this.myFaction = avatar;
    this.opponentFaction = avatar === 'cat' ? 'dog' : 'cat';

    this.myPlayer = new Player(this.myFaction);
    this.opponentPlayer = new Player(this.opponentFaction);
    this.players = {
      [this.myFaction]: this.myPlayer,
      [this.opponentFaction]: this.opponentPlayer,
    };

    // 房主先行擲骰
    this.currentTurnFaction = isHost ? this.myFaction : this.opponentFaction;

    this.roomManager.onMessageCallback = (msg) => this.handleNetworkMessage(msg);
    this.roomManager.onDisconnectedCallback = () => {
      if (!this.isGameOver) {
        this.hud.showCombatBanner('⚠️ 對手已中斷連線！', 'bomb', 6000);
      }
    };

    this.board.generate(this.selectedStage);
    this.hud.setupPlayers(this.myPlayer, this.opponentPlayer);
    this.hud.updateTurnBadge(this.currentTurnFaction, this.myFaction, this.gameMode);
    this.renderBoard();
    this.updateDicePanel();
    this.gameLoop.start();

    if (isHost) {
      this.roomManager.send({
        type: 'GAME_SYNC_START',
        stage: this.selectedStage,
        hostFaction: this.myFaction,
        guestFaction: this.opponentFaction,
      });
      this.hud.showCombatBanner('🎲 雙人線上蛇梯棋開戰！由房主先擲骰！', 'golden', 4000);
    } else {
      this.roomManager.send({ type: 'REQUEST_SYNC_START' });
      this.hud.showCombatBanner('🟢 連線成功！等待房主先行擲骰！', 'info', 3500);
    }
  }

  /**
   * 處理線上 P2P 同步訊息
   */
  async handleNetworkMessage(msg) {
    if (this.isGameOver || !msg) return;

    switch (msg.type) {
      case 'REQUEST_SYNC_START': {
        if (this.isHost) {
          this.roomManager.send({
            type: 'GAME_SYNC_START',
            stage: this.selectedStage,
            hostFaction: this.myFaction,
            guestFaction: this.opponentFaction,
          });
        }
        break;
      }

      case 'GAME_SYNC_START': {
        if (!this.isHost) {
          this.selectedStage = msg.stage || 'all';
          questionManager.setTheme(this.selectedStage);
          this.board.setTheme(this.selectedStage);
          this.hud.setStageTheme(this.selectedStage);

          this.myFaction = msg.guestFaction;
          this.opponentFaction = msg.hostFaction;

          this.myPlayer = new Player(this.myFaction);
          this.opponentPlayer = new Player(this.opponentFaction);
          this.players = {
            [this.myFaction]: this.myPlayer,
            [this.opponentFaction]: this.opponentPlayer,
          };
          this.currentTurnFaction = this.opponentFaction; // 房主先攻

          this.board.generate(this.selectedStage);
          this.hud.setupPlayers(this.myPlayer, this.opponentPlayer);
          this.hud.updateTurnBadge(this.currentTurnFaction, this.myFaction, this.gameMode);
          this.renderBoard();
          this.updateDicePanel();
        }
        break;
      }

      case 'SNL_DICE_ROLLED': {
        const remoteActor = this.players[msg.factionId];
        if (!remoteActor) break;
        this.isTurnBusy = true;
        this.updateDicePanel();
        this.hud.showCombatBanner(
          `${remoteActor.faction.avatar} 對手擲出了 ${msg.dice} 點，正在前往第 #${msg.landedPos} 格並作答題目...`,
          'info',
          3500
        );
        await this.animateDice(msg.dice);
        await this.animateHop(remoteActor, msg.prevPos, msg.landedPos);
        break;
      }

      case 'SNL_TURN_RESOLVED': {
        const remoteActor = this.players[msg.factionId];
        if (!remoteActor) break;

        remoteActor.correctCount = msg.correctCount;
        remoteActor.wrongCount = msg.wrongCount;

        if (msg.correct) {
          remoteActor.position = msg.landedPos;
          if (msg.finalPos !== msg.landedPos) {
            if (msg.finalPos > msg.landedPos) {
              this.audio.playLadder();
              this.hud.showCombatBanner(
                `🪜 對手答對並踩中梯子！直上第 #${msg.finalPos} 格！`,
                'golden',
                3500
              );
            } else {
              this.audio.playSnake();
              this.hud.showCombatBanner(
                `🐍 對手雖然答對，但踩中蛇頭滑落至第 #${msg.finalPos} 格！`,
                'bomb',
                3500
              );
            }
            await this.sleep(300);
          } else {
            this.audio.playCorrect();
            this.hud.showCombatBanner(
              `✅ 對手答對了，順利停留在第 #${msg.finalPos} 格！`,
              'info',
              2800
            );
          }
          remoteActor.position = msg.finalPos;
        } else {
          this.audio.playWrong();
          this.hud.showCombatBanner(
            `❌ 對手答錯了，退回原本的第 #${msg.prevPos} 格！`,
            'info',
            2800
          );
          await this.animateRetreat(remoteActor, msg.landedPos, msg.prevPos);
        }

        this.highlightedTileNum = null;
        this.hud.updateStats(this.myPlayer, this.opponentPlayer);
        this.renderBoard();

        if (msg.didWin || remoteActor.position === 100) {
          this.handleVictory(remoteActor);
          return;
        }

        this.currentTurnFaction = msg.nextTurn;
        this.isTurnBusy = false;
        this.hud.updateTurnBadge(this.currentTurnFaction, this.myFaction, this.gameMode);
        this.updateDicePanel();
        break;
      }

      case 'REMOTE_SURRENDER': {
        this.hud.showCombatBanner('🏆 對手已退出本局戰鬥！', 'golden', 4000);
        setTimeout(() => this.quitToMainMenu(), 2200);
        break;
      }
    }
  }

  /**
   * 繪製 100 格蛇梯棋盤並重新計算 SVG 蛇梯圖層
   */
  renderBoard() {
    if (!this.boardEl) return;
    this.boardEl.innerHTML = '';

    for (const tile of this.board.tiles) {
      const el = document.createElement('div');
      tile.element = el;

      const pawnsHere = [];
      if (this.myPlayer && this.myPlayer.position === tile.tileNumber) {
        pawnsHere.push({
          factionId: this.myPlayer.factionId,
          avatar: this.myPlayer.faction.avatar,
          name: this.myPlayer.faction.name,
        });
      }
      if (this.opponentPlayer && this.opponentPlayer.position === tile.tileNumber) {
        pawnsHere.push({
          factionId: this.opponentPlayer.factionId,
          avatar: this.opponentPlayer.faction.avatar,
          name: this.opponentPlayer.faction.name,
        });
      }

      const isHighlighted = this.highlightedTileNum === tile.tileNumber;
      tile.render(pawnsHere, isHighlighted);
      this.boardEl.appendChild(el);
    }

    // 等待 Grid 排版後繪製 SVG 蛇與梯子
    requestAnimationFrame(() => {
      this.board.drawSnakesAndLaddersSVG();
    });
  }

  /**
   * 更新擲骰子控制面板狀態
   */
  updateDicePanel() {
    const actor = this.players[this.currentTurnFaction];
    if (!actor) return;

    const canHumanRoll =
      !this.isGameOver &&
      !this.isTurnBusy &&
      (this.gameMode === 'hotseat' || this.currentTurnFaction === this.myFaction);

    if (this.btnRollDice) {
      this.btnRollDice.disabled = !canHumanRoll;
      this.btnRollDice.classList.toggle('pulse', canHumanRoll);
      if (canHumanRoll) {
        this.btnRollDice.textContent = `🎲 ${actor.faction.avatar} 擲骰子前進！`;
      } else if (this.isTurnBusy) {
        this.btnRollDice.textContent = '⏳ 行動進行中...';
      } else {
        this.btnRollDice.textContent = '⏳ 等待對方行動...';
      }
    }

    if (this.diceStatusTitleEl && !this.isTurnBusy) {
      this.diceStatusTitleEl.textContent = `${actor.faction.avatar} 目前回合：【${actor.faction.name}】（位於第 ${actor.position} 格）`;
    }
    if (this.diceStatusDescEl && !this.isTurnBusy) {
      this.diceStatusDescEl.textContent = canHumanRoll
        ? '點擊右側按鈕擲骰子，答對題目留在格子上，答錯退回原格！'
        : `正在等待 ${actor.faction.name} 擲骰並作答...`;
    }
  }

  /**
   * 玩家點擊擲骰子按鈕
   */
  async handleHumanRollClick() {
    if (this.isGameOver || this.isTurnBusy) return;
    if (this.gameMode !== 'hotseat' && this.currentTurnFaction !== this.myFaction) return;

    const actor = this.players[this.currentTurnFaction];
    if (!actor) return;

    this.isTurnBusy = true;
    this.updateDicePanel();

    const dice = Math.floor(Math.random() * 6) + 1;
    const prevPos = actor.position;
    const landedPos = Math.min(GAME_CONFIG.TOTAL_TILES, prevPos + dice);

    actor.prevPosition = prevPos;
    actor.lastDice = dice;

    if (this.diceStatusTitleEl) {
      this.diceStatusTitleEl.textContent = `${actor.faction.avatar} 【${actor.faction.name}】擲出了 ${dice} 點！`;
    }
    if (this.diceStatusDescEl) {
      this.diceStatusDescEl.textContent = `從第 #${prevPos} 格前進至第 #${landedPos} 格...`;
    }

    if (this.gameMode === 'online') {
      this.roomManager.send({
        type: 'SNL_DICE_ROLLED',
        factionId: actor.factionId,
        dice,
        prevPos,
        landedPos,
      });
    }

    // 1. 骰子滾動動畫
    await this.animateDice(dice);
    if (this.isGameOver) return;

    // 2. 棋子逐格跳躍移動
    await this.animateHop(actor, prevPos, landedPos);
    if (this.isGameOver) return;

    // 3. 抵達格子後彈出知識王題目
    const landedTile = this.board.getTileByNumber(landedPos);
    const question = questionManager.getUniqueQuestion(landedTile.difficulty);

    const result = await this.quizModal.askQuestion(question, landedTile, actor.factionId, prevPos);
    if (this.isGameOver) return;

    // 4. 判定答題結果：答對留在格子（並檢查蛇/梯），答錯回到原本格子
    if (result.correct) {
      actor.correctCount += 1;
      actor.position = landedPos;

      if (landedTile.ladderTo) {
        actor.ladderCount += 1;
        const targetUp = landedTile.ladderTo;
        this.audio.playLadder();
        this.hud.showCombatBanner(
          `🪜 太幸運啦！${actor.faction.avatar} 答對並踩中梯子，直上第 #${targetUp} 格！`,
          'golden',
          3800
        );
        await this.sleep(400);
        if (this.isGameOver) return;
        actor.position = targetUp;
      } else if (landedTile.snakeTo) {
        actor.snakeCount += 1;
        const targetDown = landedTile.snakeTo;
        this.audio.playSnake();
        this.hud.showCombatBanner(
          `🐍 哎呀！${actor.faction.avatar} 留在第 #${landedPos} 格遇到小蛇，滑落至第 #${targetDown} 格！`,
          'bomb',
          3800
        );
        await this.sleep(400);
        if (this.isGameOver) return;
        actor.position = targetDown;
      } else {
        this.hud.showCombatBanner(
          `✅ 答對了！${actor.faction.avatar} 成功待在第 #${landedPos} 格！`,
          'info',
          2800
        );
      }
    } else {
      actor.wrongCount += 1;
      this.hud.showCombatBanner(
        `❌ 答錯了！${actor.faction.avatar} 退回原本的第 #${prevPos} 格！`,
        'bomb',
        3000
      );
      await this.animateRetreat(actor, landedPos, prevPos);
      if (this.isGameOver) return;
    }

    this.highlightedTileNum = null;
    this.hud.updateStats(this.myPlayer, this.opponentPlayer);
    this.renderBoard();

    const didWin = actor.position >= GAME_CONFIG.TOTAL_TILES;
    const nextTurn = actor.factionId === 'cat' ? 'dog' : 'cat';

    if (this.gameMode === 'online') {
      this.roomManager.send({
        type: 'SNL_TURN_RESOLVED',
        factionId: actor.factionId,
        correct: result.correct,
        prevPos,
        landedPos,
        finalPos: actor.position,
        correctCount: actor.correctCount,
        wrongCount: actor.wrongCount,
        didWin,
        nextTurn,
      });
    }

    if (didWin) {
      this.handleVictory(actor);
      return;
    }

    // 切換回合
    this.currentTurnFaction = nextTurn;
    this.isTurnBusy = false;
    this.hud.updateTurnBadge(this.currentTurnFaction, this.myFaction, this.gameMode);
    this.updateDicePanel();

    if (this.gameMode === 'ai' && this.currentTurnFaction === this.opponentFaction) {
      this.runAITurn();
    }
  }

  /**
   * 電腦 AI 回合自動流程：擲骰 -> 跳步 -> 知識王判定 -> 停留/爬梯/滑蛇或退回原格
   */
  runAITurn() {
    if (this.isGameOver || !this.aiSystem || this.gameMode !== 'ai') return;

    this.isTurnBusy = true;
    this.updateDicePanel();

    const rollDelay = this.aiSystem.getRollDelay();
    this.aiPendingTimer = setTimeout(async () => {
      if (this.isGameOver) return;

      const aiPlayer = this.opponentPlayer;
      const dice = Math.floor(Math.random() * 6) + 1;
      const prevPos = aiPlayer.position;
      const landedPos = Math.min(GAME_CONFIG.TOTAL_TILES, prevPos + dice);

      if (this.diceStatusTitleEl) {
        this.diceStatusTitleEl.textContent = `${aiPlayer.faction.avatar} 電腦【${aiPlayer.faction.name}】擲出了 ${dice} 點！`;
      }
      if (this.diceStatusDescEl) {
        this.diceStatusDescEl.textContent = `前往第 #${landedPos} 格並挑戰知識王題目中...`;
      }

      await this.animateDice(dice);
      if (this.isGameOver) return;

      await this.animateHop(aiPlayer, prevPos, landedPos);
      if (this.isGameOver) return;

      const landedTile = this.board.getTileByNumber(landedPos);
      const question = questionManager.getUniqueQuestion(landedTile.difficulty);

      this.hud.showCombatBanner(
        `🤖 電腦到達第 #${landedPos} 格（${question.categoryIcon} ${question.categoryName}），思考作答中...`,
        'info',
        2500
      );

      await this.sleep(this.aiSystem.getAnswerDelay());
      if (this.isGameOver) return;

      const isCorrect = this.aiSystem.decideAnswer(question.difficulty);

      if (isCorrect) {
        aiPlayer.correctCount += 1;
        aiPlayer.position = landedPos;

        if (landedTile.ladderTo) {
          aiPlayer.ladderCount += 1;
          this.audio.playLadder();
          this.hud.showCombatBanner(
            `🪜 電腦答對了第 #${landedPos} 格【${question.categoryName}】，踩中梯子爬升至第 #${landedTile.ladderTo} 格！`,
            'golden',
            3500
          );
          await this.sleep(400);
          if (this.isGameOver) return;
          aiPlayer.position = landedTile.ladderTo;
        } else if (landedTile.snakeTo) {
          aiPlayer.snakeCount += 1;
          this.audio.playSnake();
          this.hud.showCombatBanner(
            `🐍 電腦答對了第 #${landedPos} 格，但不慎踩中蛇頭滑落至第 #${landedTile.snakeTo} 格！`,
            'info',
            3500
          );
          await this.sleep(400);
          if (this.isGameOver) return;
          aiPlayer.position = landedTile.snakeTo;
        } else {
          this.audio.playCorrect();
          this.hud.showCombatBanner(
            `✅ 電腦答對【${question.categoryName}】題目，穩穩待在第 #${landedPos} 格！`,
            'info',
            2800
          );
        }
      } else {
        aiPlayer.wrongCount += 1;
        this.audio.playWrong();
        this.hud.showCombatBanner(
          `❌ 哈哈！電腦答錯了【${question.categoryName}】題目，退回第 #${prevPos} 格！`,
          'golden',
          3200
        );
        await this.animateRetreat(aiPlayer, landedPos, prevPos);
        if (this.isGameOver) return;
      }

      this.highlightedTileNum = null;
      this.hud.updateStats(this.myPlayer, this.opponentPlayer);
      this.renderBoard();

      if (aiPlayer.position >= GAME_CONFIG.TOTAL_TILES) {
        this.handleVictory(aiPlayer);
        return;
      }

      // 輪回玩家
      this.currentTurnFaction = this.myFaction;
      this.isTurnBusy = false;
      this.hud.updateTurnBadge(this.currentTurnFaction, this.myFaction, this.gameMode);
      this.updateDicePanel();
    }, rollDelay);
  }

  /**
   * 骰子翻滾動畫 (顯示點數圖案 ⚀~⚅)
   */
  async animateDice(finalValue) {
    const faces = ['⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];
    this.audio.playDice();
    if (this.diceCubeEl) this.diceCubeEl.classList.add('rolling');

    for (let i = 0; i < 8; i++) {
      if (this.isGameOver) break;
      const randFace = faces[Math.floor(Math.random() * 6)];
      if (this.diceFaceEl) this.diceFaceEl.textContent = randFace;
      await this.sleep(75);
    }

    if (this.diceCubeEl) this.diceCubeEl.classList.remove('rolling');
    if (this.diceFaceEl) this.diceFaceEl.textContent = faces[finalValue - 1] || '🎲';
    await this.sleep(220);
  }

  /**
   * 棋子逐格前進跳躍動畫
   */
  async animateHop(player, fromPos, toPos) {
    for (let step = fromPos + 1; step <= toPos; step++) {
      if (this.isGameOver) return;
      player.position = step;
      this.highlightedTileNum = step;
      this.audio.playHop();
      this.hud.updateStats(this.myPlayer, this.opponentPlayer);
      this.renderBoard();
      await this.sleep(170);
    }
    await this.sleep(200);
  }

  /**
   * 答錯退回原本格子動畫
   */
  async animateRetreat(player, fromPos, targetPos) {
    player.position = targetPos;
    this.highlightedTileNum = targetPos;
    this.hud.updateStats(this.myPlayer, this.opponentPlayer);
    this.renderBoard();
    await this.sleep(350);
  }

  sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /**
   * 有人率先抵達第 100 格 -> 遊戲結束與結算
   */
  handleVictory(winner) {
    this.isGameOver = true;
    this.isTurnBusy = false;
    if (this.aiPendingTimer) {
      clearTimeout(this.aiPendingTimer);
      this.aiPendingTimer = null;
    }
    if (this.aiSystem) this.aiSystem.stop();
    this.gameLoop.stop();
    this.audio.stopBGM();

    const loser = winner === this.myPlayer ? this.opponentPlayer : this.myPlayer;
    this.menu.showGameOver({
      winner,
      loser,
      p1: this.myPlayer,
      p2: this.opponentPlayer,
    });
  }
}

// 監聽 DOMContentLoaded 啟動遊戲
window.addEventListener('DOMContentLoaded', () => {
  const app = new GameApp();
  app.init();
  window.__CAT_DOG_GAME__ = app;
});
