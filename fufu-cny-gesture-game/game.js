/* =========================================================
   福福手勢迎新春 — 遊戲主程式 (JavaScript)
   設計給零基礎編程者閱讀：每段功能都有繁體中文註解！
   功能包括：
   1. 瀏覽器本機鏡頭手勢辨識（MediaPipe Hand Landmarker）
   2. 滑鼠／觸控／鍵盤後備操作
   3. 三大新年場景切換、煙花粒子動畫、紅包與金福飛入集福袋
   4. 簡易網頁音效合成器（不用外置 MP3 檔案）
   5. 冷卻時間保護、暫停、重設、靜音、減少動畫、隱藏鏡頭預覽
   ========================================================= */

// -------------------- 1. 遊戲基本設定 --------------------
const SCHOOL_NAME = "保良局世德小學・中華文藝日"; // 顯示於每款大合照相框的學校與活動名稱

// 三級難度／年級模式（初小輕鬆 / 標準 / 高小挑戰）
const DIFFICULTIES = {
  easy: {
    label: "初小輕鬆版",
    duration: 180,
    targetFu: 6,
    targetHb: 3,
    fuSpawnMs: 6200,
    hbSpawnMs: 7000,
    fuSpeedMin: 0.28,
    fuSpeedVar: 0.14,
    hbSpeedMin: 0.30,
    hbSpeedVar: 0.14,
  },
  normal: {
    label: "標準版",
    duration: 180,
    targetFu: 10,
    targetHb: 5,
    fuSpawnMs: 5400,
    hbSpawnMs: 6200,
    fuSpeedMin: 0.40,
    fuSpeedVar: 0.20,
    hbSpeedMin: 0.42,
    hbSpeedVar: 0.22,
  },
  challenge: {
    label: "高小挑戰版",
    duration: 150,
    targetFu: 14,
    targetHb: 7,
    fuSpawnMs: 3900,
    hbSpawnMs: 4700,
    fuSpeedMin: 0.68,
    fuSpeedVar: 0.24,
    hbSpeedMin: 0.70,
    hbSpeedVar: 0.25,
  },
};

let currentDiff = DIFFICULTIES.normal;
let GAME_DURATION = currentDiff.duration;
let TARGET_FU = currentDiff.targetFu;
let TARGET_HB = currentDiff.targetHb;

// 三個新年場景設定
const SCENES = [
  { id: "lantern", className: "scene-lantern", emoji: "🏮", name: "燈籠街" },
  { id: "faichun", className: "scene-faichun", emoji: "🧧", name: "揮春牆" },
  { id: "night",   className: "scene-night",   emoji: "🎆", name: "煙花夜空" },
];

// 打開紅包時隨機顯示的新年祝福＋課室破冰小任務（適合香港小學生）
const BLESSINGS = [
  { text: "祝你笑口常開，好運連連！", task: "同隔離同學笑住講聲「新年快樂」！" },
  { text: "祝你身體健康，活力滿滿！", task: "全班齊做兩下大大的伸懶腰！" },
  { text: "祝你學業進步，日日開心！", task: "拍拍手掌讚一讚自己好叻！" },
  { text: "祝全班同學友誼永固！", task: "同隔離同學擊掌 Give Me Five！" },
  { text: "祝你大吉大利，平安順遂！", task: "全班一齊大聲講「身體健康」！" },
  { text: "祝你步步高升，越來越叻！", task: "舉高雙手同福福打個招呼！" },
  { text: "祝你聰明伶俐，創意無限！", task: "用雙手比一個大大的心心！" },
  { text: "祝你心想事成，夢想成真！", task: "企起身原地開心地跳一下！" },
];

// 豎起大拇指（醒獅咚咚鏘）全班齊讀口號
const CHANTS = [
  "一齊大聲講：恭喜發財！",
  "拍拍手齊講：身體健康！",
  "舉高雙手講：學業進步！",
  "笑住一齊講：新年快樂！",
  "大聲歡呼：羊羊得意！",
];

// 每個手勢的冷卻時間（毫秒），避免重複誤觸
const COOLDOWNS = {
  open_palm: 1500, // 張開手掌：1.5 秒
  fist: 2200,      // 握拳：2.2 秒（配合較慢的福字動畫）
  swipe: 1500,     // 左右滑動：1.5 秒
  peace: 2000,     // 剪刀手（比耶）：2.0 秒（取代捏合手指，更清晰防誤觸）
  both_open: 6000, // 雙手張開：6.0 秒（避免合照倒數中重複觸發）
  thumbs_up: 2800, // 豎起大拇指：2.8 秒
};

// MediaPipe 遠端資源網址（只在點擊「開啟鏡頭」時才載入）
const MEDIAPIPE_CDN = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.3";
const MEDIAPIPE_WASM = `${MEDIAPIPE_CDN}/wasm`;
const HAND_MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task";

// -------------------- 2. 取得網頁上的元素 --------------------
const el = {
  body: document.body,
  sceneEmoji: document.getElementById("sceneEmoji"),
  sceneName: document.getElementById("sceneName"),
  prevSceneBtn: document.getElementById("prevSceneBtn"),
  nextSceneBtn: document.getElementById("nextSceneBtn"),
  timerBox: document.getElementById("timerBox"),
  timerText: document.getElementById("timerText"),
  fuBagTarget: document.getElementById("fuBagTarget"),
  hongbaoTarget: document.getElementById("hongbaoTarget"),
  fuCount: document.getElementById("fuCount"),
  fuTargetText: document.getElementById("fuTargetText"),
  hongbaoCount: document.getElementById("hongbaoCount"),
  hbTargetText: document.getElementById("hbTargetText"),
  pauseBtn: document.getElementById("pauseBtn"),
  resetBtn: document.getElementById("resetBtn"),
  muteBtn: document.getElementById("muteBtn"),
  voiceBtn: document.getElementById("voiceBtn"),
  bgmSelect: document.getElementById("bgmSelect"),
  motionBtn: document.getElementById("motionBtn"),
  quickPhotoBtn: document.getElementById("quickPhotoBtn"),
  fullscreenBtn: document.getElementById("fullscreenBtn"),
  toggleCamBtn: document.getElementById("toggleCamBtn"),
  sidebarModeHint: document.getElementById("sidebarModeHint"),
  gestureCards: Array.from(document.querySelectorAll(".gesture-card")),
  diffBtns: Array.from(document.querySelectorAll(".diff-btn")),
  startGoalText: document.getElementById("startGoalText"),
  stage: document.getElementById("stage"),
  bannerPopup: document.getElementById("bannerPopup"),
  fuLayer: document.getElementById("fuLayer"),
  hongbaoLayer: document.getElementById("hongbaoLayer"),
  flyLayer: document.getElementById("flyLayer"),
  lionParade: document.getElementById("lionParade"),
  lionGreet: document.getElementById("lionGreet"),
  fufuWrap: document.getElementById("fufuWrap"),
  fufuBubble: document.getElementById("fufuBubble"),
  blessingCard: document.getElementById("blessingCard"),
  blessingText: document.getElementById("blessingText"),
  blessingTask: document.getElementById("blessingTask"),
  closeBlessingBtn: document.getElementById("closeBlessingBtn"),
  photoOverlay: document.getElementById("photoOverlay"),
  shutterFlash: document.getElementById("shutterFlash"),
  photoCaption: document.getElementById("photoCaption"),
  photoLiveMirror: document.getElementById("photoLiveMirror"),
  photoNoCamStage: document.getElementById("photoNoCamStage"),
  capturedPhotoImg: document.getElementById("capturedPhotoImg"),
  photoCountdown: document.getElementById("photoCountdown"),
  downloadPhotoBtn: document.getElementById("downloadPhotoBtn"),
  retakePhotoBtn: document.getElementById("retakePhotoBtn"),
  closePhotoBtn: document.getElementById("closePhotoBtn"),
  fallbackBar: document.getElementById("fallbackBar"),
  camWidget: document.getElementById("camWidget"),
  camStatusDot: document.getElementById("camStatusDot"),
  camStatusText: document.getElementById("camStatusText"),
  camPlaceholder: document.getElementById("camPlaceholder"),
  detectedBadge: document.getElementById("detectedBadge"),
  hideCamBtn: document.getElementById("hideCamBtn"),
  showCamBtn: document.getElementById("showCamBtn"),
  webcam: document.getElementById("webcam"),
  handCanvas: document.getElementById("handCanvas"),
  fireworksCanvas: document.getElementById("fireworksCanvas"),
  startOverlay: document.getElementById("startOverlay"),
  startWithCamBtn: document.getElementById("startWithCamBtn"),
  startNoCamBtn: document.getElementById("startNoCamBtn"),
  startErrorMsg: document.getElementById("startErrorMsg"),
  pauseOverlay: document.getElementById("pauseOverlay"),
  resumeBtn: document.getElementById("resumeBtn"),
  pauseResetBtn: document.getElementById("pauseResetBtn"),
  endOverlay: document.getElementById("endOverlay"),
  endTitle: document.getElementById("endTitle"),
  endSubtitle: document.getElementById("endSubtitle"),
  finalFuCount: document.getElementById("finalFuCount"),
  finalHbCount: document.getElementById("finalHbCount"),
  finalTimeLeft: document.getElementById("finalTimeLeft"),
  finalBlessing: document.getElementById("finalBlessing"),
  playAgainBtn: document.getElementById("playAgainBtn"),
  endPhotoBtn: document.getElementById("endPhotoBtn"),
};

// -------------------- 3. 遊戲狀態資料 --------------------
const state = {
  phase: "start", // start | playing | paused | complete | timeup
  sceneIndex: 0,
  fuCount: 0,
  fuCombo: 0,
  hongbaoCount: 0,
  timeLeft: GAME_DURATION,
  muted: false,
  voiceEnabled: true,
  bgmTrack: "joyful", // joyful | guzheng | drum | off
  difficultyKey: "normal",
  reduceMotion: false,
  camActive: false,
  camPreviewHidden: false,
  lastTriggered: {}, // 記錄每個手勢上次觸發時間
  timerInterval: null,
  spawnInterval: null,
  fuSpawnInterval: null,
  fuRefillTimeout: null,
  hbRefillTimeout: null,
  bannerTimeout: null,
  fufuActionTimeout: null,
  blessingTimeout: null,
  photoCountdownTimer: null,
  photoDataUrl: "",
  lastFrameId: "",
  photoPausedGame: false,
  celebrationInterval: null,
  activePackets: [],
  activeFus: [],
  blessingIndex: 0,
  chantIndex: 0,
};

// -------------------- 4. 簡易網頁音效系統（Web Audio API） --------------------
let audioCtx = null;

function ensureAudio() {
  if (state.muted) return null;
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (AudioContextClass) {
      audioCtx = new AudioContextClass();
    }
  }
  if (audioCtx && audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

// 播放一個簡單的音符
function playTone(freq, duration = 0.2, type = "triangle", volume = 0.14, delay = 0) {
  const ctx = ensureAudio();
  if (!ctx) return;
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(volume, now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.03);
}

// 不同動作的節慶音效
const sfx = {
  firework() {
    playTone(180, 0.22, "sine", 0.16, 0);
    playTone(523, 0.18, "triangle", 0.1, 0.07);
    playTone(659, 0.22, "triangle", 0.1, 0.12);
    playTone(784, 0.28, "sine", 0.09, 0.17);
  },
  fu() {
    playTone(523.25, 0.18, "triangle", 0.16, 0);
    playTone(659.25, 0.18, "triangle", 0.16, 0.08);
    playTone(1046.5, 0.34, "sine", 0.18, 0.16);
  },
  hongbao() {
    const notes = [587.33, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => playTone(n, 0.22, "triangle", 0.14, i * 0.065));
  },
  swipe() {
    const ctx = ensureAudio();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(620, now + 0.16);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.11, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.2);
  },
  wave() {
    playTone(523.25, 0.15, "sine", 0.13, 0);
    playTone(659.25, 0.15, "sine", 0.13, 0.1);
    playTone(783.99, 0.25, "triangle", 0.13, 0.2);
  },
  photo() {
    // 喜慶和弦 + 快門叮聲
    [261.63, 329.63, 392.0, 523.25, 659.25].forEach((n, i) =>
      playTone(n, 0.65, "triangle", 0.12, i * 0.04)
    );
    playTone(1318.5, 0.12, "square", 0.05, 0.35);
  },
  countdownBeep(step) {
    // 3、2、1 倒數提示音（1 的音高特別亮一點）
    playTone(step === 1 ? 880 : 620, step === 1 ? 0.24 : 0.18, "sine", 0.16, 0);
  },
  shutter() {
    // 模擬可愛相機「咔嚓」快門與閃亮和弦
    playTone(1480, 0.07, "square", 0.08, 0);
    playTone(980, 0.09, "triangle", 0.1, 0.06);
    playTone(523.25, 0.28, "triangle", 0.12, 0.14);
    playTone(659.25, 0.28, "triangle", 0.12, 0.22);
    playTone(1046.5, 0.42, "sine", 0.14, 0.3);
  },
  win() {
    const melody = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5];
    const times = [0, 0.14, 0.28, 0.42, 0.6, 0.75];
    melody.forEach((n, i) => playTone(n, 0.35, "triangle", 0.16, times[i]));
  },
  lionDrum() {
    // 真實感中國大鼓（大堂鼓「咚！」）＋鼓邊（「得！」）＋銅鑔（「鏘！」）
    const ctx = ensureAudio();
    if (!ctx) return;

    // 準備一段共用白噪音，用來模擬牛皮鼓面敲擊與銅鑔泛音
    const makeNoiseBuffer = (lenSec) => {
      const len = Math.max(1, Math.floor(ctx.sampleRate * lenSec));
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      return buf;
    };
    const drumNoise = makeNoiseBuffer(0.08);
    const cymbalNoise = makeNoiseBuffer(0.75);

    // 敲一下中國大鼓（「咚！」）
    const hitBigDrum = (delay, vol = 0.42, startFreq = 168, endFreq = 56) => {
      const t = ctx.currentTime + delay;

      // 低沉共鳴鼓皮音高下滑
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(startFreq, t);
      osc.frequency.exponentialRampToValueAtTime(endFreq, t + 0.16);
      osc.frequency.exponentialRampToValueAtTime(endFreq * 0.82, t + 0.38);

      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(vol, t + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.44);

      // 鼓槌敲擊牛皮瞬態聲
      const hit = ctx.createBufferSource();
      hit.buffer = drumNoise;
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(320, t);
      filter.Q.setValueAtTime(1.4, t);
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(vol * 0.55, t);
      nGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.075);
      hit.connect(filter);
      filter.connect(nGain);
      nGain.connect(ctx.destination);
      hit.start(t);
      hit.stop(t + 0.08);
    };

    // 敲一下鼓邊木聲（「得！」）
    const hitRim = (delay, vol = 0.18) => {
      const t = ctx.currentTime + delay;
      const src = ctx.createBufferSource();
      src.buffer = drumNoise;
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(1350, t);
      filter.Q.setValueAtTime(3.2, t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.055);
      src.connect(filter);
      filter.connect(g);
      g.connect(ctx.destination);
      src.start(t);
      src.stop(t + 0.06);
    };

    // 敲一下銅鑔（「鏘！」）
    const hitCymbal = (delay, vol = 0.22) => {
      const t = ctx.currentTime + delay;
      const src = ctx.createBufferSource();
      src.buffer = cymbalNoise;
      const hp = ctx.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.setValueAtTime(2800, t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.68);
      src.connect(hp);
      hp.connect(g);
      g.connect(ctx.destination);
      src.start(t);
      src.stop(t + 0.72);

      // 銅鑔金屬泛音
      [1120, 1670, 2340, 3190].forEach((freq, i) => {
        const o = ctx.createOscillator();
        const og = ctx.createGain();
        o.type = "triangle";
        o.frequency.setValueAtTime(freq, t);
        og.gain.setValueAtTime(vol * (0.16 - i * 0.025), t);
        og.gain.exponentialRampToValueAtTime(0.0001, t + 0.48 - i * 0.06);
        o.connect(og);
        og.connect(ctx.destination);
        o.start(t);
        o.stop(t + 0.52);
      });
    };

    // 經典香港舞獅鼓點：「咚・得・咚・鏘！　咚咚・鏘！」
    hitBigDrum(0.0, 0.46, 175, 56);
    hitRim(0.24, 0.22);
    hitBigDrum(0.42, 0.44, 162, 54);
    hitCymbal(0.68, 0.22);

    hitBigDrum(1.06, 0.42, 168, 56);
    hitBigDrum(1.24, 0.48, 180, 52);
    hitCymbal(1.44, 0.26);
  },
  combo() {
    // 三福臨門！特別清脆升調慶祝音
    [659.25, 783.99, 1046.5, 1318.5].forEach((n, i) =>
      playTone(n, 0.28, "sine", 0.16, i * 0.065)
    );
  },
};

// -------------------- 4B. 三首賀年五聲音階背景音樂（BGM）＋ 粵語語音朗讀 --------------------
// 純瀏覽器即時演奏，毋須外置 MP3！
const BGM_TRACKS = {
  joyful: {
    name: "歡樂迎春",
    beatMs: 420,
    wave: "triangle",
    volume: 0.048,
    drumEvery: 4,
    melody: [
      [523.25, 0.5], [523.25, 0.5], [587.33, 0.5], [659.25, 0.5],
      [783.99, 1.0], [659.25, 0.5], [587.33, 0.5],
      [523.25, 0.5], [659.25, 0.5], [587.33, 0.5], [523.25, 0.5],
      [440.00, 1.0], [392.00, 1.0],
      [523.25, 0.5], [659.25, 0.5], [783.99, 0.5], [880.00, 0.5],
      [1046.5, 1.0], [880.00, 0.5], [783.99, 0.5],
      [659.25, 0.5], [783.99, 0.5], [587.33, 0.5], [659.25, 0.5],
      [523.25, 1.5], [0, 0.5],
    ],
  },
  guzheng: {
    name: "溫柔古箏",
    beatMs: 580,
    wave: "sine",
    volume: 0.052,
    drumEvery: 8,
    melody: [
      [659.25, 1.0], [783.99, 0.5], [880.00, 0.5], [1046.5, 1.5], [0, 0.5],
      [880.00, 0.5], [783.99, 0.5], [659.25, 1.0], [587.33, 1.0], [523.25, 1.0],
      [440.00, 1.0], [523.25, 0.5], [659.25, 0.5], [783.99, 1.5], [0, 0.5],
      [659.25, 0.5], [587.33, 0.5], [523.25, 1.0], [392.00, 1.0], [523.25, 1.0],
    ],
  },
  drum: {
    name: "熱鬧鑼鼓",
    beatMs: 360,
    wave: "triangle",
    volume: 0.05,
    drumEvery: 2,
    melody: [
      [783.99, 0.5], [783.99, 0.5], [1046.5, 0.5], [880.00, 0.5],
      [783.99, 0.5], [659.25, 0.5], [783.99, 1.0],
      [659.25, 0.5], [587.33, 0.5], [523.25, 0.5], [659.25, 0.5],
      [587.33, 1.0], [392.00, 1.0],
      [523.25, 0.5], [523.25, 0.5], [659.25, 0.5], [783.99, 0.5],
      [880.00, 0.5], [1046.5, 0.5], [880.00, 0.5], [783.99, 0.5],
      [659.25, 0.5], [587.33, 0.5], [659.25, 0.5], [783.99, 0.5],
      [523.25, 1.5], [0, 0.5],
    ],
  },
};

let bgmTimer = null;
let bgmStep = 0;

function playBgmNote(freq, durSec, track) {
  if (state.bgmTrack === "off" || state.muted || state.phase === "paused") return;
  if (!el.photoOverlay.hidden) return; // 倒數影大合照時自動暫停背景音樂
  const ctx = ensureAudio();
  if (!ctx || freq <= 0) return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = track.wave;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(track.volume, now + 0.025);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durSec * 0.92);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + durSec + 0.02);

  if (bgmStep % track.drumEvery === 0) {
    const bass = ctx.createOscillator();
    const bGain = ctx.createGain();
    bass.type = "sine";
    bass.frequency.setValueAtTime(bgmStep % (track.drumEvery * 2) === 0 ? 128 : 185, now);
    bGain.gain.setValueAtTime(0.0001, now);
    bGain.gain.exponentialRampToValueAtTime(state.bgmTrack === "drum" ? 0.068 : 0.04, now + 0.015);
    bGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);
    bass.connect(bGain);
    bGain.connect(ctx.destination);
    bass.start(now);
    bass.stop(now + 0.28);
  }
}

function scheduleNextBgmNote() {
  clearTimeout(bgmTimer);
  if (state.bgmTrack === "off") return;
  const track = BGM_TRACKS[state.bgmTrack] || BGM_TRACKS.joyful;
  const [freq, beats] = track.melody[bgmStep % track.melody.length];
  const durMs = beats * track.beatMs;
  playBgmNote(freq, durMs / 1000, track);
  bgmStep = (bgmStep + 1) % track.melody.length;
  bgmTimer = setTimeout(scheduleNextBgmNote, durMs);
}

function startBgm() {
  if (state.bgmTrack === "off" || state.muted) return;
  ensureAudio();
  if (!bgmTimer) {
    scheduleNextBgmNote();
  }
}

function stopBgm() {
  clearTimeout(bgmTimer);
  bgmTimer = null;
}

function setBgmTrack(trackKey) {
  state.bgmTrack = trackKey;
  if (el.bgmSelect) el.bgmSelect.value = trackKey;
  bgmStep = 0;
  stopBgm();
  if (trackKey !== "off" && !state.muted) {
    startBgm();
  }
}

function cycleBgmTrack() {
  const order = ["joyful", "guzheng", "drum", "off"];
  const next = order[(order.indexOf(state.bgmTrack) + 1) % order.length];
  setBgmTrack(next);
}

// 粵語（廣東話）語音朗讀助手（免費瀏覽器內建 speechSynthesis）
function stopSpeech() {
  if ("speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
}

function speakCantonese(text) {
  if (!state.voiceEnabled || state.muted || !("speechSynthesis" in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    const voices = window.speechSynthesis.getVoices();
    const hkVoice =
      voices.find((v) => /zh[-_]HK/i.test(v.lang)) ||
      voices.find((v) => /Cantonese|廣東|粵/i.test(v.name)) ||
      voices.find((v) => /zh[-_]TW/i.test(v.lang)) ||
      voices.find((v) => /^zh/i.test(v.lang));
    if (hkVoice) {
      utter.voice = hkVoice;
      utter.lang = hkVoice.lang;
    } else {
      utter.lang = "zh-HK";
    }
    utter.rate = 0.94;
    utter.pitch = 1.08;
    utter.volume = 0.95;
    window.speechSynthesis.speak(utter);
  } catch (err) {
    console.warn("語音朗讀略過：", err);
  }
}

function toggleVoice() {
  state.voiceEnabled = !state.voiceEnabled;
  el.voiceBtn.textContent = state.voiceEnabled ? "🗣️ 語音" : "🤫 關語";
  el.voiceBtn.classList.toggle("active", !state.voiceEnabled);
  if (!state.voiceEnabled) stopSpeech();
}

// -------------------- 5. 煙花粒子畫布（限流防卡頓） --------------------
const fxCtx = el.fireworksCanvas.getContext("2d");
const particles = [];
const skyLanterns = [];
const peachPetals = [];
const shootingStars = [];
const goldCoins = [];
const FIREWORK_COLORS = ["#FFD166", "#FF5C6C", "#FFF5B8", "#FF9EB5", "#72EFDD", "#FFA94D"];

function resizeFireworksCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  el.fireworksCanvas.width = Math.floor(window.innerWidth * dpr);
  el.fireworksCanvas.height = Math.floor(window.innerHeight * dpr);
  el.fireworksCanvas.style.width = `${window.innerWidth}px`;
  el.fireworksCanvas.style.height = `${window.innerHeight}px`;
  fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

window.addEventListener("resize", resizeFireworksCanvas);
resizeFireworksCanvas();

// 在指定座標綻放一朵彩色卡通煙花
function spawnFirework(x, y, sizeScale = 1) {
  const maxParticles = state.reduceMotion ? 45 : 170;
  if (particles.length >= maxParticles) return;

  const count = state.reduceMotion ? 14 : Math.floor(28 * sizeScale);
  const colorA = FIREWORK_COLORS[Math.floor(Math.random() * FIREWORK_COLORS.length)];
  const colorB = FIREWORK_COLORS[Math.floor(Math.random() * FIREWORK_COLORS.length)];

  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.2;
    const speed = (2.6 + Math.random() * 4.4) * sizeScale;
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 0.6,
      radius: (3.5 + Math.random() * 3.8) * sizeScale,
      color: i % 2 === 0 ? colorA : colorB,
      alpha: 1,
      decay: state.reduceMotion ? 0.036 : 0.017 + Math.random() * 0.012,
    });
  }
}

function launchFireworkShow(bursts = 3) {
  const w = window.innerWidth;
  const h = window.innerHeight;
  for (let i = 0; i < bursts; i++) {
    setTimeout(() => {
      const rx = w * (0.24 + Math.random() * 0.58);
      const ry = h * (0.16 + Math.random() * 0.34);
      spawnFirework(rx, ry, i === 0 ? 1.15 : 0.95);
    }, i * 190);
  }
}

// 燈籠街魔法：放升暖金孔明燈
function spawnSkyLanterns(count = 6) {
  const n = state.reduceMotion ? 3 : count;
  const w = window.innerWidth;
  const h = window.innerHeight;
  for (let i = 0; i < n; i++) {
    skyLanterns.push({
      x: w * (0.2 + Math.random() * 0.68),
      y: h - 40 + Math.random() * 60,
      vy: 1.0 + Math.random() * 0.9,
      drift: (Math.random() - 0.5) * 0.8,
      phase: Math.random() * Math.PI * 2,
      size: 24 + Math.random() * 14,
      alpha: 1,
    });
  }
}

// 揮春牆魔法：灑滿粉紅桃花瓣雨
function spawnPeachPetals(count = 26) {
  const n = state.reduceMotion ? 10 : count;
  const w = window.innerWidth;
  for (let i = 0; i < n; i++) {
    peachPetals.push({
      x: w * (0.14 + Math.random() * 0.82),
      y: -20 - Math.random() * 140,
      vx: -0.9 + Math.random() * 1.8,
      vy: 1.6 + Math.random() * 1.7,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 0.08,
      r: 7 + Math.random() * 7,
      color: i % 2 === 0 ? "#FF9EB5" : "#FFD6E0",
      alpha: 0.95,
    });
  }
}

// 煙花夜空彩蛋：流星劃過夜空
function spawnShootingStar() {
  shootingStars.push({
    x: window.innerWidth * (0.28 + Math.random() * 0.35),
    y: window.innerHeight * (0.12 + Math.random() * 0.16),
    vx: 11,
    vy: 4.5,
    len: 120,
    alpha: 1,
  });
}

// 舞獅停低拜年時灑下喜慶金幣雨！
function spawnGoldCoins(count = 24) {
  const n = state.reduceMotion ? 8 : count;
  const w = window.innerWidth;
  for (let i = 0; i < n; i++) {
    goldCoins.push({
      x: w * (0.26 + Math.random() * 0.56),
      y: 70 - Math.random() * 160,
      vx: -1.4 + Math.random() * 2.8,
      vy: 2.2 + Math.random() * 2.4,
      spin: Math.random() * Math.PI * 2,
      vspin: 0.08 + Math.random() * 0.1,
      r: 12 + Math.random() * 5,
      alpha: 1,
    });
  }
}

function updateFireworks() {
  const W = window.innerWidth;
  const H = window.innerHeight;
  fxCtx.clearRect(0, 0, W, H);

  // 1) 煙花粒子
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx;
    p.y += p.vy;
    p.vy += 0.085; // 溫和重力
    p.vx *= 0.985;
    p.alpha -= p.decay;

    if (p.alpha <= 0) {
      particles.splice(i, 1);
      continue;
    }

    fxCtx.save();
    fxCtx.globalAlpha = Math.max(0, p.alpha);
    fxCtx.fillStyle = p.color;
    fxCtx.beginPath();
    fxCtx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
    fxCtx.fill();
    fxCtx.restore();
  }

  // 2) 暖金孔明燈（燈籠街魔法）
  for (let i = skyLanterns.length - 1; i >= 0; i--) {
    const l = skyLanterns[i];
    l.y -= l.vy;
    l.phase += 0.04;
    l.x += Math.sin(l.phase) * 0.65 + l.drift * 0.2;
    if (l.y < 140) l.alpha -= 0.015;
    if (l.alpha <= 0 || l.y < -80) {
      skyLanterns.splice(i, 1);
      continue;
    }
    fxCtx.save();
    fxCtx.globalAlpha = Math.max(0, l.alpha);
    fxCtx.translate(l.x, l.y);
    const glow = fxCtx.createRadialGradient(0, 0, 2, 0, 0, l.size * 1.45);
    glow.addColorStop(0, "rgba(255, 240, 170, 0.95)");
    glow.addColorStop(0.6, "rgba(255, 160, 60, 0.4)");
    glow.addColorStop(1, "rgba(255, 120, 40, 0)");
    fxCtx.fillStyle = glow;
    fxCtx.beginPath();
    fxCtx.arc(0, 0, l.size * 1.45, 0, Math.PI * 2);
    fxCtx.fill();

    fxCtx.fillStyle = "#FFE08A";
    fxCtx.strokeStyle = "#E67700";
    fxCtx.lineWidth = 2.5;
    drawRoundedRect(fxCtx, -l.size * 0.5, -l.size * 0.65, l.size, l.size * 1.25, 10);
    fxCtx.fill();
    fxCtx.stroke();
    fxCtx.fillStyle = "#FFF9DB";
    fxCtx.beginPath();
    fxCtx.arc(0, l.size * 0.25, l.size * 0.22, 0, Math.PI * 2);
    fxCtx.fill();
    fxCtx.restore();
  }

  // 3) 粉紅桃花瓣雨（揮春牆魔法）
  for (let i = peachPetals.length - 1; i >= 0; i--) {
    const pt = peachPetals[i];
    pt.x += pt.vx + Math.sin(pt.rot) * 0.7;
    pt.y += pt.vy;
    pt.rot += pt.vrot;
    if (pt.y > H + 30) {
      peachPetals.splice(i, 1);
      continue;
    }
    fxCtx.save();
    fxCtx.globalAlpha = pt.alpha;
    fxCtx.translate(pt.x, pt.y);
    fxCtx.rotate(pt.rot);
    fxCtx.fillStyle = pt.color;
    fxCtx.beginPath();
    fxCtx.ellipse(0, 0, pt.r, pt.r * 0.56, 0, 0, Math.PI * 2);
    fxCtx.fill();
    fxCtx.restore();
  }

  // 4) 夜空流星（煙花夜空切換彩蛋）
  for (let i = shootingStars.length - 1; i >= 0; i--) {
    const st = shootingStars[i];
    st.x += st.vx;
    st.y += st.vy;
    st.alpha -= 0.028;
    if (st.alpha <= 0) {
      shootingStars.splice(i, 1);
      continue;
    }
    fxCtx.save();
    fxCtx.globalAlpha = st.alpha;
    const grad = fxCtx.createLinearGradient(st.x, st.y, st.x - st.len, st.y - st.len * 0.41);
    grad.addColorStop(0, "#FFF9D6");
    grad.addColorStop(1, "rgba(255, 209, 102, 0)");
    fxCtx.strokeStyle = grad;
    fxCtx.lineWidth = 4;
    fxCtx.lineCap = "round";
    fxCtx.beginPath();
    fxCtx.moveTo(st.x, st.y);
    fxCtx.lineTo(st.x - st.len, st.y - st.len * 0.41);
    fxCtx.stroke();
    fxCtx.restore();
  }

  // 5) 舞獅拜年金幣雨
  for (let i = goldCoins.length - 1; i >= 0; i--) {
    const c = goldCoins[i];
    c.x += c.vx;
    c.y += c.vy;
    c.vy += 0.045;
    c.spin += c.vspin;
    if (c.y > H + 30) {
      goldCoins.splice(i, 1);
      continue;
    }
    fxCtx.save();
    fxCtx.globalAlpha = c.alpha;
    fxCtx.translate(c.x, c.y);
    fxCtx.scale(Math.max(0.28, Math.abs(Math.cos(c.spin))), 1);
    fxCtx.fillStyle = "#FFD166";
    fxCtx.strokeStyle = "#B87300";
    fxCtx.lineWidth = 2.5;
    fxCtx.beginPath();
    fxCtx.arc(0, 0, c.r, 0, Math.PI * 2);
    fxCtx.fill();
    fxCtx.stroke();
    fxCtx.fillStyle = "#9E0B0F";
    fxCtx.fillRect(-c.r * 0.28, -c.r * 0.28, c.r * 0.56, c.r * 0.56);
    fxCtx.restore();
  }

  requestAnimationFrame(updateFireworks);
}
requestAnimationFrame(updateFireworks);

// -------------------- 6. 畫面回饋小工具 --------------------
function formatTime(sec) {
  const s = Math.max(0, Math.floor(sec));
  const mm = String(Math.floor(s / 60)).padStart(2, "0");
  const ss = String(s % 60).padStart(2, "0");
  return `${mm}:${ss}`;
}

function updateHUD() {
  el.fuCount.textContent = state.fuCount;
  el.fuTargetText.textContent = TARGET_FU;
  el.hongbaoCount.textContent = state.hongbaoCount;
  el.hbTargetText.textContent = TARGET_HB;
  el.timerText.textContent = formatTime(state.timeLeft);
  el.timerBox.classList.toggle("urgent", state.timeLeft <= 20 && state.phase === "playing");
}

function applyDifficulty(diffKey) {
  if (!DIFFICULTIES[diffKey]) return;
  state.difficultyKey = diffKey;
  currentDiff = DIFFICULTIES[diffKey];
  GAME_DURATION = currentDiff.duration;
  TARGET_FU = currentDiff.targetFu;
  TARGET_HB = currentDiff.targetHb;
  state.timeLeft = GAME_DURATION;

  el.diffBtns.forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.diff === diffKey);
  });
  const mins = Math.floor(GAME_DURATION / 60);
  const secs = GAME_DURATION % 60;
  const timeLabel = secs === 0 ? `${mins} 分鐘` : `${mins} 分 ${secs} 秒`;
  el.startGoalText.innerHTML = `全班齊心玩手勢・${timeLabel}內收集 <strong>${TARGET_FU} 個「福」字</strong> 和 <strong>${TARGET_HB} 個紅包</strong>！`;
  updateHUD();
}

function showBanner(text, duration = 1700) {
  clearTimeout(state.bannerTimeout);
  el.bannerPopup.textContent = text;
  el.bannerPopup.classList.add("show");
  state.bannerTimeout = setTimeout(() => {
    el.bannerPopup.classList.remove("show");
  }, duration);
}

function setFufuAction(actionClass, message, duration = 2200) {
  clearTimeout(state.fufuActionTimeout);
  el.fufuWrap.classList.remove("idle", "wave", "cheer", "dance");
  el.fufuWrap.classList.add(actionClass);
  el.fufuBubble.textContent = message;

  // 重新觸發對話泡泡彈出動畫
  el.fufuBubble.style.animation = "none";
  void el.fufuBubble.offsetWidth;
  el.fufuBubble.style.animation = "";

  if (duration > 0) {
    state.fufuActionTimeout = setTimeout(() => {
      el.fufuWrap.classList.remove("wave", "cheer", "dance");
      el.fufuWrap.classList.add("idle");
      el.fufuBubble.textContent = "繼續加油！舉手做手勢～";
    }, duration);
  }
}

function bumpElement(node) {
  node.classList.remove("bump");
  void node.offsetWidth;
  node.classList.add("bump");
}

function applyScene(index, announce = false) {
  state.sceneIndex = (index + SCENES.length) % SCENES.length;
  const scene = SCENES[state.sceneIndex];
  SCENES.forEach((s) => el.body.classList.remove(s.className));
  el.body.classList.add(scene.className);
  el.sceneEmoji.textContent = scene.emoji;
  el.sceneName.textContent = scene.name;

  if (announce) {
    sfx.swipe();
    showBanner(`${scene.emoji} 切換到：${scene.name}`, 1350);
    // 切換場景同時送出一個專屬迎春小彩蛋
    if (scene.id === "lantern") {
      spawnSkyLanterns(3);
      setFufuAction("cheer", "來到燈籠街！孔明燈升起喇～", 1900);
    } else if (scene.id === "faichun") {
      spawnPeachPetals(16);
      setFufuAction("cheer", "來到揮春牆！好香嘅桃花瓣呀！", 1900);
    } else {
      spawnShootingStar();
      spawnFirework(window.innerWidth * 0.52, window.innerHeight * 0.24, 0.95);
      setFufuAction("cheer", "來到煙花夜空！有流星許願呀！", 1900);
    }
  }
}

// 顯示左側手勢卡冷卻與高亮效果
function markGestureCard(gestureKey, cooldownMs) {
  const card = el.gestureCards.find((c) => c.dataset.gesture === gestureKey);
  if (!card) return;
  card.classList.add("triggered");
  setTimeout(() => card.classList.remove("triggered"), 420);

  const bar = card.querySelector(".cooldown-bar");
  if (bar) {
    bar.style.transition = "none";
    bar.style.width = "100%";
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        bar.style.transition = `width ${cooldownMs}ms linear`;
        bar.style.width = "0%";
      });
    });
  }
}

function canTrigger(gestureKey) {
  const now = performance.now();
  const last = state.lastTriggered[gestureKey] || 0;
  const cd = COOLDOWNS[gestureKey] || 1000;
  if (now - last < cd) return false;
  state.lastTriggered[gestureKey] = now;
  markGestureCard(gestureKey, cd);
  return true;
}

// -------------------- 7. 飄落金色「福」字與紅包系統（互動後立即消失） --------------------
// 挑選一個盡量唔同現有物件重疊的水平位置
function pickFreeHorizontalX(itemWidth = 90) {
  const stageRect = el.stage.getBoundingClientRect();
  const minX = 24;
  const maxX = Math.max(minX + 60, stageRect.width - 265); // 避開右下角鏡頭視窗
  const existing = [...state.activePackets, ...state.activeFus].map((it) => it.x);

  let bestX = minX + Math.random() * (maxX - minX);
  let bestDist = -1;
  for (let i = 0; i < 8; i++) {
    const candidate = minX + Math.random() * (maxX - minX);
    const minDist =
      existing.length === 0
        ? 9999
        : Math.min(...existing.map((ex) => Math.abs(ex - candidate)));
    if (minDist >= itemWidth + 28) return candidate;
    if (minDist > bestDist) {
      bestDist = minDist;
      bestX = candidate;
    }
  }
  return bestX;
}

function createFallingFu() {
  if (state.phase !== "playing") return;
  if (state.activeFus.length >= 3) return;

  const fu = document.createElement("button");
  fu.type = "button";
  fu.className = "falling-fu";
  fu.setAttribute("aria-label", "點擊捉住金色福字");
  fu.textContent = "福";

  const left = pickFreeHorizontalX(90);
  fu.style.left = `${left}px`;
  fu.style.setProperty("--sway-dur", `${4.4 + Math.random() * 1.6}s`);

  const item = {
    el: fu,
    x: left,
    y: -115,
    speed: state.reduceMotion
      ? currentDiff.fuSpeedMin
      : currentDiff.fuSpeedMin + Math.random() * currentDiff.fuSpeedVar, // 依難度調整速度
    caught: false,
  };

  // 滑鼠／觸控直接點擊飄落的「福」字也能捉住並令它消失
  fu.addEventListener("click", (ev) => {
    ev.stopPropagation();
    if (state.phase !== "playing" || item.caught) return;
    catchFu(item);
  });

  el.fuLayer.appendChild(fu);
  state.activeFus.push(item);
}

function createFallingHongbao() {
  if (state.phase !== "playing") return;
  if (state.activePackets.length >= 3) return;

  const hb = document.createElement("button");
  hb.type = "button";
  hb.className = "falling-hb";
  hb.setAttribute("aria-label", "點擊打開紅包");
  hb.innerHTML = `<span class="hb-seal">福</span>`;

  const left = pickFreeHorizontalX(86);
  hb.style.left = `${left}px`;
  hb.style.setProperty("--sway-dur", `${4.2 + Math.random() * 1.8}s`);

  const packet = {
    el: hb,
    x: left,
    y: -115,
    speed: state.reduceMotion
      ? currentDiff.hbSpeedMin
      : currentDiff.hbSpeedMin + Math.random() * currentDiff.hbSpeedVar, // 依難度調整速度
    caught: false,
  };

  // 滑鼠 / 觸控直接點紅包也能捉住並令它消失
  hb.addEventListener("click", (ev) => {
    ev.stopPropagation();
    if (state.phase !== "playing" || packet.caught) return;
    catchHongbao(packet);
  });

  el.hongbaoLayer.appendChild(hb);
  state.activePackets.push(packet);
}

function updateFallingItems() {
  if (state.phase === "playing") {
    const maxY = el.stage.clientHeight + 130;

    for (let i = state.activeFus.length - 1; i >= 0; i--) {
      const f = state.activeFus[i];
      if (f.caught) continue;
      f.y += f.speed;
      f.el.style.top = `${f.y}px`;
      if (f.y > maxY) {
        f.el.remove();
        state.activeFus.splice(i, 1);
      }
    }

    for (let i = state.activePackets.length - 1; i >= 0; i--) {
      const p = state.activePackets[i];
      if (p.caught) continue;
      p.y += p.speed;
      p.el.style.top = `${p.y}px`;
      if (p.y > maxY) {
        p.el.remove();
        state.activePackets.splice(i, 1);
      }
    }
  }
  requestAnimationFrame(updateFallingItems);
}
requestAnimationFrame(updateFallingItems);

function clearFallingItems() {
  state.activeFus.forEach((f) => f.el.remove());
  state.activeFus = [];
  el.fuLayer.innerHTML = "";
  state.activePackets.forEach((p) => p.el.remove());
  state.activePackets = [];
  el.hongbaoLayer.innerHTML = "";
}

function showBlessingPopup() {
  const entry = BLESSINGS[state.blessingIndex % BLESSINGS.length];
  state.blessingIndex++;
  el.blessingText.textContent = entry.text;
  el.blessingTask.innerHTML = `🎯 <strong>課室小任務：</strong>${entry.task}`;
  el.blessingCard.hidden = false;

  // 用粵語溫柔讀出祝福語和小任務
  speakCantonese(`${entry.text} 小任務：${entry.task}`);

  // 停留時間延長多 3 秒（共約 7.9 秒），方便全班睇清及完成小任務！
  clearTimeout(state.blessingTimeout);
  state.blessingTimeout = setTimeout(() => {
    el.blessingCard.hidden = true;
  }, 7900);
}

// 找出畫面上最適合被手勢捉住的物件（優先選已經落到畫面內、位置較低的那個）
function pickBestTarget(list) {
  const alive = list.filter((it) => !it.caught && it.y > -40);
  if (alive.length === 0) return list.find((it) => !it.caught) || null;
  return alive.reduce((best, cur) => (cur.y > best.y ? cur : best));
}

// 令互動後的「福」字或紅包立即退出清單並播放消失動畫後移除
function removeCaughtItem(list, item) {
  item.caught = true;
  item.el.style.pointerEvents = "none";
  const idx = list.indexOf(item);
  if (idx > -1) list.splice(idx, 1);

  if (state.reduceMotion) {
    item.el.remove();
  } else {
    item.el.classList.add("caught");
    setTimeout(() => item.el.remove(), 250);
  }
}

function catchFu(targetFu = null) {
  const item = targetFu || pickBestTarget(state.activeFus);
  if (!item || item.caught) {
    setFufuAction("idle", "👀 金色「福」字就快飄落嚟喇，準備握拳捉住佢！", 2000);
    if (state.activeFus.length === 0) {
      createFallingFu();
    }
    return false;
  }

  // 記錄被捉住時的精確位置，讓飛入集福袋動畫從這裡出發
  const rect = item.el.getBoundingClientRect();
  const startX = rect.left + rect.width / 2;
  const startY = rect.top + rect.height / 2;

  // 互動後立即消失
  removeCaughtItem(state.activeFus, item);
  spawnFirework(startX, startY, 0.72);
  sfx.fu();
  flyGoldenFuToBag(startX, startY);

  state.fuCount = Math.min(TARGET_FU, state.fuCount + 1);
  state.fuCombo++;
  updateHUD();

  // 每連續捉到 3 個「福」字觸發「三福臨門！」連擊驚喜
  if (state.fuCombo > 0 && state.fuCombo % 3 === 0) {
    sfx.combo();
    launchFireworkShow(state.reduceMotion ? 1 : 2);
    bumpElement(el.fuBagTarget);
    showBanner(`🌟 ${state.fuCombo} 連擊！三福臨門！`, 2300);
    setFufuAction("dance", `嘩！連捉 ${state.fuCombo} 個「福」字！好犀利呀！`, 2600);
  } else {
    showBanner(`✨ 捉到「福」字 +1！（連擊 ${state.fuCombo}）`, 2000);
    setFufuAction("cheer", "好叻呀！又捉到一個「福」字！", 2300);
  }
  checkWinCondition();

  // 如果畫面暫時無其他「福」字，稍後從上方溫柔補一個
  if (state.activeFus.length === 0 && state.phase === "playing") {
    clearTimeout(state.fuRefillTimeout);
    state.fuRefillTimeout = setTimeout(createFallingFu, 2200);
  }
  return true;
}

function catchHongbao(targetPacket = null) {
  const packet = targetPacket || pickBestTarget(state.activePackets);
  if (!packet || packet.caught) {
    setFufuAction("idle", "👀 紅包就快飄落嚟喇，準備比個 ✌️ 剪刀手捉住佢！", 2200);
    if (state.activePackets.length === 0) {
      createFallingHongbao();
    }
    return false;
  }

  const r = packet.el.getBoundingClientRect();
  // 互動後立即消失
  removeCaughtItem(state.activePackets, packet);
  spawnFirework(r.left + r.width / 2, r.top + r.height / 2, 0.72);

  sfx.hongbao();
  state.hongbaoCount = Math.min(TARGET_HB, state.hongbaoCount + 1);
  updateHUD();
  bumpElement(el.hongbaoTarget);
  setFufuAction("cheer", "嘩！捉到紅包喇！送你一句祝福！", 2400);
  showBlessingPopup();
  checkWinCondition();

  // 如果畫面暫時無其他紅包，稍後從上方溫柔補一個
  if (state.activePackets.length === 0 && state.phase === "playing") {
    clearTimeout(state.hbRefillTimeout);
    state.hbRefillTimeout = setTimeout(createFallingHongbao, 2600);
  }
  return true;
}

// -------------------- 8. 金色「福」字飛入右上角集福袋（放慢速度更好睇） --------------------
function flyGoldenFuToBag(fromX = null, fromY = null) {
  const stageRect = el.stage.getBoundingClientRect();
  const bagRect = el.fuBagTarget.getBoundingClientRect();

  const startX = fromX !== null ? fromX : stageRect.left + stageRect.width * 0.48;
  const startY = fromY !== null ? fromY : stageRect.top + stageRect.height * 0.5;
  const endX = bagRect.left + bagRect.width / 2;
  const endY = bagRect.top + bagRect.height / 2;

  const fuEl = document.createElement("div");
  fuEl.className = "flying-fu";
  fuEl.textContent = "福";
  fuEl.style.left = `${startX}px`;
  fuEl.style.top = `${startY}px`;
  el.flyLayer.appendChild(fuEl);

  if (state.reduceMotion) {
    setTimeout(() => {
      fuEl.remove();
      bumpElement(el.fuBagTarget);
    }, 950);
    return;
  }

  // 先在畫面中央慢慢浮現停留，再緩緩飛入右上角集福袋
  const anim = fuEl.animate(
    [
      { left: `${startX}px`, top: `${startY}px`, transform: "translate(-50%, -50%) scale(0.45) rotate(-14deg)", opacity: 0.25 },
      { left: `${startX}px`, top: `${startY - 68}px`, transform: "translate(-50%, -50%) scale(1.42) rotate(4deg)", opacity: 1, offset: 0.28 },
      { left: `${startX}px`, top: `${startY - 76}px`, transform: "translate(-50%, -50%) scale(1.32) rotate(-2deg)", opacity: 1, offset: 0.56 },
      { left: `${endX}px`, top: `${endY}px`, transform: "translate(-50%, -50%) scale(0.28) rotate(18deg)", opacity: 0.92 },
    ],
    { duration: 1650, easing: "cubic-bezier(0.22, 0.85, 0.3, 1)" }
  );

  anim.onfinish = () => {
    fuEl.remove();
    bumpElement(el.fuBagTarget);
  };
}

function triggerLionParade() {
  const chant = CHANTS[state.chantIndex % CHANTS.length];
  state.chantIndex++;
  sfx.lionDrum();
  showBanner(`🥁 ${chant}`, 3400);
  setFufuAction("wave", chant, 3600);
  if (el.lionGreet) {
    el.lionGreet.textContent = chant.includes("：") ? chant.split("：")[1] : "恭喜發財！";
  }

  el.lionParade.hidden = false;
  el.lionParade.classList.remove("run");
  void el.lionParade.offsetWidth;
  if (!state.reduceMotion) {
    el.lionParade.classList.add("run");
    // 舞獅跑到中央停低拜年嗰一刻（約 0.9s），灑下喜慶金幣雨！
    setTimeout(() => spawnGoldCoins(26), 900);
    setTimeout(() => {
      el.lionParade.hidden = true;
      el.lionParade.classList.remove("run");
    }, 3650);
  } else {
    spawnGoldCoins(10);
    setTimeout(() => {
      el.lionParade.hidden = true;
    }, 2000);
  }
}

// -------------------- 9. 執行六大手勢指令（輕鬆升級＋極簡防誤觸版） --------------------
function triggerGesture(gestureKey, options = {}) {
  // 大合照在結算畫面也可重溫；其餘手勢在進行中才能觸發
  const allowOnEnd = gestureKey === "both_open" && state.phase === "complete";
  if (state.phase !== "playing" && !allowOnEnd) return;
  if (!options.bypassCooldown && !canTrigger(gestureKey)) return;

  switch (gestureKey) {
    case "open_palm": {
      // 按目前場景施展不同節慶魔法！
      const scene = SCENES[state.sceneIndex];
      if (scene.id === "lantern") {
        sfx.firework();
        spawnSkyLanterns(7);
        spawnFirework(window.innerWidth * 0.52, window.innerHeight * 0.28, 0.9);
        showBanner("🏮 孔明燈升空！新年快樂！", 1800);
        setFufuAction("cheer", "好靚嘅孔明燈呀！一齊許願！", 2200);
      } else if (scene.id === "faichun") {
        sfx.hongbao();
        spawnPeachPetals(30);
        showBanner("🌸 桃花滿天飛！笑口常開！", 1800);
        setFufuAction("cheer", "桃花朵朵開，全班都好開心！", 2200);
      } else {
        sfx.firework();
        launchFireworkShow(state.reduceMotion ? 2 : 5);
        spawnShootingStar();
        showBanner("🎆 彩虹大煙花！新年快樂！", 1800);
        setFufuAction("cheer", "嘩！好燦爛嘅雙層煙花！", 2200);
      }
      break;
    }

    case "fist":
      catchFu();
      break;

    case "swipe": {
      const dir = options.direction === -1 ? -1 : 1;
      applyScene(state.sceneIndex + dir, true);
      break;
    }

    case "peace":
    case "pinch":
      catchHongbao();
      break;

    case "both_open":
      openGroupPhotoMoment();
      break;

    case "thumbs_up":
    case "wave":
      triggerLionParade();
      break;
  }
}

// 繪製圓角矩形工具
function drawRoundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// 五款可愛大合照相框（每次拍照隨機抽一款，包含小羊圖案與新年祝福）
const PHOTO_FRAMES = [
  {
    id: "lamb_gold",
    name: "羊羊得意紅金框",
    title: "🐑 羊羊得意迎新春・全班大合照 🏮",
    blessing: "祝全班羊羊得意・學業進步！",
    textDark: false,
  },
  {
    id: "peach_pink",
    name: "粉紅桃花迎春框",
    title: "🌸 桃花朵朵開・福福大合照 🌸",
    blessing: "祝全班笑口常開・友誼永固！",
    textDark: true,
  },
  {
    id: "night_firework",
    name: "煙花夜空璀璨框",
    title: "🎆 煙花綻放賀新歲・全班大合照 🎆",
    blessing: "祝全班步步高升・夢想成真！",
    textDark: false,
  },
  {
    id: "faichun_bless",
    name: "揮春祝福喜慶框",
    title: "🧧 滿堂吉慶賀新年・全班大合照 🧧",
    blessing: "祝全班大吉大利・聰明伶俐！",
    textDark: false,
  },
  {
    id: "cloud_cream",
    name: "祥雲奶油雙羊框",
    title: "☁️ 喜氣洋洋小羊框・全班大合照 🐑",
    blessing: "祝全班喜氣洋洋・身體健康！",
    textDark: true,
  },
];

// 隨機挑選一款相框（盡量不與上一張重複，讓每次拍照都有驚喜）
function pickRandomPhotoFrame() {
  const candidates = PHOTO_FRAMES.filter((f) => f.id !== state.lastFrameId);
  const pool = candidates.length > 0 ? candidates : PHOTO_FRAMES;
  const chosen = pool[Math.floor(Math.random() * pool.length)];
  state.lastFrameId = chosen.id;
  return chosen;
}

// 繪製可愛卡通小羊「福福」貼紙（向量繪製，完全離線清晰）
function drawMiniLamb(ctx, cx, cy, scale = 1, opts = {}) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  // 耳朵
  [-40, 40].forEach((ex, idx) => {
    ctx.save();
    ctx.translate(ex, -8);
    ctx.rotate(idx === 0 ? -0.35 : 0.35);
    ctx.fillStyle = "#FFFDF8";
    ctx.strokeStyle = "#7A3E1D";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(0, 0, 18, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#FFB3C6";
    ctx.beginPath();
    ctx.ellipse(0, 1, 10, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });

  // 金色小羊角
  ctx.fillStyle = "#FFD166";
  ctx.strokeStyle = "#7A3E1D";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(-28, -32, 11, Math.PI * 0.4, Math.PI * 1.9);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(28, -32, 11, Math.PI * 1.1, Math.PI * 0.6);
  ctx.fill();
  ctx.stroke();

  // 臉部
  ctx.fillStyle = "#FFF3DF";
  ctx.strokeStyle = "#7A3E1D";
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.ellipse(0, 4, 38, 33, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 蓬鬆羊毛瀏海
  ctx.fillStyle = "#FFFFFF";
  [
    [-22, -22, 14],
    [-8, -28, 15],
    [8, -28, 15],
    [22, -22, 14],
  ].forEach(([wx, wy, wr]) => {
    ctx.beginPath();
    ctx.arc(wx, wy, wr, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.strokeStyle = "#7A3E1D";
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(0, -19, 32, Math.PI * 1.08, Math.PI * 1.92);
  ctx.stroke();

  // 頭飾：小紅帽（預設）或桃花髮飾
  if (opts.flower) {
    drawPeachBlossom(ctx, 20, -34, 14);
  } else {
    ctx.fillStyle = "#D9232A";
    ctx.strokeStyle = "#7A3E1D";
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(0, -30, 22, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#FFD166";
    drawRoundedRect(ctx, -25, -34, 50, 9, 5);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, -54, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // 粉紅腮紅
  ctx.fillStyle = "rgba(255, 143, 171, 0.72)";
  ctx.beginPath();
  ctx.ellipse(-22, 12, 8.5, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(22, 12, 8.5, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // 眼睛與閃亮高光
  ctx.fillStyle = "#3B2314";
  ctx.beginPath();
  ctx.ellipse(-14, 1, 5.2, 6.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(14, 1, 5.2, 6.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#FFFFFF";
  ctx.beginPath();
  ctx.arc(-12, -1.5, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(16, -1.5, 2.2, 0, Math.PI * 2);
  ctx.fill();

  // 鼻子與開心微笑
  ctx.fillStyle = "#FF8FAB";
  ctx.beginPath();
  ctx.ellipse(0, 10, 4.5, 3, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#7A3E1D";
  ctx.lineWidth = 3.2;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(0, 13, 10, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();

  // 喜慶紅領結
  ctx.fillStyle = opts.flower ? "#FF8FAB" : "#D9232A";
  ctx.strokeStyle = "#7A3E1D";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 38);
  ctx.lineTo(-16, 31);
  ctx.lineTo(-16, 47);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, 38);
  ctx.lineTo(16, 31);
  ctx.lineTo(16, 47);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#FFD166";
  ctx.beginPath();
  ctx.arc(0, 38, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

// 繪製五瓣桃花
function drawPeachBlossom(ctx, cx, cy, r = 18) {
  ctx.save();
  ctx.translate(cx, cy);
  for (let i = 0; i < 5; i++) {
    ctx.save();
    ctx.rotate((Math.PI * 2 * i) / 5);
    ctx.fillStyle = i % 2 === 0 ? "#FF9EB5" : "#FFC2D1";
    ctx.beginPath();
    ctx.ellipse(0, -r * 0.58, r * 0.38, r * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = "#FFD166";
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.28, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// 繪製卡通煙花星芒
function drawStarburst(ctx, cx, cy, r, color) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = color;
  ctx.lineCap = "round";
  for (let i = 0; i < 10; i++) {
    const angle = (Math.PI * 2 * i) / 10;
    const len = i % 2 === 0 ? r : r * 0.62;
    ctx.lineWidth = i % 2 === 0 ? 5 : 3.5;
    ctx.beginPath();
    ctx.moveTo(Math.cos(angle) * (r * 0.25), Math.sin(angle) * (r * 0.25));
    ctx.lineTo(Math.cos(angle) * len, Math.sin(angle) * len);
    ctx.stroke();
  }
  ctx.fillStyle = "#FFFDF5";
  ctx.beginPath();
  ctx.arc(0, 0, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// 繪製可愛祥雲
function drawCloud(ctx, cx, cy, scale = 1, fill = "rgba(255, 255, 255, 0.72)") {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(-28, 6, 18, 0, Math.PI * 2);
  ctx.arc(-4, -8, 24, 0, Math.PI * 2);
  ctx.arc(24, 0, 19, 0, Math.PI * 2);
  ctx.fillRect(-28, 4, 54, 20);
  ctx.fill();
  ctx.restore();
}

// 繪製小揮春條幅
function drawMiniFaiChun(ctx, cx, cy, chars) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = "#D91E26";
  ctx.strokeStyle = "#FFD166";
  ctx.lineWidth = 4;
  drawRoundedRect(ctx, -26, -98, 52, 196, 8);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#FFF5B8";
  ctx.font = "900 32px 'Noto Sans TC', 'PingFang HK', sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  [...chars].forEach((ch, i) => {
    ctx.fillText(ch, 0, -63 + i * 42);
  });
  ctx.restore();
}

// 繪製金色「福」或「春」方印章
function drawFuSeal(ctx, cx, cy, size = 86, char = "福", angle = 0.12) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.fillStyle = "#FFD166";
  ctx.strokeStyle = "#FFFDF5";
  ctx.lineWidth = 6;
  drawRoundedRect(ctx, -size / 2, -size / 2, size, size, 18);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#8E0C14";
  ctx.font = `900 ${Math.round(size * 0.62)}px 'Noto Sans TC', 'PingFang HK', sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(char, 0, 3);
  ctx.restore();
}

// 在本機離線 Canvas 合成 1280×720 喜慶大合照紀念相片（支援 5 款隨機相框）
function generateClassPhotoDataUrl(frame = PHOTO_FRAMES[0]) {
  const W = 1280;
  const H = 720;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");

  // 相片視窗座標（上方預留學校名稱徽章與標題空間）
  const px = frame.id === "faichun_bless" ? 114 : 84;
  const py = 120;
  const pw = W - px * 2;
  const ph = 480;

  // 1) 依相框款式繪製不同背景
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  if (frame.id === "peach_pink") {
    bg.addColorStop(0, "#FFE0E9");
    bg.addColorStop(0.55, "#FFB8CC");
    bg.addColorStop(1, "#FF9EB5");
  } else if (frame.id === "night_firework") {
    bg.addColorStop(0, "#19133F");
    bg.addColorStop(0.55, "#3E185C");
    bg.addColorStop(1, "#7B1E45");
  } else if (frame.id === "cloud_cream") {
    bg.addColorStop(0, "#FFF9EE");
    bg.addColorStop(0.6, "#FFEED2");
    bg.addColorStop(1, "#FFE2B2");
  } else if (frame.id === "faichun_bless") {
    bg.addColorStop(0, "#C91F27");
    bg.addColorStop(0.55, "#9A0F17");
    bg.addColorStop(1, "#6E080E");
  } else {
    bg.addColorStop(0, "#B8141D");
    bg.addColorStop(0.55, "#8E0C14");
    bg.addColorStop(1, "#62070C");
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // 揮春框加入淡金色菱形宮廷紋理
  if (frame.id === "faichun_bless") {
    ctx.strokeStyle = "rgba(255, 209, 102, 0.14)";
    ctx.lineWidth = 3;
    for (let x = -40; x < W + 80; x += 80) {
      for (let y = -40; y < H + 80; y += 80) {
        ctx.beginPath();
        ctx.moveTo(x, y - 34);
        ctx.lineTo(x + 34, y);
        ctx.lineTo(x, y + 34);
        ctx.lineTo(x - 34, y);
        ctx.closePath();
        ctx.stroke();
      }
    }
  }

  // 2) 中央相片區（有鏡頭放鏡像照片；無鏡頭放可愛新年紀念卡）
  ctx.save();
  drawRoundedRect(ctx, px, py, pw, ph, 28);
  ctx.clip();

  const hasLiveCam =
    state.camActive &&
    el.webcam.readyState >= 2 &&
    el.webcam.videoWidth > 0 &&
    el.webcam.videoHeight > 0;

  if (hasLiveCam) {
    const vw = el.webcam.videoWidth;
    const vh = el.webcam.videoHeight;
    const scale = Math.max(pw / vw, ph / vh);
    const dw = vw * scale;
    const dh = vh * scale;
    const dx = px + (pw - dw) / 2;
    const dy = py + (ph - dh) / 2;

    ctx.translate(W, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(el.webcam, W - dx - dw, dy, dw, dh);
  } else {
    // 無鏡頭後備：繪製配合相框主題的新春紀念底圖
    const posterGrad = ctx.createRadialGradient(W / 2, py + 170, 40, W / 2, py + 240, 620);
    if (frame.id === "night_firework") {
      posterGrad.addColorStop(0, "#4B226E");
      posterGrad.addColorStop(0.55, "#281548");
      posterGrad.addColorStop(1, "#160E2F");
    } else if (frame.id === "peach_pink") {
      posterGrad.addColorStop(0, "#FF8FAB");
      posterGrad.addColorStop(0.55, "#E63956");
      posterGrad.addColorStop(1, "#9E1B3A");
    } else {
      posterGrad.addColorStop(0, "#FF8C52");
      posterGrad.addColorStop(0.52, "#D62229");
      posterGrad.addColorStop(1, "#7F0B12");
    }
    ctx.fillStyle = posterGrad;
    ctx.fillRect(px, py, pw, ph);

    for (let i = 0; i < 24; i++) {
      const sx = px + 60 + ((i * 197) % (pw - 120));
      const sy = py + 44 + ((i * 131) % (ph - 90));
      ctx.fillStyle = i % 2 === 0 ? "rgba(255, 224, 130, 0.85)" : "rgba(255, 190, 208, 0.78)";
      ctx.beginPath();
      ctx.arc(sx, sy, 4 + (i % 4) * 1.5, 0, Math.PI * 2);
      ctx.fill();
    }

    drawMiniLamb(ctx, W / 2, py + 176, 1.48, { flower: frame.id === "peach_pink" });

    ctx.fillStyle = "#FFF5C0";
    ctx.font = "900 78px 'Noto Sans TC', 'PingFang HK', sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("新年快樂！", W / 2, py + 318);

    ctx.fillStyle = "#FFF9F0";
    ctx.font = "700 36px 'Noto Sans TC', 'PingFang HK', sans-serif";
    ctx.fillText(frame.blessing, W / 2, py + 404);
  }
  ctx.restore();

  // 3) 依相框款式繪製邊框與外圍飾物
  const borderColor =
    frame.id === "peach_pink" ? "#FF5C8A" : frame.id === "cloud_cream" ? "#D9232A" : "#FFD166";
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 10;
  drawRoundedRect(ctx, px, py, pw, ph, 28);
  ctx.stroke();

  ctx.strokeStyle = frame.textDark ? "#F4A900" : "#FFF4CC";
  ctx.lineWidth = 4.5;
  drawRoundedRect(ctx, 20, 20, W - 40, H - 40, 34);
  ctx.stroke();

  // 4) 各款專屬外框裝飾＋可愛小羊貼紙
  if (frame.id === "lamb_gold") {
    drawFuSeal(ctx, W - 92, 134, 88, "福", 0.14);
    drawMiniLamb(ctx, 92, 548, 0.96, { flower: false });
    drawStarburst(ctx, 64, 152, 26, "#FFD166");
    drawStarburst(ctx, W - 64, 520, 24, "#FFD166");
  } else if (frame.id === "peach_pink") {
    drawPeachBlossom(ctx, 74, 128, 30);
    drawPeachBlossom(ctx, 118, 178, 22);
    drawPeachBlossom(ctx, W - 76, 132, 32);
    drawPeachBlossom(ctx, W - 68, 520, 26);
    drawMiniLamb(ctx, 96, 542, 0.98, { flower: true });
    drawFuSeal(ctx, W - 92, 188, 76, "春", 0.12);
  } else if (frame.id === "night_firework") {
    drawStarburst(ctx, 72, 150, 34, "#FFD166");
    drawStarburst(ctx, W - 70, 156, 36, "#FF9EB5");
    drawStarburst(ctx, W - 68, 468, 30, "#72EFDD");
    drawStarburst(ctx, 108, 290, 22, "#FFA94D");
    drawMiniLamb(ctx, 96, 542, 0.98, { flower: false });
    drawFuSeal(ctx, W - 90, 560, 76, "福", -0.1);
  } else if (frame.id === "faichun_bless") {
    drawMiniFaiChun(ctx, 62, 305, "學業進步");
    drawMiniFaiChun(ctx, W - 62, 305, "身體健康");
    drawFuSeal(ctx, W - 110, 126, 76, "福", 0.12);
    drawMiniLamb(ctx, 114, 548, 0.94, { flower: false });
  } else if (frame.id === "cloud_cream") {
    drawCloud(ctx, 84, 152, 0.95, "rgba(255, 255, 255, 0.9)");
    drawCloud(ctx, W - 88, 154, 0.95, "rgba(255, 255, 255, 0.9)");
    drawMiniLamb(ctx, 94, 542, 0.96, { flower: false });
    drawMiniLamb(ctx, W - 94, 542, 0.96, { flower: true });
    drawFuSeal(ctx, W - 86, 128, 72, "春", 0.15);
  }

  // 5) 頂部學校名稱＋活動徽章（「保良局世德小學・中華文藝日」）與標題橫額
  ctx.save();
  const schoolBadgeW = 430;
  const schoolBadgeH = 34;
  ctx.fillStyle = frame.textDark ? "#C81D25" : "#FFD166";
  drawRoundedRect(ctx, W / 2 - schoolBadgeW / 2, 24, schoolBadgeW, schoolBadgeH, 17);
  ctx.fill();
  ctx.fillStyle = frame.textDark ? "#FFF8E7" : "#7A0C12";
  ctx.font = "900 20px 'Noto Sans TC', 'PingFang HK', sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(SCHOOL_NAME, W / 2, 41);
  ctx.restore();

  ctx.fillStyle = frame.textDark ? "#A6111B" : "#FFD166";
  ctx.font = "900 42px 'Noto Sans TC', 'PingFang HK', sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(frame.title, W / 2, 86);

  // 6) 底部成績、日期與專屬新年祝福
  const today = new Date();
  const dateStr = `${today.getFullYear()}年${today.getMonth() + 1}月${today.getDate()}日`;

  ctx.fillStyle = frame.textDark ? "#7A1219" : "#FFF8E7";
  ctx.font = "900 30px 'Noto Sans TC', 'PingFang HK', sans-serif";
  ctx.textAlign = "left";
  ctx.fillText(`福字 ${state.fuCount}/${TARGET_FU}・紅包 ${state.hongbaoCount}/${TARGET_HB}　${dateStr}`, 168, 650);

  ctx.fillStyle = frame.textDark ? "#C81D25" : "#FFD166";
  ctx.textAlign = "right";
  ctx.fillText(frame.blessing, W - 168, 650);

  return canvas.toDataURL("image/png");
}

function triggerShutterFlash() {
  el.shutterFlash.classList.remove("flash");
  void el.shutterFlash.offsetWidth;
  el.shutterFlash.classList.add("flash");
}

function captureClassPhoto() {
  sfx.shutter();
  triggerShutterFlash();
  const chosenFrame = pickRandomPhotoFrame();
  state.photoDataUrl = generateClassPhotoDataUrl(chosenFrame);

  el.photoCountdown.hidden = true;
  el.photoLiveMirror.hidden = true;
  el.photoNoCamStage.hidden = true;
  el.capturedPhotoImg.src = state.photoDataUrl;
  el.capturedPhotoImg.hidden = false;
  el.downloadPhotoBtn.hidden = false;
  el.photoCaption.textContent = `🎉 抽到【${chosenFrame.name}】！按「下載相片」儲存啦～`;
  launchFireworkShow(state.reduceMotion ? 2 : 4);
}

function startPhotoCountdown() {
  clearInterval(state.photoCountdownTimer);
  el.downloadPhotoBtn.hidden = true;
  el.capturedPhotoImg.hidden = true;

  // 有鏡頭就顯示即時鏡像畫面；無鏡頭就顯示喜慶底板
  if (state.camActive && webcamStream) {
    el.photoLiveMirror.srcObject = webcamStream;
    el.photoLiveMirror.hidden = false;
    el.photoNoCamStage.hidden = true;
  } else {
    el.photoLiveMirror.hidden = true;
    el.photoNoCamStage.hidden = false;
  }

  let count = 3;
  const renderCount = (num) => {
    el.photoCountdown.hidden = false;
    el.photoCountdown.textContent = String(num);
    el.photoCountdown.classList.remove("pop");
    void el.photoCountdown.offsetWidth;
    el.photoCountdown.classList.add("pop");
    el.photoCaption.textContent = `📸 預備影大合照！倒數 ${num}...`;
    sfx.countdownBeep(num);
  };

  renderCount(count);
  state.photoCountdownTimer = setInterval(() => {
    count--;
    if (count > 0) {
      renderCount(count);
    } else {
      clearInterval(state.photoCountdownTimer);
      captureClassPhoto();
    }
  }, 1000);
}

function openGroupPhotoMoment() {
  // 合照時暫時停下遊戲倒數，讓全班慢慢擺 Pose 笑一個
  if (state.phase === "playing") {
    state.photoPausedGame = true;
    state.phase = "paused";
  } else {
    state.photoPausedGame = false;
  }

  el.photoOverlay.hidden = false;
  setFufuAction("dance", "大家一齊笑一個！3、2、1 影大合照啦！", 6000);
  launchFireworkShow(state.reduceMotion ? 1 : 3);

  clearInterval(state.celebrationInterval);
  if (!state.reduceMotion) {
    state.celebrationInterval = setInterval(() => {
      if (el.photoOverlay.hidden && el.endOverlay.hidden) {
        clearInterval(state.celebrationInterval);
        return;
      }
      launchFireworkShow(2);
    }, 1700);
  }

  startPhotoCountdown();
}

function downloadClassPhoto() {
  if (!state.photoDataUrl) return;
  const now = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}_${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
  const link = document.createElement("a");
  link.href = state.photoDataUrl;
  link.download = `福福迎新春大合照_${stamp}.png`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  showBanner("💾 已下載大合照相片！", 1800);
}

function closeGroupPhotoMoment() {
  clearInterval(state.photoCountdownTimer);
  el.photoOverlay.hidden = true;
  if (state.photoPausedGame && state.phase === "paused") {
    state.photoPausedGame = false;
    state.phase = "playing";
  }
  if (el.endOverlay.hidden) {
    clearInterval(state.celebrationInterval);
  }
}

// -------------------- 10. 遊戲流程（開始、計時、暫停、結算、重置） --------------------
function startGameLoop() {
  clearInterval(state.timerInterval);
  clearInterval(state.spawnInterval);
  clearInterval(state.fuSpawnInterval);

  state.timerInterval = setInterval(() => {
    if (state.phase !== "playing") return;
    state.timeLeft--;
    updateHUD();
    if (state.timeLeft <= 0) {
      finishGame(false);
    }
  }, 1000);

  // 依難度設定間隔慢慢飄落金色「福」字
  state.fuSpawnInterval = setInterval(() => {
    if (state.phase === "playing") createFallingFu();
  }, currentDiff.fuSpawnMs);

  // 依難度設定間隔飄落新紅包
  state.spawnInterval = setInterval(() => {
    if (state.phase === "playing") createFallingHongbao();
  }, currentDiff.hbSpawnMs);

  // 開場先錯開慢慢放下一個金色「福」字同一個紅包，讓學生即刻睇到目標
  setTimeout(createFallingFu, 600);
  setTimeout(createFallingHongbao, 2200);
  setTimeout(createFallingFu, 4400);
}

function enterPlayingMode() {
  state.phase = "playing";
  el.startOverlay.hidden = true;
  el.pauseOverlay.hidden = true;
  el.endOverlay.hidden = true;
  el.photoOverlay.hidden = true;
  el.blessingCard.hidden = true;
  el.pauseBtn.textContent = "⏸ 暫停";

  updateHUD();
  startGameLoop();
  startBgm();
  launchFireworkShow(state.reduceMotion ? 1 : 2);
  setFufuAction("wave", "準備好未？做手勢一齊迎新春！", 2600);
}

function togglePause() {
  if (state.phase === "playing") {
    state.phase = "paused";
    stopSpeech();
    el.pauseOverlay.hidden = false;
    el.pauseBtn.textContent = "▶ 繼續";
  } else if (state.phase === "paused") {
    state.phase = "playing";
    el.pauseOverlay.hidden = true;
    el.pauseBtn.textContent = "⏸ 暫停";
  }
}

function checkWinCondition() {
  if (state.fuCount >= TARGET_FU && state.hongbaoCount >= TARGET_HB) {
    setTimeout(() => {
      if (state.phase === "playing") finishGame(true);
    }, 650);
  }
}

function finishGame(isWin) {
  state.phase = isWin ? "complete" : "timeup";
  clearInterval(state.timerInterval);
  clearInterval(state.spawnInterval);
  clearInterval(state.fuSpawnInterval);
  clearTimeout(state.fuRefillTimeout);
  clearTimeout(state.hbRefillTimeout);
  clearFallingItems();
  el.blessingCard.hidden = true;
  el.photoOverlay.hidden = true;

  el.finalFuCount.textContent = `${state.fuCount} / ${TARGET_FU}`;
  el.finalHbCount.textContent = `${state.hongbaoCount} / ${TARGET_HB}`;
  el.finalTimeLeft.textContent = formatTime(state.timeLeft);

  if (isWin) {
    el.endTitle.textContent = "🎉 恭喜全班完成挑戰！";
    el.endSubtitle.textContent = "大家合作無間，福氣滿滿迎新年！";
    el.finalBlessing.textContent =
      "祝全班同學新一年聰明伶俐、身體健康、學業進步、笑口常開！";
    sfx.win();
  } else {
    el.endTitle.textContent = "👏 時間到！大家好叻！";
    el.endSubtitle.textContent = `全班一齊收集咗 ${state.fuCount} 個「福」字同 ${state.hongbaoCount} 個紅包！`;
    el.finalBlessing.textContent =
      "多謝全班落力參與！祝大家新年快樂、大吉大利，下一班可以繼續挑戰！";
    sfx.photo();
  }

  el.endOverlay.hidden = false;
  setFufuAction("dance", "多謝大家！新年快樂！", 0);
  launchFireworkShow(state.reduceMotion ? 2 : 5);
  clearInterval(state.celebrationInterval);
  if (!state.reduceMotion) {
    state.celebrationInterval = setInterval(() => {
      if (el.endOverlay.hidden && el.photoOverlay.hidden) {
        clearInterval(state.celebrationInterval);
        return;
      }
      launchFireworkShow(2);
    }, 1600);
  }
}

function resetGame() {
  clearInterval(state.timerInterval);
  clearInterval(state.spawnInterval);
  clearInterval(state.fuSpawnInterval);
  clearTimeout(state.fuRefillTimeout);
  clearTimeout(state.hbRefillTimeout);
  clearInterval(state.celebrationInterval);
  clearInterval(state.photoCountdownTimer);
  clearTimeout(state.blessingTimeout);
  stopSpeech();
  state.photoPausedGame = false;
  clearFallingItems();

  state.fuCount = 0;
  state.fuCombo = 0;
  state.hongbaoCount = 0;
  state.timeLeft = GAME_DURATION;
  state.lastTriggered = {};
  el.gestureCards.forEach((c) => {
    const bar = c.querySelector(".cooldown-bar");
    if (bar) {
      bar.style.transition = "none";
      bar.style.width = "0%";
    }
  });

  applyScene(0, false);
  enterPlayingMode();
}

// -------------------- 11. 鏡頭與 MediaPipe 即時手勢辨識 --------------------
let handLandmarker = null;
let webcamStream = null;
let lastVideoTime = -1;
let detectLoopRunning = false;

// 滑動動作的歷史紀錄
let swipeHistory = [];
let holdCounters = { open_palm: 0, fist: 0, peace: 0, both_open: 0, thumbs_up: 0 };

// 計算兩點距離
function dist(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

// 判斷手指是否伸直
function isFingerExtended(lm, tipIdx, pipIdx, mcpIdx) {
  const wrist = lm[0];
  return (
    dist(lm[tipIdx], wrist) > dist(lm[pipIdx], wrist) * 1.12 &&
    dist(lm[tipIdx], wrist) > dist(lm[mcpIdx], wrist) * 1.24
  );
}

// 判斷手指是否彎曲（握拳用）
function isFingerCurled(lm, tipIdx, pipIdx) {
  const wrist = lm[0];
  return dist(lm[tipIdx], wrist) < dist(lm[pipIdx], wrist) * 1.06;
}

// 判斷是否張開手掌
function isOpenPalm(lm) {
  const palmSize = dist(lm[0], lm[9]) || 0.1;
  const fourOpen =
    isFingerExtended(lm, 8, 6, 5) &&
    isFingerExtended(lm, 12, 10, 9) &&
    isFingerExtended(lm, 16, 14, 13) &&
    isFingerExtended(lm, 20, 18, 17);
  const thumbOut = dist(lm[4], lm[17]) > palmSize * 1.02;
  return fourOpen && thumbOut;
}

// 判斷是否握拳（四指收緊，且大拇指沒有向上豎起）
function isFist(lm) {
  return (
    isFingerCurled(lm, 8, 6) &&
    isFingerCurled(lm, 12, 10) &&
    isFingerCurled(lm, 16, 14) &&
    isFingerCurled(lm, 20, 18)
  );
}

// 判斷是否豎起大拇指（極簡防誤觸：四指收緊＋拇指明顯向上伸直）
function isThumbsUp(lm) {
  const palmSize = dist(lm[0], lm[9]) || 0.1;
  const fourCurled =
    isFingerCurled(lm, 8, 6) &&
    isFingerCurled(lm, 12, 10) &&
    isFingerCurled(lm, 16, 14) &&
    isFingerCurled(lm, 20, 18);
  const thumbUpward = lm[4].y < lm[3].y && lm[3].y < lm[2].y;
  const thumbAway = dist(lm[4], lm[5]) > palmSize * 0.58;
  const thumbHigh = lm[4].y < lm[5].y - palmSize * 0.18;
  return fourCurled && thumbUpward && thumbAway && thumbHigh;
}

// 判斷是否剪刀手（✌️ 食指＋中指伸直成 V 字，無名指＋尾指彎曲，極清晰防誤觸）
function isPeaceSign(lm) {
  const palmSize = dist(lm[0], lm[9]) || 0.1;
  const indexUp = isFingerExtended(lm, 8, 6, 5);
  const middleUp = isFingerExtended(lm, 12, 10, 9);
  const ringCurled = isFingerCurled(lm, 16, 14);
  const pinkyCurled = isFingerCurled(lm, 20, 18);
  const spreadApart = dist(lm[8], lm[12]) > palmSize * 0.24;
  return indexUp && middleUp && ringCurled && pinkyCurled && spreadApart;
}

// 偵測手指左右滑動（鏡像後方向直覺一致）
function detectSwipe(x, now) {
  swipeHistory.push({ x, t: now });
  swipeHistory = swipeHistory.filter((p) => now - p.t <= 420);
  if (swipeHistory.length < 4) return 0;

  const first = swipeHistory[0];
  const last = swipeHistory[swipeHistory.length - 1];
  const dt = last.t - first.t;
  if (dt < 120) return 0;

  // 預覽畫面有鏡像翻轉，所以要把 X 方向反過來
  const visualDx = -(last.x - first.x);
  if (Math.abs(visualDx) > 0.24) {
    swipeHistory = [];
    return visualDx > 0 ? 1 : -1;
  }
  return 0;
}

// 在右下角預覽畫布畫出手部骨骼點
const handCtx = el.handCanvas.getContext("2d");
const HAND_LINKS = [
  [0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],
  [5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],
  [13,17],[17,18],[18,19],[19,20],[0,17],
];

function drawHandSkeleton(allLandmarks) {
  const w = el.handCanvas.width;
  const h = el.handCanvas.height;
  handCtx.clearRect(0, 0, w, h);

  // 第 0 隻為最大／最前的「主追蹤手」（亮金色）；後排其他手淡色顯示避免干擾
  allLandmarks.forEach((lm, handIdx) => {
    const isPrimary = handIdx === 0;
    handCtx.strokeStyle = isPrimary ? "#FFD166" : "rgba(255, 249, 240, 0.35)";
    handCtx.lineWidth = isPrimary ? 3.5 : 2;
    HAND_LINKS.forEach(([a, b]) => {
      handCtx.beginPath();
      handCtx.moveTo(lm[a].x * w, lm[a].y * h);
      handCtx.lineTo(lm[b].x * w, lm[b].y * h);
      handCtx.stroke();
    });

    lm.forEach((pt, i) => {
      handCtx.fillStyle = isPrimary
        ? i === 4 || i === 8 ? "#FF5C6C" : "#FFFDF5"
        : "rgba(255, 249, 240, 0.45)";
      handCtx.beginPath();
      handCtx.arc(pt.x * w, pt.y * h, isPrimary ? (i === 4 || i === 8 ? 5 : 3.5) : 2.5, 0, Math.PI * 2);
      handCtx.fill();
    });
  });
}

// 計算手部在鏡頭畫面中的面積與手掌大小（用來鎖定最前／最大嗰隻手）
function getHandArea(lm) {
  let minX = 1, maxX = 0, minY = 1, maxY = 0;
  for (let i = 0; i < lm.length; i++) {
    if (lm[i].x < minX) minX = lm[i].x;
    if (lm[i].x > maxX) maxX = lm[i].x;
    if (lm[i].y < minY) minY = lm[i].y;
    if (lm[i].y > maxY) maxY = lm[i].y;
  }
  return Math.max(0, maxX - minX) * Math.max(0, maxY - minY);
}

function getPalmSize(lm) {
  return dist(lm[0], lm[9]);
}

// 最小有效手掌大小（過細代表距離太遠或在後排背景，避免誤觸）
const MIN_PALM_SIZE = 0.085;

function setCamStatus(mode, text) {
  el.camStatusDot.className = `status-dot ${mode}`;
  el.camStatusText.textContent = text;
}

function activateFallbackMode(message) {
  state.camActive = false;
  setCamStatus("error", "滑鼠／鍵盤模式");
  el.camPlaceholder.hidden = false;
  el.detectedBadge.textContent = "可點擊左邊手勢卡";
  el.sidebarModeHint.textContent = "點擊觸發";
  if (message) {
    el.startErrorMsg.textContent = message;
  }
}

async function initHandLandmarker() {
  if (handLandmarker) return handLandmarker;

  // 動態載入 MediaPipe 程式庫，離線時也不會令網站崩潰
  const visionModule = await import(MEDIAPIPE_CDN);
  const { FilesetResolver, HandLandmarker } = visionModule;

  const vision = await FilesetResolver.forVisionTasks(MEDIAPIPE_WASM);

  try {
    handLandmarker = await HandLandmarker.createFromOptions(vision, {
      baseOptions: { modelAssetPath: HAND_MODEL_URL, delegate: "GPU" },
      runningMode: "VIDEO",
      numHands: 2,
      minHandDetectionConfidence: 0.55,
      minHandPresenceConfidence: 0.5,
      minTrackingConfidence: 0.5,
    });
  } catch {
    // 若舊電腦不支援 GPU，自動切換至 CPU 模式
    handLandmarker = await HandLandmarker.createFromOptions(vision, {
      baseOptions: { modelAssetPath: HAND_MODEL_URL, delegate: "CPU" },
      runningMode: "VIDEO",
      numHands: 2,
      minHandDetectionConfidence: 0.55,
      minHandPresenceConfidence: 0.5,
      minTrackingConfidence: 0.5,
    });
  }

  return handLandmarker;
}

async function enableCameraAndStart() {
  el.startErrorMsg.textContent = "正在開啟本機鏡頭及載入手勢模型，請稍候…";
  el.startWithCamBtn.disabled = true;
  setCamStatus("loading", "載入手勢模型中…");

  try {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error("NO_CAMERA_API");
    }

    webcamStream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } },
      audio: false,
    });
    el.webcam.srcObject = webcamStream;
    await el.webcam.play();

    el.handCanvas.width = el.webcam.videoWidth || 320;
    el.handCanvas.height = el.webcam.videoHeight || 240;

    await initHandLandmarker();

    state.camActive = true;
    el.camPlaceholder.hidden = true;
    setCamStatus("on", "本機手勢辨識中");
    el.detectedBadge.textContent = "請舉起手勢～";
    el.sidebarModeHint.textContent = "舉手或點擊";
    el.startErrorMsg.textContent = "";

    enterPlayingMode();

    if (!detectLoopRunning) {
      detectLoopRunning = true;
      requestAnimationFrame(predictHandsLoop);
    }
  } catch (err) {
    console.warn("鏡頭或 MediaPipe 啟動失敗，自動切換後備模式：", err);
    if (webcamStream) {
      webcamStream.getTracks().forEach((t) => t.stop());
      webcamStream = null;
    }
    let msg = "未偵測到鏡頭或權限被拒絕，已自動切換為滑鼠／觸控／鍵盤模式，照常可以玩！";
    if (err && err.name === "NotAllowedError") {
      msg = "你拒絕了鏡頭權限，沒關係！已自動啟用滑鼠／鍵盤模式，遊戲一樣好玩！";
    } else if (err && err.message === "NO_CAMERA_API") {
      msg = "此瀏覽器開啟方式不支援鏡頭（例如直接雙擊檔案），請改用本機伺服器，或直接用滑鼠／鍵盤玩！";
    }
    activateFallbackMode(msg);
    el.startWithCamBtn.disabled = false;
  }
}

// 更新左側手勢卡片頂部的「手勢停留進度條」，讓學生知道要舉穩多半秒
function updateHoldBars(activeKey, ratio = 0) {
  el.gestureCards.forEach((card) => {
    const bar = card.querySelector(".hold-bar");
    const isTarget = card.dataset.gesture === activeKey && ratio > 0;
    card.classList.toggle("holding", isTarget);
    if (bar) {
      bar.style.width = isTarget ? `${Math.min(100, Math.round(ratio * 100))}%` : "0%";
    }
  });
}

function resetHoldCountersExcept(keepKey) {
  Object.keys(holdCounters).forEach((k) => {
    if (k !== keepKey) holdCounters[k] = 0;
  });
  if (!keepKey) updateHoldBars("", 0);
}

function processHandResults(landmarksList, now) {
  if (!landmarksList || landmarksList.length === 0) {
    resetHoldCountersExcept("");
    el.detectedBadge.textContent = "等待手勢…";
    return;
  }

  // 先檢查最前／最大嗰隻手是否太遠（防背景干擾）
  const lm = landmarksList[0];
  if (getPalmSize(lm) < MIN_PALM_SIZE) {
    resetHoldCountersExcept("");
    el.detectedBadge.textContent = "請行近少少～ 🙋";
    return;
  }

  // 1) 優先檢查：雙手同時張開（兩隻手都要夠大，避免後排同學誤觸合照）
  if (
    landmarksList.length >= 2 &&
    getPalmSize(landmarksList[1]) >= MIN_PALM_SIZE &&
    isOpenPalm(landmarksList[0]) &&
    isOpenPalm(landmarksList[1])
  ) {
    holdCounters.both_open++;
    resetHoldCountersExcept("both_open");
    updateHoldBars("both_open", holdCounters.both_open / 3);
    el.detectedBadge.textContent = `🙌 雙手張開 (${Math.min(3, holdCounters.both_open)}/3)`;
    if (holdCounters.both_open >= 3) {
      holdCounters.both_open = 0;
      updateHoldBars("", 0);
      triggerGesture("both_open");
    }
    return;
  }

  // 2) 檢查豎起大拇指（必須在握拳前檢查，避免誤判成握拳！）
  if (isThumbsUp(lm)) {
    holdCounters.thumbs_up++;
    resetHoldCountersExcept("thumbs_up");
    updateHoldBars("thumbs_up", holdCounters.thumbs_up / 3);
    el.detectedBadge.textContent = `👍 豎起大拇指 (${Math.min(3, holdCounters.thumbs_up)}/3)`;
    if (holdCounters.thumbs_up >= 3) {
      holdCounters.thumbs_up = 0;
      updateHoldBars("", 0);
      triggerGesture("thumbs_up");
    }
    return;
  }

  // 3) 檢查剪刀手（✌️ 拆紅包抽祝福＋小任務，取代易撞手的捏合）
  if (isPeaceSign(lm)) {
    holdCounters.peace++;
    resetHoldCountersExcept("peace");
    updateHoldBars("peace", holdCounters.peace / 3);
    el.detectedBadge.textContent = `✌️ 剪刀手 (${Math.min(3, holdCounters.peace)}/3)`;
    if (holdCounters.peace >= 3) {
      holdCounters.peace = 0;
      updateHoldBars("", 0);
      triggerGesture("peace");
    }
    return;
  }

  // 4) 檢查握拳（捉飄落「福」字＋連擊）
  if (isFist(lm)) {
    holdCounters.fist++;
    resetHoldCountersExcept("fist");
    updateHoldBars("fist", holdCounters.fist / 3);
    el.detectedBadge.textContent = `✊ 握拳 (${Math.min(3, holdCounters.fist)}/3)`;
    if (holdCounters.fist >= 3) {
      holdCounters.fist = 0;
      updateHoldBars("", 0);
      triggerGesture("fist");
    }
    return;
  }

  // 5) 檢查手指左右滑動（切換場景＋迎春小彩蛋）
  const swipeDir = detectSwipe(lm[8].x, now);
  if (swipeDir !== 0) {
    resetHoldCountersExcept("");
    el.detectedBadge.textContent = swipeDir > 0 ? "👉 向右滑動" : "👈 向左滑動";
    triggerGesture("swipe", { direction: swipeDir });
    return;
  }

  // 6) 檢查單手張開手掌（按場景施展魔法：孔明燈／桃花瓣雨／雙層大煙花）
  if (isOpenPalm(lm)) {
    holdCounters.open_palm++;
    resetHoldCountersExcept("open_palm");
    updateHoldBars("open_palm", holdCounters.open_palm / 4);
    el.detectedBadge.textContent = `🖐️ 張開手掌 (${Math.min(4, holdCounters.open_palm)}/4)`;
    if (holdCounters.open_palm >= 4) {
      holdCounters.open_palm = 0;
      updateHoldBars("", 0);
      triggerGesture("open_palm");
    }
    return;
  }

  resetHoldCountersExcept("");
  el.detectedBadge.textContent = "偵測到手掌，試試擺手勢～";
}

function predictHandsLoop() {
  if (!state.camActive || !handLandmarker) {
    detectLoopRunning = false;
    return;
  }

  if (el.webcam.readyState >= 2) {
    const now = performance.now();
    if (el.webcam.currentTime !== lastVideoTime) {
      lastVideoTime = el.webcam.currentTime;
      try {
        const result = handLandmarker.detectForVideo(el.webcam, now);
        // 依手部面積由大到小排序，確保永遠優先追蹤鏡頭前最近／最大嗰隻手
        const allHands = [...(result.landmarks || [])].sort(
          (a, b) => getHandArea(b) - getHandArea(a)
        );
        drawHandSkeleton(allHands);
        if (state.phase === "playing" || state.phase === "complete") {
          processHandResults(allHands, now);
        }
      } catch (err) {
        console.warn("手勢辨識暫時失敗：", err);
      }
    }
  }

  requestAnimationFrame(predictHandsLoop);
}

// -------------------- 12. 切換控制按鈕與隱藏鏡頭預覽 --------------------
function setCamPreviewHidden(hidden) {
  state.camPreviewHidden = hidden;
  el.camWidget.hidden = hidden;
  el.showCamBtn.hidden = !hidden;
  el.toggleCamBtn.classList.toggle("active", hidden);
  el.toggleCamBtn.textContent = hidden ? "📷 顯示" : "📷 預覽";
  el.fallbackBar.style.right = hidden ? "196px" : "";
}

function toggleMute() {
  state.muted = !state.muted;
  el.muteBtn.textContent = state.muted ? "🔇 靜音" : "🔊 音效";
  el.muteBtn.classList.toggle("active", state.muted);
  if (state.muted) {
    stopBgm();
    stopSpeech();
  } else if (state.bgmTrack !== "off" && state.phase === "playing") {
    startBgm();
  }
}

function toggleReduceMotion() {
  state.reduceMotion = !state.reduceMotion;
  el.body.classList.toggle("reduce-motion", state.reduceMotion);
  el.motionBtn.textContent = state.reduceMotion ? "🐢 省電" : "✨ 動畫";
  el.motionBtn.classList.toggle("active", state.reduceMotion);
}

// 切換全螢幕投影模式（方便大屏幕舞台使用）
function updateFullscreenBtn() {
  const isFull = Boolean(document.fullscreenElement);
  el.fullscreenBtn.textContent = isFull ? "🗗 退出" : "⛶ 全螢幕";
  el.fullscreenBtn.classList.toggle("active", isFull);
}

function toggleFullscreen() {
  if (!document.fullscreenEnabled) {
    showBanner("此瀏覽器不支援一鍵全螢幕，可按 F11", 2200);
    return;
  }
  if (document.fullscreenElement) {
    document.exitFullscreen().catch(() => {});
  } else {
    document.documentElement.requestFullscreen().catch(() => {
      showBanner("未能進入全螢幕，請再試一次", 2000);
    });
  }
}

document.addEventListener("fullscreenchange", updateFullscreenBtn);

// -------------------- 13. 綁定按鈕與鍵盤事件 --------------------
el.startWithCamBtn.addEventListener("click", () => {
  ensureAudio();
  enableCameraAndStart();
});

el.startNoCamBtn.addEventListener("click", () => {
  ensureAudio();
  activateFallbackMode("");
  enterPlayingMode();
});

el.prevSceneBtn.addEventListener("click", () => {
  ensureAudio();
  applyScene(state.sceneIndex - 1, true);
});
el.nextSceneBtn.addEventListener("click", () => {
  ensureAudio();
  applyScene(state.sceneIndex + 1, true);
});

el.pauseBtn.addEventListener("click", togglePause);
el.resumeBtn.addEventListener("click", togglePause);
el.resetBtn.addEventListener("click", resetGame);
el.pauseResetBtn.addEventListener("click", resetGame);
el.playAgainBtn.addEventListener("click", resetGame);
el.muteBtn.addEventListener("click", toggleMute);
el.voiceBtn.addEventListener("click", toggleVoice);
el.bgmSelect.addEventListener("change", (ev) => {
  ensureAudio();
  setBgmTrack(ev.target.value);
});
el.diffBtns.forEach((btn) => {
  btn.addEventListener("click", () => applyDifficulty(btn.dataset.diff));
});
el.motionBtn.addEventListener("click", toggleReduceMotion);
el.quickPhotoBtn.addEventListener("click", () => {
  ensureAudio();
  openGroupPhotoMoment();
});
el.fullscreenBtn.addEventListener("click", toggleFullscreen);
el.hideCamBtn.addEventListener("click", () => setCamPreviewHidden(true));
el.showCamBtn.addEventListener("click", () => setCamPreviewHidden(false));
el.toggleCamBtn.addEventListener("click", () => setCamPreviewHidden(!state.camPreviewHidden));
el.closeBlessingBtn.addEventListener("click", () => {
  stopSpeech();
  el.blessingCard.hidden = true;
});
el.downloadPhotoBtn.addEventListener("click", downloadClassPhoto);
el.retakePhotoBtn.addEventListener("click", () => {
  ensureAudio();
  startPhotoCountdown();
});
el.closePhotoBtn.addEventListener("click", closeGroupPhotoMoment);
el.endPhotoBtn.addEventListener("click", () => {
  ensureAudio();
  openGroupPhotoMoment();
});

// 左邊 6 張手勢卡片同時支援滑鼠／觸控點擊（後備操作）
el.gestureCards.forEach((card) => {
  card.addEventListener("click", () => {
    ensureAudio();
    const g = card.dataset.gesture;
    triggerGesture(g, g === "swipe" ? { direction: 1 } : {});
  });
});

// 鍵盤後備操作
window.addEventListener("keydown", (ev) => {
  if (ev.repeat) return;
  const key = ev.key.toLowerCase();

  if (key === "escape" && !el.photoOverlay.hidden) {
    closeGroupPhotoMoment();
    return;
  }
  if (key === "r") {
    if (state.phase !== "start") resetGame();
    return;
  }
  if (key === "m") {
    toggleMute();
    return;
  }
  if (key === "b") {
    ensureAudio();
    cycleBgmTrack();
    return;
  }
  if (key === "p") {
    if (state.phase === "playing" || state.phase === "paused") togglePause();
    return;
  }

  if (state.phase !== "playing" && !(state.phase === "complete" && key === "g")) return;

  if (ev.code === "Space") {
    ev.preventDefault();
    ensureAudio();
    triggerGesture("open_palm");
  } else if (key === "f") {
    ensureAudio();
    triggerGesture("fist");
  } else if (ev.key === "ArrowLeft") {
    ev.preventDefault();
    ensureAudio();
    triggerGesture("swipe", { direction: -1 });
  } else if (ev.key === "ArrowRight") {
    ev.preventDefault();
    ensureAudio();
    triggerGesture("swipe", { direction: 1 });
  } else if (key === "e") {
    ensureAudio();
    triggerGesture("peace");
  } else if (key === "t" || key === "w") {
    ensureAudio();
    triggerGesture("thumbs_up");
  } else if (key === "g") {
    ensureAudio();
    triggerGesture("both_open");
  }
});

// 初始化顯示
applyDifficulty("normal");
