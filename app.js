// =====================================================
// 大腦暖身派對 - 電腦大螢幕投影版互動邏輯
// 支援：前14題隨機洗牌、第15題固定壓軸、直接跳到最後一題、
//       倒數計時、內建輕快音效、撒花特效、鍵盤快捷鍵
// =====================================================

(() => {
  const DEFAULT_LABELS = ["A", "B", "C", "D"];

  // 狀態管理
  const state = {
    soundEnabled: true,
    bgmEnabled: true,
    questions: [],
    currentIndex: 0,
    revealedCurrent: false
  };

  // DOM 元素
  const el = {
    screenHome: document.getElementById("screen-home"),
    screenQuiz: document.getElementById("screen-quiz"),
    screenResult: document.getElementById("screen-result"),

    btnStart: document.getElementById("btn-start"),
    bgmAudio: document.getElementById("bgm-audio"),
    btnBgmHome: document.getElementById("btn-bgm-home"),
    btnBgmQuiz: document.getElementById("btn-bgm-quiz"),
    btnSoundHome: document.getElementById("btn-sound-home"),
    btnSoundQuiz: document.getElementById("btn-sound-quiz"),
    btnBackHome: document.getElementById("btn-back-home"),
    btnJumpFinale: document.getElementById("btn-jump-finale"),

    progressText: document.getElementById("progress-text"),
    progressFill: document.getElementById("progress-fill"),

    questionCard: document.getElementById("question-card"),
    categoryBadge: document.getElementById("category-badge"),
    questionText: document.getElementById("question-text"),
    questionSubprompt: document.getElementById("question-subprompt"),
    hintBox: document.getElementById("hint-box"),
    hintText: document.getElementById("hint-text"),
    optionsGrid: document.getElementById("options-grid"),
    tryAgainToast: document.getElementById("try-again-toast"),

    answerBox: document.getElementById("answer-box"),
    answerHeader: document.getElementById("answer-header"),
    answerMain: document.getElementById("answer-main"),
    answerExplanation: document.getElementById("answer-explanation"),

    btnHint: document.getElementById("btn-hint"),
    btnShowOptions: document.getElementById("btn-show-options"),
    btnReveal: document.getElementById("btn-reveal"),
    btnNext: document.getElementById("btn-next"),

    btnReplay: document.getElementById("btn-replay"),
    btnResultHome: document.getElementById("btn-result-home"),

    confettiCanvas: document.getElementById("confetti-canvas")
  };

  // ==================== 內建 Web Audio 輕快音效 ====================
  let audioCtx = null;

  function getAudioCtx() {
    if (!audioCtx) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (AudioContextClass) {
        audioCtx = new AudioContextClass();
      }
    }
    if (audioCtx && audioCtx.state === "suspended") {
      audioCtx.resume();
    }
    return audioCtx;
  }

  function playTone(freq, duration, type = "sine", volume = 0.14, delay = 0) {
    if (!state.soundEnabled) return;
    const ctx = getAudioCtx();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  const SFX = {
    click() {
      playTone(540, 0.08, "triangle", 0.12);
    },
    reveal() {
      playTone(587.33, 0.1, "triangle", 0.14, 0);
      playTone(880, 0.24, "triangle", 0.16, 0.09);
    },
    fanfare() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((n, i) => playTone(n, 0.22, "triangle", 0.16, i * 0.11));
    }
  };

  // ==================== 慶祝撒花動畫 ====================
  const confetti = {
    particles: [],
    animId: null,
    colors: ["#2998d8", "#e84d6f", "#f7b731", "#43b55c", "#7c5ce6", "#ff8fab"],

    resize() {
      el.confettiCanvas.width = window.innerWidth;
      el.confettiCanvas.height = window.innerHeight;
    },

    burst(count = 90) {
      this.resize();
      const w = el.confettiCanvas.width;
      for (let i = 0; i < count; i++) {
        this.particles.push({
          x: Math.random() * w,
          y: -20 - Math.random() * 140,
          w: 9 + Math.random() * 8,
          h: 11 + Math.random() * 8,
          vx: (Math.random() - 0.5) * 5.5,
          vy: 3.2 + Math.random() * 4.5,
          angle: Math.random() * Math.PI * 2,
          spin: (Math.random() - 0.5) * 0.2,
          color: this.colors[Math.floor(Math.random() * this.colors.length)],
          alpha: 1
        });
      }
      if (!this.animId) {
        this.loop();
      }
    },

    loop() {
      const ctx = el.confettiCanvas.getContext("2d");
      ctx.clearRect(0, 0, el.confettiCanvas.width, el.confettiCanvas.height);

      this.particles.forEach((p) => {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.06;
        p.angle += p.spin;
        if (p.y > el.confettiCanvas.height * 0.8) {
          p.alpha -= 0.025;
        }
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      });

      this.particles = this.particles.filter(
        (p) => p.alpha > 0 && p.y < el.confettiCanvas.height + 40
      );

      if (this.particles.length > 0) {
        this.animId = requestAnimationFrame(() => this.loop());
      } else {
        this.animId = null;
      }
    }
  };

  window.addEventListener("resize", () => confetti.resize());

  // ==================== 工具函式 ====================
  function shuffleArray(arr) {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function showScreen(target) {
    [el.screenHome, el.screenQuiz, el.screenResult].forEach((s) =>
      s.classList.remove("active")
    );
    target.classList.add("active");
  }

  function updateSoundUI() {
    el.btnSoundHome.textContent = state.soundEnabled ? "🔊 音效：開" : "🔇 音效：關";
    el.btnSoundQuiz.textContent = state.soundEnabled ? "🔊" : "🔇";
  }

  function toggleSound() {
    state.soundEnabled = !state.soundEnabled;
    updateSoundUI();
    if (state.soundEnabled) SFX.click();
  }

  // ==================== 背景音樂控制（happysong.m4a） ====================
  el.bgmAudio.volume = 0.35;
  el.bgmAudio.loop = true;
  el.bgmAudio.addEventListener("ended", () => {
    if (state.bgmEnabled) {
      el.bgmAudio.currentTime = 0;
      tryPlayBgm();
    }
  });

  function updateBgmUI() {
    const isPlaying = state.bgmEnabled && !el.bgmAudio.paused;
    el.btnBgmHome.textContent = state.bgmEnabled
      ? isPlaying
        ? "🎵 背景音樂：播放中"
        : "🎵 背景音樂：點擊開啟"
      : "🔇 背景音樂：關";
    el.btnBgmQuiz.textContent = state.bgmEnabled ? "🎵" : "🎵✕";
  }

  function tryPlayBgm() {
    if (!state.bgmEnabled) return;
    const playPromise = el.bgmAudio.play();
    if (playPromise && typeof playPromise.then === "function") {
      playPromise
        .then(() => {
          updateBgmUI();
        })
        .catch(() => {
          // 瀏覽器阻擋自動播放時，等待使用者第一次點擊或按鍵即自動開始播放
          updateBgmUI();
        });
    }
  }

  function toggleBgm() {
    state.bgmEnabled = !state.bgmEnabled;
    if (state.bgmEnabled) {
      tryPlayBgm();
    } else {
      el.bgmAudio.pause();
    }
    updateBgmUI();
  }

  function unlockBgmOnFirstInteraction(e) {
    if (e.target && e.target.closest && e.target.closest("#btn-bgm-home, #btn-bgm-quiz")) {
      return;
    }
    if (state.bgmEnabled && el.bgmAudio.paused) {
      tryPlayBgm();
    }
    window.removeEventListener("pointerdown", unlockBgmOnFirstInteraction);
    window.removeEventListener("keydown", unlockBgmOnFirstInteraction);
  }

  window.addEventListener("pointerdown", unlockBgmOnFirstInteraction);
  window.addEventListener("keydown", unlockBgmOnFirstInteraction);

  // ==================== 遊戲流程 ====================
  function startGame() {
    SFX.click();
    // 前 14 題隨機洗牌，第 15 題永遠固定在最後
    state.questions = [...shuffleArray(REGULAR_QUESTIONS), FINALE_QUESTION];
    state.currentIndex = 0;

    showScreen(el.screenQuiz);
    renderQuestion();
  }

  function renderQuestion() {
    const q = state.questions[state.currentIndex];
    const total = state.questions.length;
    const isLast = state.currentIndex === total - 1;
    const labels = q.optionLabels || DEFAULT_LABELS;

    state.revealedCurrent = false;

    // 進度列與跳轉按鈕
    el.progressText.textContent = `第 ${state.currentIndex + 1} / ${total} 題`;
    el.progressFill.style.width = `${((state.currentIndex + 1) / total) * 100}%`;
    el.btnJumpFinale.classList.toggle("hidden", isLast);

    // 卡片樣式與題目內容
    el.questionCard.classList.toggle("finale-card", Boolean(q.isFinale));
    el.categoryBadge.textContent = q.category;
    el.questionText.textContent = q.question;
    el.questionText.classList.toggle("emoji-big", Boolean(q.isEmoji));

    if (q.subPrompt) {
      el.questionSubprompt.textContent = q.subPrompt;
      el.questionSubprompt.classList.remove("hidden");
    } else {
      el.questionSubprompt.classList.add("hidden");
    }

    // 重設提示與答案區
    el.hintText.textContent = q.hint;
    el.hintBox.classList.add("hidden");
    el.tryAgainToast.classList.add("hidden");
    el.answerBox.classList.add("hidden");

    // 建立選項按鈕（壓軸題自動顯示 1~4 選項，其餘題目可按「顯示選項」展開）
    el.optionsGrid.innerHTML = "";
    q.options.forEach((optText, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "option-btn";
      btn.innerHTML = `<span class="option-letter">${labels[idx]}</span><span>${optText}</span>`;
      btn.addEventListener("click", () => handleOptionClick(idx, btn));
      el.optionsGrid.appendChild(btn);
    });

    const autoShowOptions = Boolean(q.isFinale);
    el.optionsGrid.classList.toggle("hidden", !autoShowOptions);
    el.btnShowOptions.classList.toggle("hidden", autoShowOptions);

    el.btnHint.classList.remove("hidden");
    el.btnReveal.classList.remove("hidden");
    el.btnNext.classList.add("hidden");
    el.btnNext.textContent = isLast ? "🏆 進入歡樂結尾" : "下一題 ➡️";
  }

  function handleOptionClick(selectedIndex, clickedBtn) {
    if (state.revealedCurrent || clickedBtn.disabled) return;
    const q = state.questions[state.currentIndex];

    if (selectedIndex === q.answerIndex) {
      revealAnswer("🎉 答對了！太厲害啦！");
    } else {
      // 方案 A：答錯變紅並提示再猜猜看，不播放答錯音效，可繼續選其他選項
      clickedBtn.classList.add("wrong");
      clickedBtn.disabled = true;
      el.tryAgainToast.classList.remove("hidden");
      el.tryAgainToast.style.animation = "none";
      void el.tryAgainToast.offsetWidth;
      el.tryAgainToast.style.animation = "";
    }
  }

  function revealAnswer(customHeader = "🎉 正確答案揭曉！") {
    if (state.revealedCurrent) return;
    state.revealedCurrent = true;
    el.tryAgainToast.classList.add("hidden");

    const q = state.questions[state.currentIndex];
    const labels = q.optionLabels || DEFAULT_LABELS;

    // 直接將選項與提示欄位切換成答案卡片，免去往下滾動
    el.optionsGrid.classList.add("hidden");
    el.hintBox.classList.add("hidden");

    el.answerHeader.textContent = customHeader;
    el.answerMain.textContent = `${labels[q.answerIndex]}. ${q.options[q.answerIndex]}`;
    el.answerExplanation.textContent = q.explanation;
    el.answerBox.classList.remove("hidden");

    el.btnHint.classList.add("hidden");
    el.btnReveal.classList.add("hidden");
    el.btnShowOptions.classList.add("hidden");
    el.btnNext.classList.remove("hidden");

    if (q.isFinale) {
      SFX.fanfare();
      confetti.burst(150);
    } else {
      SFX.reveal();
      confetti.burst(60);
    }
  }

  function goNextQuestion() {
    SFX.click();
    if (state.currentIndex < state.questions.length - 1) {
      state.currentIndex += 1;
      renderQuestion();
    } else {
      showResult();
    }
  }

  function jumpToFinale() {
    SFX.click();
    state.currentIndex = state.questions.length - 1;
    renderQuestion();
  }

  function showResult() {
    showScreen(el.screenResult);
    SFX.fanfare();
    confetti.burst(160);
  }

  // ==================== 事件綁定 ====================
  el.btnStart.addEventListener("click", startGame);

  el.btnBgmHome.addEventListener("click", (e) => {
    e.stopPropagation();
    // 若是因為瀏覽器尚未解鎖自動播放，第一次點擊直接開始播放而不是關掉
    if (state.bgmEnabled && el.bgmAudio.paused) {
      tryPlayBgm();
    } else {
      toggleBgm();
    }
  });
  el.btnBgmQuiz.addEventListener("click", (e) => {
    e.stopPropagation();
    if (state.bgmEnabled && el.bgmAudio.paused) {
      tryPlayBgm();
    } else {
      toggleBgm();
    }
  });

  el.btnSoundHome.addEventListener("click", toggleSound);
  el.btnSoundQuiz.addEventListener("click", toggleSound);

  el.btnBackHome.addEventListener("click", () => {
    SFX.click();
    showScreen(el.screenHome);
  });

  el.btnJumpFinale.addEventListener("click", jumpToFinale);

  el.btnHint.addEventListener("click", () => {
    SFX.click();
    el.hintBox.classList.remove("hidden");
    el.btnHint.classList.add("hidden");
  });

  el.btnShowOptions.addEventListener("click", () => {
    SFX.click();
    el.optionsGrid.classList.remove("hidden");
    el.btnShowOptions.classList.add("hidden");
  });

  el.btnReveal.addEventListener("click", () => revealAnswer());
  el.btnNext.addEventListener("click", goNextQuestion);

  el.btnReplay.addEventListener("click", startGame);
  el.btnResultHome.addEventListener("click", () => {
    SFX.click();
    showScreen(el.screenHome);
  });

  // 大螢幕鍵盤快捷鍵（空白鍵：揭曉/下一題，H：提示，O：顯示選項）
  document.addEventListener("keydown", (e) => {
    if (!el.screenQuiz.classList.contains("active")) return;

    if (e.code === "Space") {
      e.preventDefault();
      if (!state.revealedCurrent) {
        revealAnswer();
      } else {
        goNextQuestion();
      }
    } else if (e.key === "h" || e.key === "H") {
      if (!el.btnHint.classList.contains("hidden")) {
        el.btnHint.click();
      }
    } else if (e.key === "o" || e.key === "O") {
      if (!el.btnShowOptions.classList.contains("hidden")) {
        el.btnShowOptions.click();
      }
    } else if (e.code === "ArrowRight" && state.revealedCurrent) {
      goNextQuestion();
    }
  });

  updateSoundUI();
  updateBgmUI();
  tryPlayBgm();
})();
