/**
 * js/game/audio.js — 电影级多层合成音效 + 全程动态战斗 BGM（零外部音频文件）
 * 架构：振荡器/噪声层 -> 干湿分路 -> 混响/延迟 -> 动态压缩 -> 输出
 * 音乐总线：music（主界面 / 常规战斗）与 bgm（福袋王专属）交叉淡化，互不串音
 * 所有节点均做能力检测与失败降级；低版本基础库无 WebAudioContext 时静默跳过。
 */
var adapter = require('../platform/platform.js');
var cfg = require('../core/config.js');

var actx = null;
var muted = false;
var suspended = false;
var bus = null;
var musicFrame = 0;   // 常规战斗曲步进计数
var menuStep = 0;     // 主界面氛围步进计数
var musicState = 'off'; // off | menu | play | boss
var prevMusicState = 'play';
var danger = false;
var bossMode = false;
var bossStep = 0;
var bossIntensity = 0;

// 全程音乐统一 D 羽调式（D F G A C），112.5 BPM（8 帧/步，16 步/小节，4 小节一乐句）
// 与福袋王主题同调同速，切换时节奏不断、情绪连贯
var MAIN_BASS = [73.42, 65.41, 58.27, 55.00]; // D2 / C2 / Bb1 / A1
var MAIN_SHIFT = [0, -2, -4, -5];             // 每小节琶音随和声下移半音
var MAIN_CHORDS = [
  [146.83, 220.00, 293.66], // Dm
  [130.81, 196.00, 261.63], // C
  [116.54, 174.61, 233.08], // Bb
  [110.00, 164.81, 220.00]  // Am
];
// 四小节主旋律：A 段蓄势 -> A' 推进 -> B 段副歌上扬 -> B' 半音张力收束
var MAIN_LEAD = [
  [440.00, 0, 523.25, 587.33, 0, 523.25, 440.00, 392.00,
   349.23, 0, 392.00, 440.00, 523.25, 0, 587.33, 0],
  [523.25, 0, 587.33, 659.25, 0, 587.33, 523.25, 440.00,
   392.00, 0, 440.00, 523.25, 587.33, 0, 440.00, 0],
  [587.33, 0, 659.25, 698.46, 587.33, 0, 523.25, 587.33,
   698.46, 0, 880.00, 783.99, 698.46, 659.25, 587.33, 554.37],
  [523.25, 0, 587.33, 698.46, 0, 659.25, 587.33, 523.25,
   440.00, 0, 523.25, 587.33, 659.25, 554.37, 587.33, 0]
];
// 16 分国风五声琶音（紧张推进层）
var MAIN_ARP = [
  293.66, 349.23, 440.00, 587.33, 440.00, 349.23, 293.66, 349.23,
  440.00, 523.25, 587.33, 698.46, 587.33, 523.25, 440.00, 349.23
];
var MENU_NOTES = [293.66, 349.23, 440.00, 392.00, 349.23, 293.66, 261.63, 220.00];

// 福袋王专属战斗 BGM：D 羽调式 16 步主题，半音张力音收束回主音，国潮大片压迫感
var BOSS_LEAD = [
  293.66, 0, 349.23, 392.00, 440.00, 0, 523.25, 440.00,
  392.00, 0, 349.23, 311.13, 293.66, 0, 440.00, 587.33
];
var BOSS_BASS = [73.42, 65.41, 58.27, 55.00]; // D2 / C2 / Bb1 / A1，每 8 步换一次
var BOSS_CHORDS = [
  [146.83, 220.00, 293.66], // Dm
  [130.81, 196.00, 261.63], // C
  [116.54, 174.61, 233.08], // Bb
  [110.00, 164.81, 220.00]  // Am
];

function init() {
  var saved = adapter.getStorage(cfg.STORAGE.muted);
  muted = (saved === true || saved === 'true' || saved === 1);
  actx = adapter.createAudioContext();
  if (actx) setupBus(actx);
  return !!actx;
}

function rampGain(g, target, dur) {
  if (!g || !g.gain) return;
  var t = (actx && actx.currentTime) || 0;
  try {
    if (typeof g.gain.cancelScheduledValues === 'function') g.gain.cancelScheduledValues(t);
    if (typeof g.gain.setValueAtTime === 'function') g.gain.setValueAtTime(Math.max(0.0001, g.gain.value), t);
    if (typeof g.gain.linearRampToValueAtTime === 'function') g.gain.linearRampToValueAtTime(Math.max(0.0001, target), t + dur);
    else g.gain.value = Math.max(0.0001, target);
  } catch (e) { g.gain.value = Math.max(0.0001, target); }
}

function syncChannels(dur) {
  var b = bus;
  if (!b) return;
  var d = dur === undefined ? 0.35 : dur;
  var m = musicState === 'menu' ? 0.55 : (musicState === 'play' ? 0.92 : 0.0001);
  var g = musicState === 'boss' ? 0.95 : 0.0001;
  rampGain(b.music, m, d);
  rampGain(b.bgm, g, d);
}

function setupBus(a) {
  if (bus) return bus;
  bus = { master: null, dry: null, wet: null, music: null, bgm: null };
  try {
    var master = a.createGain();
    master.gain.value = 0.82;
    var comp = null;
    if (typeof a.createDynamicsCompressor === 'function') {
      comp = a.createDynamicsCompressor();
      comp.threshold.value = -16;
      comp.knee.value = 12;
      comp.ratio.value = 6;
      comp.attack.value = 0.003;
      comp.release.value = 0.2;
      master.connect(comp);
      comp.connect(a.destination);
    } else {
      master.connect(a.destination);
    }
    var dry = a.createGain();
    dry.gain.value = 1;
    dry.connect(master);
    var wet = a.createGain();
    wet.gain.value = 0.32;
    wet.connect(master);

    // 空间尾音：优先卷积混响（自生成脉冲响应），不支持则降级为低通延迟反馈
    var tailReady = false;
    try {
      if (typeof a.createConvolver === 'function' && typeof a.createBuffer === 'function') {
        var sr = a.sampleRate || 44100;
        var len = Math.floor(sr * 1.15);
        var ir = a.createBuffer(2, len, sr);
        for (var ch = 0; ch < 2; ch++) {
          var data = ir.getChannelData(ch);
          for (var i = 0; i < len; i++) {
            var decay = Math.pow(1 - i / len, 2.8);
            data[i] = (Math.random() * 2 - 1) * decay * 0.55;
          }
        }
        var conv = a.createConvolver();
        conv.buffer = ir;
        wet.connect(conv);
        conv.connect(master);
        tailReady = true;
      }
    } catch (e) { tailReady = false; }
    if (!tailReady) {
      try {
        if (typeof a.createDelay === 'function') {
          var dly = a.createDelay(0.5);
          dly.delayTime.value = 0.17;
          var fb = a.createGain();
          fb.gain.value = 0.28;
          var lp = typeof a.createBiquadFilter === 'function' ? a.createBiquadFilter() : null;
          wet.connect(dly);
          if (lp) {
            lp.type = 'lowpass';
            lp.frequency.value = 1900;
            dly.connect(lp);
            lp.connect(fb);
            lp.connect(master);
          } else {
            dly.connect(fb);
            dly.connect(master);
          }
          fb.connect(dly);
        }
      } catch (e2) {}
    }
    // 常规 BGM 通道与主界面氛围共用；Boss 通道独立，实现交叉淡化
    var music = a.createGain();
    music.gain.value = 0.0001;
    music.connect(dry);
    var musicSend = a.createGain();
    musicSend.gain.value = 0.32;
    music.connect(musicSend);
    musicSend.connect(wet);

    var bgm = a.createGain();
    bgm.gain.value = 0.0001;
    bgm.connect(dry);
    var bgmSend = a.createGain();
    bgmSend.gain.value = 0.42;
    bgm.connect(bgmSend);
    bgmSend.connect(wet);

    bus.master = master;
    bus.dry = dry;
    bus.wet = wet;
    bus.music = music;
    bus.bgm = bgm;
    syncChannels(0.02);
  } catch (e) {
    bus = null;
  }
  return bus;
}

function context() {
  if (!actx) actx = adapter.createAudioContext();
  if (actx && !bus) setupBus(actx);
  return actx;
}

function ready() {
  if (muted || suspended) return null;
  var a = context();
  if (!a || typeof a.createOscillator !== 'function' || typeof a.createGain !== 'function') return null;
  return a;
}

/** 首次用户触摸后激活音频上下文 */
function unlock() {
  var a = context();
  if (a && typeof a.resume === 'function' && !suspended) {
    try {
      var r = a.resume();
      if (r && typeof r.catch === 'function') r.catch(function () {});
    } catch (e) {
      // 部分机型未激活时 resume 抛错，忽略
    }
  }
}

function connectOut(a, node, wetAmount, channel) {
  var b = bus || setupBus(a);
  if (channel === 'bgm' && b && b.bgm) {
    try { node.connect(b.bgm); } catch (e) {}
    return;
  }
  if (channel === 'music' && b && b.music) {
    try { node.connect(b.music); } catch (e) {}
    return;
  }
  if (!b || !b.dry) {
    try { node.connect(a.destination); } catch (e) {}
    return;
  }
  try { node.connect(b.dry); } catch (e) {}
  if (wetAmount > 0 && b.wet) {
    try {
      if (wetAmount >= 1) node.connect(b.wet);
      else {
        var send = a.createGain();
        send.gain.value = wetAmount;
        node.connect(send);
        send.connect(b.wet);
      }
    } catch (e2) {}
  }
}

/** 单层包络振荡器：支持滑频、滤波扫频、起音与尾音湿声 */
function tone(a, o) {
  var at = o.at || (a.currentTime || 0);
  var dur = o.dur || 0.15;
  var vol = o.vol || 0.06;
  var atk = o.attack !== undefined ? o.attack : 0.004;
  try {
    var osc = a.createOscillator();
    var g = a.createGain();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(o.f0, at);
    if (o.f1 && o.f1 !== o.f0) osc.frequency.exponentialRampToValueAtTime(Math.max(1, o.f1), at + dur);
    if (o.detune && osc.detune) osc.detune.value = o.detune;
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(vol, at + Math.min(atk, dur * 0.6));
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    var out = g;
    if (o.filter && typeof a.createBiquadFilter === 'function') {
      var flt = a.createBiquadFilter();
      flt.type = o.filter;
      flt.frequency.setValueAtTime(o.ff0 || 2400, at);
      if (o.ff1) flt.frequency.exponentialRampToValueAtTime(Math.max(40, o.ff1), at + dur);
      if (o.q) flt.Q.value = o.q;
      osc.connect(flt);
      flt.connect(g);
    } else {
      osc.connect(g);
    }
    connectOut(a, out, o.wet || 0, o.channel);
    osc.start(at);
    osc.stop(at + dur + 0.02);
  } catch (e) {}
}

/** 噪声层：预生成 2 秒混合噪声缓冲，按滤波包络塑形 */
var noiseBuf = null;
function getNoise(a) {
  if (noiseBuf) return noiseBuf;
  if (typeof a.createBuffer !== 'function' || typeof a.createBufferSource !== 'function') return null;
  try {
    var sr = a.sampleRate || 44100;
    var len = Math.floor(sr * 2);
    var buf = a.createBuffer(1, len, sr);
    var data = buf.getChannelData(0);
    var brown = 0;
    for (var i = 0; i < len; i++) {
      var white = Math.random() * 2 - 1;
      brown = (brown + 0.02 * white) / 1.02;
      data[i] = white * 0.65 + brown * 2.4;
    }
    noiseBuf = buf;
  } catch (e) { return null; }
  return noiseBuf;
}

function noise(a, o) {
  var buf = getNoise(a);
  if (!buf) return;
  var at = o.at || (a.currentTime || 0);
  var dur = o.dur || 0.2;
  var vol = o.vol || 0.1;
  try {
    var src = a.createBufferSource();
    src.buffer = buf;
    var g = a.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(vol, at + (o.attack || 0.004));
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    var node = src;
    if (typeof a.createBiquadFilter === 'function') {
      var flt = a.createBiquadFilter();
      flt.type = o.filter || 'lowpass';
      flt.frequency.setValueAtTime(o.ff0 || 1800, at);
      if (o.ff1) flt.frequency.exponentialRampToValueAtTime(Math.max(40, o.ff1), at + dur);
      if (o.q) flt.Q.value = o.q;
      src.connect(flt);
      flt.connect(g);
    } else {
      src.connect(g);
    }
    connectOut(a, g, o.wet || 0, o.channel);
    src.start(at, Math.random() * 1.2, dur + 0.02);
  } catch (e) {}
}

/** 定音鼓 / 低频冲击：sub-bass + 瞬态噪点 */
function impact(a, at, f0, f1, dur, vol, channel) {
  tone(a, { at: at, f0: f0, f1: f1, dur: dur, vol: vol, type: 'sine', attack: 0.003, wet: 0.28, channel: channel });
  tone(a, { at: at, f0: f0 * 1.5, f1: f1 * 1.2, dur: dur * 0.55, vol: vol * 0.35, type: 'triangle', attack: 0.002, channel: channel });
  noise(a, { at: at, dur: 0.09, vol: vol * 0.38, filter: 'lowpass', ff0: 900, ff1: 140, wet: 0.2, channel: channel });
}

/** 和弦墙：锯齿叠加低通包络，模拟铜管齐奏 */
function brass(a, at, freqs, dur, vol, wet, channel) {
  for (var i = 0; i < freqs.length; i++) {
    tone(a, {
      at: at, f0: freqs[i], dur: dur, vol: vol, type: 'sawtooth',
      attack: 0.055, filter: 'lowpass', ff0: 3400, ff1: 1050, q: 0.7, wet: wet, channel: channel
    });
    tone(a, {
      at: at, f0: freqs[i] * 0.5, dur: dur, vol: vol * 0.45, type: 'triangle',
      attack: 0.06, wet: wet * 0.6, channel: channel
    });
  }
}

var sfx = {
  // 开局冲刺：定音鼓 + 上行噪声 riser + 铜管点亮
  start: function () {
    var a = ready(); if (!a) return;
    var t = a.currentTime || 0;
    impact(a, t, 130, 36, 0.48, 0.18);
    noise(a, { at: t, dur: 0.42, vol: 0.07, filter: 'bandpass', ff0: 420, ff1: 4200, q: 0.7, attack: 0.24, wet: 0.4 });
    brass(a, t + 0.12, [146.83, 220.00, 293.66], 0.62, 0.022, 0.5);
  },

  // 金针发射：金属锐响 + 空气撕裂 + 低频托底
  shoot: function () {
    var a = ready(); if (!a) return;
    var t = a.currentTime || 0;
    tone(a, { at: t, f0: 1680, f1: 420, dur: 0.11, vol: 0.07, type: 'sine', attack: 0.002 });
    tone(a, { at: t, f0: 2400, f1: 880, dur: 0.07, vol: 0.028, type: 'triangle', attack: 0.002 });
    tone(a, { at: t, f0: 220, f1: 95, dur: 0.08, vol: 0.025, type: 'sine', attack: 0.002 });
    noise(a, { at: t, dur: 0.07, vol: 0.03, filter: 'highpass', ff0: 2600, ff1: 900 });
  },

  // 命中福袋：清脆金属铿响
  hit: function () {
    var a = ready(); if (!a) return;
    var t = a.currentTime || 0;
    tone(a, { at: t, f0: 440, f1: 160, dur: 0.10, vol: 0.075, type: 'triangle', attack: 0.002 });
    tone(a, { at: t, f0: 920, f1: 320, dur: 0.05, vol: 0.028, type: 'square', attack: 0.002 });
    tone(a, { at: t, f0: 115, f1: 45, dur: 0.15, vol: 0.065, type: 'sine', attack: 0.002 });
    noise(a, { at: t, dur: 0.06, vol: 0.05, filter: 'bandpass', ff0: 1900, q: 1.4, wet: 0.18 });
  },

  // 福袋炸裂：大片级低频轰鸣 + 双段爆裂 + 金属碎片尾音
  boom: function () {
    var a = ready(); if (!a) return;
    var t = a.currentTime || 0;
    impact(a, t, 135, 28, 0.72, 0.27);
    tone(a, { at: t, f0: 82, f1: 24, dur: 0.95, vol: 0.16, type: 'sine', attack: 0.006, wet: 0.35 });
    noise(a, { at: t, dur: 0.65, vol: 0.22, filter: 'lowpass', ff0: 2400, ff1: 120, wet: 0.55 });
    noise(a, { at: t, dur: 0.16, vol: 0.09, filter: 'bandpass', ff0: 950, ff1: 260, q: 0.8 });
    tone(a, { at: t, f0: 520, f1: 90, dur: 0.28, vol: 0.045, type: 'sawtooth', attack: 0.002, wet: 0.25 });
    noise(a, { at: t + 0.09, dur: 0.34, vol: 0.09, filter: 'lowpass', ff0: 900, ff1: 90, wet: 0.4 });
  },

  // 金符拾取：五声上行琶音 + 能量充能
  power: function () {
    var a = ready(); if (!a) return;
    var t = a.currentTime || 0;
    var notes = [523.25, 587.33, 659.25, 783.99, 1046.5];
    for (var i = 0; i < notes.length; i++) {
      var at = t + i * 0.055;
      tone(a, { at: at, f0: notes[i], dur: 0.24, vol: 0.075, type: 'triangle', attack: 0.004, wet: 0.4 });
      tone(a, { at: at, f0: notes[i] * 2, dur: 0.14, vol: 0.022, type: 'sine', attack: 0.003, wet: 0.5 });
    }
    tone(a, { at: t, f0: 130.81, f1: 261.63, dur: 0.38, vol: 0.09, type: 'sine', attack: 0.01, wet: 0.2 });
  },

  // 受伤：重击 + 失真下坠
  hurt: function () {
    var a = ready(); if (!a) return;
    var t = a.currentTime || 0;
    impact(a, t, 145, 36, 0.48, 0.22);
    tone(a, { at: t, f0: 250, f1: 55, dur: 0.42, vol: 0.085, type: 'sawtooth',
      attack: 0.003, filter: 'lowpass', ff0: 1100, ff1: 180, wet: 0.3 });
    noise(a, { at: t, dur: 0.34, vol: 0.15, filter: 'lowpass', ff0: 1600, ff1: 200, wet: 0.35 });
  },

  // 过关：定音鼓三连击 + 铜管大三和弦 + 高频星光 + 长混响
  level: function () {
    var a = ready(); if (!a) return;
    var t = a.currentTime || 0;
    impact(a, t, 150, 45, 0.34, 0.2);
    impact(a, t + 0.14, 150, 45, 0.34, 0.17);
    impact(a, t + 0.28, 160, 48, 0.45, 0.23);
    brass(a, t + 0.30, [261.63, 329.63, 392.00, 523.25], 1.05, 0.052, 0.6);
    tone(a, { at: t + 0.52, f0: 783.99, dur: 0.62, vol: 0.055, type: 'sine', attack: 0.008, wet: 0.65 });
    tone(a, { at: t + 0.62, f0: 1046.5, dur: 0.72, vol: 0.05, type: 'sine', attack: 0.008, wet: 0.7 });
    tone(a, { at: t + 0.30, f0: 65.41, dur: 1.25, vol: 0.11, type: 'sine', attack: 0.02, wet: 0.25 });
  },

  // 福袋王登场：双定音鼓 + 张力不协和铜管 + 低频轰鸣
  boss: function () {
    var a = ready(); if (!a) return;
    var t = a.currentTime || 0;
    impact(a, t, 125, 34, 0.55, 0.26);
    impact(a, t + 0.28, 130, 32, 0.65, 0.26);
    brass(a, t + 0.05, [196.00, 207.65, 277.18], 1.35, 0.044, 0.55);
    noise(a, { at: t, dur: 1.45, vol: 0.13, filter: 'lowpass', ff0: 700, ff1: 90, attack: 0.06, wet: 0.55 });
  },

  // 结算：庄重下行和弦 + 低音余韵
  end: function () {
    var a = ready(); if (!a) return;
    var t = a.currentTime || 0;
    var notes = [392.00, 329.63, 261.63, 196.00];
    for (var i = 0; i < notes.length; i++) {
      var at = t + i * 0.16;
      tone(a, { at: at, f0: notes[i], dur: 0.85, vol: 0.062, type: 'triangle', attack: 0.02, wet: 0.65 });
      tone(a, { at: at, f0: notes[i] * 0.5, dur: 0.95, vol: 0.035, type: 'sine', attack: 0.03, wet: 0.4 });
    }
    tone(a, { at: t, f0: 98.00, f1: 65.41, dur: 1.5, vol: 0.11, type: 'sine', attack: 0.04, wet: 0.4 });
  }
};

/** 关卡强度分层：1 关建立律动，2 关加旋律，3~4 关全配器，6 关起满编 */
function musicTier(level) {
  var lv = Math.max(1, level || 1);
  if (lv <= 1) return 0;
  if (lv === 2) return 1;
  if (lv <= 4) return 2;
  return 3;
}

/** 常规战斗 BGM：4 小节乐句，鼓组 + 脉冲贝斯 + 国风琶音 + 双振荡器主旋律 + 切分和弦 + riser */
function updateMainMusic(a, level) {
  var tier = musicTier(level);
  var ch = 'music';
  var t = a.currentTime || 0;
  var s = musicFrame % 16;
  var bar = Math.floor(musicFrame / 16) % MAIN_LEAD.length;
  var root = MAIN_BASS[bar];
  var shift = Math.pow(2, MAIN_SHIFT[bar] / 12);
  var phraseStart = (musicFrame % 64 === 0);

  // 底鼓：四拍落地，高阶补双踩与切分，营造冲刺感
  if (s % 4 === 0) {
    impact(a, t, 142, 34, 0.28, (s === 0 ? 0.16 : 0.13), ch);
  } else if ((tier >= 2 && s === 14) || (danger && s === 7)) {
    impact(a, t, 128, 36, 0.20, 0.085, ch);
  }
  // 乐句头 Crash：每 4 小节一次重音推进
  if (phraseStart && tier >= 1) {
    noise(a, { at: t, dur: 0.55, vol: 0.055, filter: 'highpass', ff0: 4800, ff1: 2200, wet: 0.5, channel: ch });
    impact(a, t, 155, 38, 0.44, 0.19, ch);
  }
  // 军鼓 / 拍手：2、4 拍
  if (tier >= 1 && (s === 4 || s === 12)) {
    noise(a, { at: t, dur: 0.13, vol: 0.058, filter: 'bandpass', ff0: 2200, ff1: 650, q: 0.9, channel: ch });
    tone(a, { at: t, f0: 190, f1: 110, dur: 0.09, vol: 0.04, type: 'triangle', channel: ch });
  }
  // 踩镲：低阶 8 分，高阶 16 分，残血加密重音
  if (tier >= 2 || danger || s % 2 === 0) {
    var hatVol = s % 4 === 0 ? 0.018 : (s % 2 === 0 ? 0.013 : 0.008);
    noise(a, { at: t, dur: (s === 6 || s === 14) ? 0.09 : 0.032,
      vol: hatVol, filter: 'highpass', ff0: 6200, channel: ch });
  }
  // 脉冲贝斯：根音下潜 + 锯齿滤波，高阶每步八度弹跳
  if (s % 4 === 0) {
    tone(a, { at: t, f0: root, dur: 0.42, vol: 0.075, type: 'sine', attack: 0.004, channel: ch });
    tone(a, { at: t, f0: root * 2, dur: 0.30, vol: 0.028, type: 'sawtooth',
      attack: 0.004, filter: 'lowpass', ff0: 1450, ff1: 380, q: 1.1, channel: ch });
  } else if (tier >= 1 && (s % 2 === 0 || danger)) {
    var bf = (s % 4 === 3) ? root * 3 : root * 2;
    tone(a, { at: t, f0: bf, dur: 0.13, vol: 0.026, type: 'sawtooth',
      attack: 0.003, filter: 'lowpass', ff0: 1700, ff1: 420, q: 1.0, channel: ch });
  }
  // 切分和弦刺：短促铜管，推动情绪
  if (tier >= 2 && (s === 0 || s === 6 || s === 10)) {
    var chFreqs = MAIN_CHORDS[bar];
    for (var ci = 0; ci < chFreqs.length; ci++) {
      tone(a, { at: t, f0: chFreqs[ci], dur: 0.20, vol: 0.014, type: 'sawtooth',
        attack: 0.006, filter: 'lowpass', ff0: 2800, ff1: 900, q: 0.8, channel: ch });
    }
  }
  // 国风五声琶音：快速 16 分推进，高阶双八度点缀
  if (tier >= 1 && (tier >= 2 || s % 2 === 0)) {
    var af = MAIN_ARP[s] * shift;
    tone(a, { at: t, f0: af, dur: 0.12, vol: 0.019, type: 'triangle', attack: 0.003, wet: 0.28, channel: ch });
    if (tier >= 3 && s % 4 === 2) {
      tone(a, { at: t, f0: af * 2, dur: 0.09, vol: 0.011, type: 'square', attack: 0.002, wet: 0.35, channel: ch });
    }
  }
  // 主旋律：双振荡器微失谐 + 滤波扫频，国潮史诗感
  var lf = MAIN_LEAD[bar][s];
  if (tier >= 1 && lf) {
    tone(a, { at: t, f0: lf, dur: 0.28, vol: 0.038, type: 'sawtooth', attack: 0.008,
      filter: 'lowpass', ff0: 3400, ff1: 1150, q: 0.8, wet: 0.28, channel: ch });
    tone(a, { at: t, f0: lf, detune: 9, dur: 0.28, vol: 0.020, type: 'sawtooth',
      attack: 0.010, filter: 'lowpass', ff0: 3000, ff1: 1000, q: 0.6, channel: ch });
    tone(a, { at: t, f0: lf * 0.5, dur: 0.32, vol: 0.018, type: 'triangle', attack: 0.010, channel: ch });
    if (danger && (s === 7 || s === 15)) {
      tone(a, { at: t, f0: lf * 2, dur: 0.16, vol: 0.014, type: 'square', attack: 0.003, wet: 0.4, channel: ch });
    }
  }
  // 乐句末尾 riser：每 4 小节最后 4 步噪声上行，为下一乐句蓄力
  if (bar === MAIN_LEAD.length - 1 && s >= 12) {
    noise(a, { at: t, dur: 0.30, vol: 0.022 + (s - 12) * 0.006, filter: 'bandpass',
      ff0: 700 + (s - 12) * 600, ff1: 5200, q: 0.9, attack: 0.12, wet: 0.35, channel: ch });
  }
}

/** 主界面待机氛围：低频心跳 + 稀疏五声点音，点击开始时瞬间拉满为战斗曲 */
function updateMenuMusic() {
  var a = ready();
  if (!a) return;
  menuStep++;
  if (menuStep % 12 !== 0) return;
  var idx = Math.floor(menuStep / 12) % MENU_NOTES.length;
  var t = a.currentTime || 0;
  tone(a, { at: t, f0: 74, f1: 38, dur: 0.30, vol: 0.055, type: 'sine', attack: 0.004, channel: 'music' });
  tone(a, { at: t, f0: MENU_NOTES[idx], dur: 0.45, vol: 0.022, type: 'triangle',
    attack: 0.010, wet: 0.55, channel: 'music' });
  if (idx % 2 === 1) {
    noise(a, { at: t, dur: 0.05, vol: 0.010, filter: 'highpass', ff0: 5200, channel: 'music' });
  }
}

/** 福袋王专属战斗 BGM：16 步战鼓 + 铜管齐奏 + D 羽国风主题，血量过半后升级配器 */
function updateBossMusic(a) {
  bossStep++;
  var s = bossStep % 16;
  var bar = Math.floor((bossStep - 1) / 16) % BOSS_BASS.length;
  var t = a.currentTime || 0;
  var hot = bossIntensity >= 0.5;
  var ch = 'bgm';

  // 战鼓重拍：每 4 步一击，乐句头更重
  if (s % 4 === 0) impact(a, t, 145, 34, 0.34, s === 0 ? 0.23 : 0.18, ch);
  // 军鼓反拍
  if (s === 4 || s === 12) {
    noise(a, { at: t, dur: 0.14, vol: 0.075, filter: 'bandpass', ff0: 2100, ff1: 620, q: 0.9, channel: ch });
    tone(a, { at: t, f0: 185, f1: 110, dur: 0.10, vol: 0.05, type: 'triangle', channel: ch });
  }
  // 金属镲片：常规偶数步；血量过半后步步加密
  if (hot || s % 2 === 0) {
    noise(a, { at: t, dur: 0.035, vol: s % 4 === 0 ? 0.02 : 0.012, filter: 'highpass', ff0: 5600, channel: ch });
  }
  // 乐句头：铜管和弦墙 + 长低音铺底，第 8 步补中音推进
  if (s === 0) {
    brass(a, t, BOSS_CHORDS[bar], 0.72, 0.03, 0.45, ch);
    tone(a, { at: t, f0: BOSS_BASS[bar], dur: 1.45, vol: 0.085, type: 'sine', attack: 0.02, channel: ch });
  } else if (s === 8) {
    tone(a, { at: t, f0: BOSS_BASS[bar] * 1.5, dur: 0.65, vol: 0.05, type: 'triangle', attack: 0.015, channel: ch });
  }
  // 主旋律：滤波锯齿铜管/唢呐质感 + 低八度托底
  var f = BOSS_LEAD[s];
  if (f) {
    tone(a, {
      at: t, f0: f, dur: 0.30, vol: 0.052, type: 'sawtooth', attack: 0.008,
      filter: 'lowpass', ff0: 3200, ff1: 1100, q: 0.8, wet: 0.3, channel: ch
    });
    tone(a, { at: t, f0: f * 0.5, dur: 0.34, vol: 0.026, type: 'triangle', attack: 0.01, channel: ch });
    if (hot && (s === 7 || s === 15)) {
      tone(a, { at: t, f0: f * 2, dur: 0.22, vol: 0.022, type: 'square', attack: 0.005, wet: 0.5, channel: ch });
    }
  }
}

/** 由主循环按帧驱动，暂停/切后台自动静默，不额外开定时器 */
function updateMusic(level, lives) {
  var a = ready();
  if (!a) return;
  if (bossMode) { updateBossMusic(a); return; }
  danger = lives === 1;
  musicFrame++;
  updateMainMusic(a, level || 1);
}

/** 切换音乐场景：off / menu（待机氛围）/ play（常规战斗曲）/ boss（福袋王主题） */
function setMusicState(s) {
  var next = (s === 'menu' || s === 'play' || s === 'boss') ? s : 'off';
  if (next === musicState && bus) return;
  musicState = next;
  syncChannels(next === 'off' ? 0.12 : 0.35);
}

function pauseMusic() {
  if (musicState !== 'off') prevMusicState = musicState;
  setMusicState('off');
}

function resumeMusic() {
  setMusicState(prevMusicState === 'off' ? 'play' : prevMusicState);
}

/** 切入 / 退出福袋王 BGM，与常规战斗曲交叉淡化 */
function setBossMode(on) {
  var next = !!on;
  if (next === bossMode) return;
  bossMode = next;
  bossStep = 0;
  if (!next) bossIntensity = 0;
  if (next) setMusicState('boss');
  else if (musicState === 'boss') setMusicState('play');
}

/** Boss 剩余血量驱动配器强度：0~1，过半后加密镲片与高音点缀 */
function setBossIntensity(ratio) {
  var n = +(ratio || 0);
  if (isNaN(n)) n = 0;
  bossIntensity = Math.max(0, Math.min(1, n));
}

function resetMusic() {
  musicFrame = 0;
  menuStep = 0;
  bossStep = 0;
  bossIntensity = 0;
  danger = false;
  setMusicState('off');
}

function suspend() {
  suspended = true;
  if (actx && typeof actx.suspend === 'function') {
    try {
      var r = actx.suspend();
      if (r && typeof r.catch === 'function') r.catch(function () {});
    } catch (e) {}
  }
}

function resume() {
  suspended = false;
  unlock();
}

function setMuted(value) {
  muted = !!value;
  adapter.setStorage(cfg.STORAGE.muted, muted);
  return muted;
}

function toggleMute() {
  return setMuted(!muted);
}

function isMuted() { return muted; }

module.exports = {
  init: init,
  unlock: unlock,
  sfx: sfx,
  updateMusic: updateMusic,
  updateMenuMusic: updateMenuMusic,
  musicTier: musicTier,
  setMusicState: setMusicState,
  pauseMusic: pauseMusic,
  resumeMusic: resumeMusic,
  getMusicState: function () { return musicState; },
  resetMusic: resetMusic,
  setBossMode: setBossMode,
  setBossIntensity: setBossIntensity,
  isBossMode: function () { return bossMode; },
  suspend: suspend,
  resume: resume,
  setMuted: setMuted,
  toggleMute: toggleMute,
  isMuted: isMuted
};
