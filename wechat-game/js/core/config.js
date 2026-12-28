/**
 * js/core/config.js — 设计常量、数值与色彩 token（单一数据源）
 */
var app = require('../../app.js');
var cfg = app.config;

module.exports = {
  W: cfg.designWidth || 480,
  H: cfg.designHeight || 640,
  LIMIT: cfg.limitSeconds || 30,

  // 福袋速度与生成节奏
  SPEED_STEP: 0.055,
  SPEED_MAX: 2.7,
  SPAWN_BASE: 54,
  SPAWN_STEP: 1.2,
  SPAWN_MIN: 14,

  // 玩家
  SHIP_SPEED: 6.2,
  SHIP_W: 44,
  SHIP_H: 50,
  SHIP_Y_OFFSET: 95,
  BULLET_SPEED: 11,
  INVINCIBLE_FRAMES: 80,
  POWER_DURATION: 480,
  MAX_SHIELD: 3,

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
  FONT: '"KaiTi","STKaiti","Songti SC","Microsoft YaHei",serif',
  NUM_FONT: 'Georgia,"Times New Roman",serif',

  STORAGE: cfg.storageKeys
};
