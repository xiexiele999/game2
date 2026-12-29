/**
 * js/core/config.js — 设计常量、关卡数值与色彩 token（单一数据源）
 */
var app = require('../../app.js');
var cfg = app.config;

// 关卡目标分：第 1 关 15 分，此后每关递增 8 分（15 / 23 / 31 / 39 / ...）
var LEVEL_FIRST = 15;
var LEVEL_STEP = 8;
var BOSS_EVERY = 5;
var LEVEL_NAMES = ['初春纳福', '瑞气盈门', '祥云起舞', '金福满堂', '福袋王驾到', '瑞雪呈祥', '万福齐聚'];

function levelStartScore(lv) {
  var n = Math.max(1, lv) - 1;
  return LEVEL_FIRST * n + LEVEL_STEP * n * (n - 1) / 2;
}
function levelNeed(lv) {
  return LEVEL_FIRST + (Math.max(1, lv) - 1) * LEVEL_STEP;
}
function levelGoal(lv) {
  return levelStartScore(lv) + levelNeed(lv);
}
function levelName(lv) {
  return LEVEL_NAMES[(Math.max(1, lv) - 1) % LEVEL_NAMES.length];
}
function speedScale(lv, progress) {
  return Math.min(3.4, 1 + (lv - 1) * 0.14 + progress * 0.32);
}
function spawnEvery(lv, progress) {
  return Math.max(11, Math.round(52 - (lv - 1) * 3.2 - progress * 8));
}

module.exports = {
  W: cfg.designWidth || 480,
  H: cfg.designHeight || 640,

  // 关卡节奏
  LEVEL_FIRST: LEVEL_FIRST,
  LEVEL_STEP: LEVEL_STEP,
  BOSS_EVERY: BOSS_EVERY,
  CLEAR_REST: 80,
  levelStartScore: levelStartScore,
  levelNeed: levelNeed,
  levelGoal: levelGoal,
  levelName: levelName,
  speedScale: speedScale,
  spawnEvery: spawnEvery,

  // 玩家
  SHIP_SPEED: 6.2,
  SHIP_W: 44,
  SHIP_H: 50,
  SHIP_Y_OFFSET: 95,
  SHIP_TOP_MARGIN: 56,
  SHIP_BOTTOM_MARGIN: 12,
  BULLET_SPEED: 11,
  INVINCIBLE_FRAMES: 80,
  POWER_DURATION: 480,
  MAX_SHIELD: 5,

  // 色彩 token（国潮）
  C: {
    bgTop: '#0b0a1f',
    bgMid: '#1c1233',
    bgBottom: '#2b1226',
    red: '#d92b2b',
    deepRed: '#9e1b1b',
    brightRed: '#e03a3a',
    gold: '#f5c542',
    lightGold: '#ffe08a',
    jade: '#2e8b99',
    ink: '#2a1520',
    cream: '#fff8ec',
    muted: '#c8b8a6',
    blush: '#f4a6b8',
    hoof: '#e8d6c0',
    green: '#5cff9b',
    cyan: '#3ce6ff'
  },

  // 字体栈（系统字体，无外部字体文件）
  // 正文用无衬线黑体：笔画均匀、小字号在手机上清晰锐利
  FONT: '"PingFang SC","Hiragino Sans GB","Microsoft YaHei","Heiti SC",sans-serif',
  // 大标题保留楷体国潮韵味（字号 >= 36 且加粗，清晰度不受影响）
  TITLE_FONT: '"KaiTi","STKaiti","Songti SC","PingFang SC",serif',
  NUM_FONT: 'Arial,"Helvetica Neue",sans-serif',

  STORAGE: cfg.storageKeys
};
