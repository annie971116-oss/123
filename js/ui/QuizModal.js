import { GAME_CONFIG } from '../config.js';
import { AudioSystem } from '../core/AudioSystem.js';

/**
 * 常識問答彈窗控制器 (Quiz Modal) - 蛇梯棋知識王版
 * 負責在作答題目上方顯示「題目類型」、四選一題目、20秒倒數進度條與答對停留/答錯退回回饋
 */
export class QuizModal {
  constructor({ onTimeUp = () => {} } = {}) {
    this.onTimeUp = onTimeUp;
    this.audio = new AudioSystem();

    this.modalEl = document.getElementById('quiz-modal');
    this.titleEl = document.getElementById('quiz-title');
    this.categoryBadgeEl = document.getElementById('quiz-category-badge');
    this.questionEl = document.getElementById('quiz-question');
    this.optionsContainer = document.getElementById('quiz-options');
    this.feedbackEl = document.getElementById('quiz-feedback');
    this.timerBar = document.getElementById('quiz-timer-bar');

    this.timer = null;
    this.closeTimer = null;
    this.timeLeft = GAME_CONFIG.QUIZ_TIME_LIMIT;
    this.currentResolve = null;
    this.isAnswered = false;
  }

  /**
   * 彈出題目並等待使用者作答
   * @param {Object} question - 知識王題目物件
   * @param {Object} targetTile - 抵達的蛇梯棋格子實體
   * @param {string} factionId - 作答玩家陣營 ('cat' | 'dog')
   * @param {number} prevPosition - 擲骰前原本所在格號 (答錯退回此格)
   * @returns {Promise<{ correct: boolean, targetTile: Object }>}
   */
  askQuestion(question, targetTile, factionId, prevPosition = 1) {
    return new Promise((resolve) => {
      this.currentResolve = resolve;
      this.isAnswered = false;
      this.timeLeft = GAME_CONFIG.QUIZ_TIME_LIMIT;

      const faction = GAME_CONFIG.FACTIONS[factionId] || GAME_CONFIG.FACTIONS.cat;
      const catIcon = question.categoryIcon || '🌿';
      const catName = question.categoryName || '趣味常識';
      const stars = '⭐'.repeat(question.difficulty || targetTile.difficulty || 1);

      this.titleEl.innerHTML = `${faction.avatar} 【${faction.name}】到達第 #${targetTile.tileNumber} 格・答題挑戰`;

      // 在作答題目上方顯著顯示「題目類型」與難度
      if (this.categoryBadgeEl) {
        this.categoryBadgeEl.className = `quiz-category-badge cat-${question.category || 'life'}`;
        this.categoryBadgeEl.innerHTML = `
          <span class="qcat-icon">${catIcon}</span>
          <span class="qcat-label">題目類型：${catName}</span>
          <span class="qcat-diff" title="難度 ${question.difficulty || 1} 星">${stars}</span>
        `;
      }

      this.questionEl.textContent = question.question;

      this.feedbackEl.className = 'quiz-feedback hidden';
      this.feedbackEl.innerHTML = '';

      // 生成四個選項按鈕
      this.optionsContainer.innerHTML = '';
      const letters = ['A', 'B', 'C', 'D'];
      question.options.forEach((optText, idx) => {
        const btn = document.createElement('button');
        btn.className = 'quiz-option-btn';
        btn.innerHTML = `<span class="opt-badge">${letters[idx]}</span> <span class="opt-text">${optText}</span>`;
        btn.addEventListener('click', () =>
          this.handleAnswer(idx, question, targetTile, prevPosition, false)
        );
        this.optionsContainer.appendChild(btn);
      });

      // 顯示彈窗
      this.modalEl.classList.remove('hidden');

      // 啟動 20 秒倒數計時條
      this.startCountdown(question, targetTile, prevPosition);
    });
  }

  startCountdown(question, targetTile, prevPosition) {
    if (this.timer) clearInterval(this.timer);
    this.timerBar.style.width = '100%';

    const startTime = Date.now();
    const duration = GAME_CONFIG.QUIZ_TIME_LIMIT * 1000;

    this.timer = setInterval(() => {
      const elapsed = Date.now() - startTime;
      const progress = Math.max(0, 1 - elapsed / duration);
      this.timerBar.style.width = `${progress * 100}%`;

      if (progress <= 0) {
        clearInterval(this.timer);
        this.timer = null;
        if (!this.isAnswered) {
          this.handleAnswer(-1, question, targetTile, prevPosition, true);
        }
      }
    }, 50);
  }

  handleAnswer(chosenIndex, question, targetTile, prevPosition, isTimeout = false) {
    if (this.isAnswered) return;
    this.isAnswered = true;

    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }

    const isCorrect = !isTimeout && chosenIndex === question.answerIndex;
    const buttons = this.optionsContainer.querySelectorAll('.quiz-option-btn');

    buttons.forEach((btn, idx) => {
      btn.disabled = true;
      if (idx === question.answerIndex) {
        btn.classList.add('correct');
      } else if (idx === chosenIndex && !isCorrect) {
        btn.classList.add('wrong');
      }
    });

    this.feedbackEl.classList.remove('hidden');
    if (isCorrect) {
      this.audio.playCorrect();
      this.feedbackEl.className = 'quiz-feedback success';

      let extraNote = `成功留駐第 #${targetTile.tileNumber} 格！`;
      if (targetTile.tileNumber === 100) {
        extraNote = `👑 恭喜通過終極考驗！正式登上第 100 格獲得勝利！`;
      } else if (targetTile.ladderTo) {
        extraNote = `🪜 留在第 #${targetTile.tileNumber} 格，接著沿梯子直上第 #${targetTile.ladderTo} 格！`;
      } else if (targetTile.snakeTo) {
        extraNote = `🐍 留在第 #${targetTile.tileNumber} 格，不過踩中蛇頭將滑落至第 #${targetTile.snakeTo} 格！`;
      }

      this.feedbackEl.innerHTML = `
        <strong>🎉 太棒了！回答正確！</strong>
        <p>${extraNote}</p>
        <p class="explanation">💡 知識解析：${question.explanation}</p>
      `;
    } else {
      this.audio.playWrong();
      this.feedbackEl.className = 'quiz-feedback failure';
      const reason = isTimeout ? '⏰ 作答時間到！' : '❌ 糟糕，答案選錯了！';
      this.feedbackEl.innerHTML = `
        <strong>${reason}</strong>
        <p>挑戰失敗，棋子將退回原本的第 #${prevPosition} 格！</p>
        <p class="explanation">💡 趣味常識：${question.explanation}</p>
      `;
    }

    this.closeTimer = setTimeout(() => {
      this.modalEl.classList.add('hidden');
      if (this.currentResolve) {
        this.currentResolve({ correct: isCorrect, targetTile });
        this.currentResolve = null;
      }
    }, isCorrect ? 1400 : 2200);
  }

  /**
   * 強制關閉作答彈窗 (用於提前結束本局對決)
   */
  close() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    if (this.closeTimer) {
      clearTimeout(this.closeTimer);
      this.closeTimer = null;
    }
    this.isAnswered = true;
    if (this.modalEl) {
      this.modalEl.classList.add('hidden');
    }
    if (this.currentResolve) {
      this.currentResolve({ correct: false, targetTile: null });
      this.currentResolve = null;
    }
  }
}
