/**
 * app.js — 应用层对象
 * 微信小游戏运行时以 game.js 为唯一入口，本文件由 game.js 显式 require，
 * 承担全局配置、应用级状态与生命周期事件分发，不依赖 DOM / BOM。
 */
var DEFAULT_CONFIG = {
  name: '瑞羊迎福',
  version: '1.1.0',
  designWidth: 480,
  designHeight: 640,
  storageKeys: {
    best: 'ruiYangYingFuBest',
    legacyBest: 'ruiTuYingFuBest',
    bestLevel: 'ruiYangYingFuBestLevel',
    muted: 'ruiYangYingFuMuted'
  }
};

var config = DEFAULT_CONFIG;
try {
  var fileConfig = require('./app.json');
  if (fileConfig && typeof fileConfig === 'object') {
    var keys = ['name', 'version', 'description', 'designWidth', 'designHeight'];
    for (var i = 0; i < keys.length; i++) {
      if (fileConfig[keys[i]] !== undefined) config[keys[i]] = fileConfig[keys[i]];
    }
    if (fileConfig.storageKeys) {
      config.storageKeys = {
        best: fileConfig.storageKeys.best || DEFAULT_CONFIG.storageKeys.best,
        legacyBest: fileConfig.storageKeys.legacyBest || DEFAULT_CONFIG.storageKeys.legacyBest,
        bestLevel: fileConfig.storageKeys.bestLevel || DEFAULT_CONFIG.storageKeys.bestLevel,
        muted: fileConfig.storageKeys.muted || DEFAULT_CONFIG.storageKeys.muted
      };
    }
  }
} catch (e) {
  // 运行环境不支持 require JSON 时使用内置默认配置
}

var globalData = {
  platform: 'wechat',
  visible: true,
  audioInterrupted: false,
  pausedByHide: false,
  muted: false,
  best: 0,
  launchOptions: null
};

var handlers = {};

function registerLifecycle(registered) {
  handlers = registered || {};
}

function emit(name, arg) {
  var fn = handlers[name];
  if (typeof fn === 'function') {
    try {
      fn(arg);
    } catch (e) {
      console.error('[app] lifecycle ' + name + ' error:', e && e.message ? e.message : e);
    }
  }
}

function onShow(res) {
  globalData.visible = true;
  globalData.launchOptions = res || null;
  emit('onShow', res);
}

function onHide() {
  globalData.visible = false;
  emit('onHide');
}

function onAudioInterruptionBegin() {
  globalData.audioInterrupted = true;
  emit('onAudioInterruptionBegin');
}

function onAudioInterruptionEnd() {
  globalData.audioInterrupted = false;
  emit('onAudioInterruptionEnd');
}

function onError(msg) {
  console.error('[app] onError:', msg);
  emit('onError', msg);
}

function onUnhandledRejection(res) {
  console.error('[app] onUnhandledRejection:', res);
  emit('onUnhandledRejection', res);
}

module.exports = {
  config: config,
  globalData: globalData,
  registerLifecycle: registerLifecycle,
  onShow: onShow,
  onHide: onHide,
  onAudioInterruptionBegin: onAudioInterruptionBegin,
  onAudioInterruptionEnd: onAudioInterruptionEnd,
  onError: onError,
  onUnhandledRejection: onUnhandledRejection
};
