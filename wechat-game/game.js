/**
 * game.js — 微信小游戏执行逻辑主入口
 * 加载应用层配置并启动「瑞羊迎福」主控。
 */
require('./app.js');
var main = require('./js/game/main.js');

main.start();
