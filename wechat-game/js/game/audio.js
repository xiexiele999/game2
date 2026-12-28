/**
 * js/game/audio.js — 基于 wx.createWebAudioContext 的代码合成音效
 * 不加载任何音频文件；低版本基础库无 WebAudioContext 时静默降级。
 */
var adapter = require('../platform/wx-adapter.js');
var cfg = require('../core/config.js');

var actx = null;
var muted = false;
var suspended = false;

function init() {
  var saved = adapter.getStorage(cfg.STORAGE.muted);
  muted = (saved === true || saved === 'true' || saved === 1);
  actx = adapter.createAudioContext();
  return !!actx;
}

function context() {
  if (!actx) actx = adapter.createAudioContext();
  return actx;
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

function beep(freq, dur, type, vol, slideTo) {
  if (muted || suspended) return;
  var a = context();
  if (!a || typeof a.createOscillator !== 'function' || typeof a.createGain !== 'function') return;
  try {
    var o = a.createOscillator();
    var g = a.createGain();
    var now = a.currentTime || 0;
    o.type = type || 'triangle';
    o.frequency.value = freq;
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, now + dur);
    g.gain.setValueAtTime(vol || 0.05, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    o.connect(g);
    g.connect(a.destination);
    o.start(now);
    o.stop(now + dur);
  } catch (e) {
    // 音频节点创建失败时静默降级，不影响玩法
  }
}

var sfx = {
  shoot: function () { beep(880, 0.07, 'triangle', 0.03, 520); },
  hit: function () { beep(260, 0.06, 'square', 0.03, 120); },
  boom: function () { beep(130, 0.3, 'sawtooth', 0.05, 45); },
  power: function () {
    beep(520, 0.1, 'triangle', 0.05, 880);
    setTimeout(function () { beep(880, 0.12, 'triangle', 0.05, 1180); }, 90);
  },
  hurt: function () { beep(100, 0.4, 'sawtooth', 0.06, 40); },
  level: function () {
    var notes = [440, 660, 880];
    for (var i = 0; i < notes.length; i++) {
      (function (f, idx) {
        setTimeout(function () { beep(f, 0.12, 'triangle', 0.05); }, idx * 90);
      })(notes[i], i);
    }
  },
  end: function () {
    var notes = [660, 520, 392];
    for (var i = 0; i < notes.length; i++) {
      (function (f, idx) {
        setTimeout(function () { beep(f, 0.18, 'triangle', 0.05); }, idx * 140);
      })(notes[i], i);
    }
  }
};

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
  suspend: suspend,
  resume: resume,
  setMuted: setMuted,
  toggleMute: toggleMute,
  isMuted: isMuted
};
