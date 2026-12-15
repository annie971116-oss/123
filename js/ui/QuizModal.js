import { GAME_CONFIG } from '../config.js';
import { AudioSystem } from '../core/AudioSystem.js';

/**
 * 常識問答彈窗控制器 (Quiz Modal) - 蛇梯棋知識王版
 * 顯示格子類型規則 (普通/梯子/蛇頭)、在作答題目上方顯示「題目類型」、四選一題目、20秒倒數與結果回饋
 */
export class QuizModal {
  constructor({ onTimeUp = () => {} } = {}) {
    this.onTimeUp = onTimeUp;
    this.audio = new AudioSystem();

    this.modalEl = document.getElementById('quiz-modal');
    this.titleEl = document.getElementById('quiz-title');
    this.ruleHintEl = document.getElementById('quiz-rule-hint');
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

      this.titleEl.innerHTML = `${faction.avatar} 【${faction.name}】到達第 #${targetTile.tileNumber} 格`;

      // 顯示該格位對應的蛇梯/普通格賞罰規則
      if (this.ruleHintEl) {
        if (targetTile.ladderTo) {
          this.ruleHintEl.className = 'quiz-rule-hint rule-ladder';
          this.ruleHintEl.innerHTML = `🪜 <strong>梯子幸運格：</strong>答對搭上梯子直達第 #${targetTile.ladderTo} 格｜答錯留駐第 #${targetTile.tileNumber} 格`;
        } else if (targetTile.snakeTo) {
          this.ruleHintEl.className = 'quiz-rule-hint rule-snake';
          this.ruleHintEl.innerHTML = `🐍 <strong>蛇頭危機格：</strong>答對閃避並留駐第 #${targetTile.tileNumber} 格｜答錯滑落至第 #${targetTile.snakeTo} 格`;
        } else {
          this.ruleHintEl.className = 'quiz-rule-hint rule-normal';
          this.ruleHintEl.innerHTML = `🚩 <strong>普通格：</strong>答對留駐第 #${targetTile.tileNumber} 格｜答錯退回原本第 #${prevPosition} 格`;
        }
      }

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

      this.modalEl.classList.remove('hidden');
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

      let outcomeNote = `成功留駐第 #${targetTile.tileNumber} 格！`;
      if (targetTile.tileNumber === 100) {
        outcomeNote = `👑 恭喜通過終極考驗！正式登上第 100 格獲得勝利！`;
      } else if (targetTile.ladderTo) {
        outcomeNote = `🪜 太棒了！成功搭上梯子，即將沿梯直上第 #${targetTile.ladderTo} 格！`;
      } else if (targetTile.snakeTo) {
        outcomeNote = `🛡️ 漂亮閃避！成功避開小蛇，穩穩待在第 #${targetTile.tileNumber} 格！`;
      }

      this.feedbackEl.innerHTML = `
        <strong>🎉 回答正確！</strong>
        <p>${outcomeNote}</p>
        <p class="explanation">💡 知識解析：${question.explanation}</p>
      `;
    } else {
      this.audio.playWrong();
      this.feedbackEl.className = 'quiz-feedback failure';
      const reason = isTimeout ? '⏰ 作答時間到！' : '❌ 糟糕，答案選錯了！';

      let outcomeNote = `挑戰失敗，棋子將退回原本的第 #${prevPosition} 格！`;
      if (targetTile.ladderTo) {
        outcomeNote = `😅 無緣搭上梯子，將待在第 #${targetTile.tileNumber} 格！`;
      } else if (targetTile.snakeTo) {
        outcomeNote = `🐍 慘遭頑皮小蛇捲下，將滑落至第 #${targetTile.snakeTo} 格！`;
      }

      this.feedbackEl.innerHTML = `
        <strong>${reason}</strong>
        <p>${outcomeNote}</p>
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
