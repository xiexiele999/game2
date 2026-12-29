# 微信 / 抖音小游戏双端差异对照表（瑞羊迎福）

> 核对日期：2026-12-28。来源：微信开放文档小游戏专区（developers.weixin.qq.com/minigame/dev）、抖音开放平台小游戏文档（developer.open-douyin.com / partner.open-douyin.com）。平台能力与政策会变动，提审前请按文末官方入口复核。
>
> 本项目的所有平台调用统一收口在 `js/platform/platform.js`，业务模块（`game.js`、`js/game/*.js`、`js/render/*.js`）禁止直接写 `wx.` / `tt.`。

## 1. 工程入口与配置

| 维度 | 微信小游戏 | 抖音小游戏 | 本项目处理 |
| --- | --- | --- | --- |
| 全局对象 | `wx` | `tt` | `platform.js` 启动时自动检测，暴露 `platform.name()` 返回 `wechat` / `douyin` / `unknown` |
| 主入口 | `game.js`（`game.json`、`project.config.json` 为核心配置） | 同左 | 保留 `app.js`/`app.json` 作应用层配置与生命周期分发，由 `game.js` 显式 `require` |
| 竖屏配置 | `game.json`: `"deviceOrientation": "portrait"` | 同左 | 两端一致 |
| 开放数据域配置 | `game.json`: `"openDataContext": "open-data-context"` | 同名字段 | 两端一致，目录内 `index.js` 为独立入口 |
| 分包字段 | `subpackages`（`subPackages` 也支持） | `subPackages`（驼峰） | 本项目无分包；后续分包时注意字段命名 |
| 开发者工具项目配置 | `project.config.json` + `project.private.config.json` | 抖音开发者工具项目配置 | 当前仓库文件面向微信；移植抖音时用抖音工具导入 `game.js` 所在目录 |

## 2. 画布、触摸与音频

| 能力 | 微信 | 抖音 | 本项目适配 |
| --- | --- | --- | --- |
| 上屏画布 | `wx.createCanvas()`，首次调用为上屏 canvas | `tt.createCanvas()`，同左 | `platform.createCanvas()`，按 `getSystemInfoSync().windowWidth/Height` 等比缩放 480×640 设计区 |
| 触摸事件 | `wx.onTouchStart/Move/End/Cancel`，`res.touches` / `changedTouches` 含 `identifier/clientX/clientY` | 同名同结构 | `platform.onTouch*`，主域按 `identifier` 跟踪首个触点，避免多点干扰 |
| 合成音效 | `wx.createWebAudioContext()`（基础库 2.19.0+），支持 `createOscillator/createGain/suspend/resume` | `tt.createWebAudioContext()` / `tt.getAudioContext()`（不同基础库版本支持度不同） | `platform.createAudioContext()` 优先 `createWebAudioContext`，缺失时静默降级；音效全部振荡器合成，零音频文件 |
| 震动 | `wx.vibrateShort({type:'light'})` | `tt.vibrateShort({type:'light'})` | `platform.vibrateLight()`，PC 端或不支持时静默忽略 |

## 3. 生命周期与应用级事件

| 事件 | 微信 | 抖音 | 差异与本项目处理 |
| --- | --- | --- | --- |
| 回前台 / 切后台 | `wx.onShow` / `wx.onHide` | `tt.onShow` / `tt.onHide` | `app.js` 统一分发；`onHide` 停止帧循环 + 关卡进度冻结 + 音频 `suspend`，`onShow` 恢复循环与音频并保留暂停页由玩家点「继续游戏」 |
| 音频中断 | `wx.onAudioInterruptionBegin/End` | 对应系统中断能力支持度不同 | 有则注册，无则降级；中断时同样进入暂停 |
| **广告与生命周期冲突** | 广告一般不触发 `onShow/onHide` | **抖音 iOS 端激励视频播放/关闭会触发 `onShow`/`onHide`，安卓不会** | `main.js` 在 `ads.isShowing()` 为真时忽略后台/前台事件，改由广告 `onPause/onResume` 回调接管，避免误暂停或提前恢复 |
| 错误监听 | `wx.onError`、`wx.onUnhandledRejection` | 同左 | 统一在 `platform.registerAppLifecycle()` 注册 |
| 隐私授权 | `wx.requirePrivacyAuthorize`（隐私协议场景） | `tt.getPrivacyAuthorize` / 平台隐私接口 | `platform.checkPrivacy()` 封装差异，无该能力时直接通过 |
| 版本更新 | `wx.getUpdateManager` | 抖音对应更新能力 | `platform.getUpdateManager()` 提供统一出口，缺失返回 `null` |

## 4. 排行榜与开放数据域

| 维度 | 微信 | 抖音 | 本项目实现 |
| --- | --- | --- | --- |
| 上报分数（主域） | `wx.setUserCloudStorage({KVDataList:[{key,value}]})` | `tt.setUserCloudStorage({KVDataList:[{key,value}]})` | `rank.uploadScore()` 通过 `platform.setUserCloudStorage()` 上报 `key='score'`，`value` 必须是**字符串** |
| 获取好友数据（开放数据域） | `wx.getFriendCloudStorage({keyList:['score']})` → `res.data` | `tt.getCloudStorageByRelation({type:'friend',keyList:['score']})` → `res.data` | `open-data-context/index.js` 自动检测 `wx`/`tt` 分发；两者返回项均为 `{nickname, avatarUrl, openid, KVDataList}` |
| 挑战榜（可选） | 无同名接口 | `type:'group'` + `extra:{sortKey,groupId}` + `tt.setUserGroup`，**key 需后台配置为排行榜标识**，value 需符合 `ttgame.score/update_time` 格式 | 当前仅用好友榜；若要做群挑战榜需按抖音后台规范单独上报 |
| 单向通信 | 主域 `getOpenDataContext().postMessage` → 开放域 `wx.onMessage` | 同左（`tt.getOpenDataContext` / `tt.onMessage`） | `rank.open()` 设置 `sharedCanvas` 宽高并 `postMessage({type:'showRank'})`；开放域清空/绘制用 `hideRank`/`showRank` |
| sharedCanvas 限制 | 宽高只能在主域设置；重设会清空；主域不能 `getContext()`；只能 `drawImage` 到上屏 canvas | 同左，且上屏 canvas 与 sharedCanvas 不能互相作为纹理源 | `rank.drawTo()` 每帧将 sharedCanvas 绘到主屏面板区域；开放域收到消息先同步绘制「加载中」占位，避免黑块 |
| 开放域隔离 | 主域与开放域**不能相互 require**，开放域仅能调用受限 API | 同左 | `open-data-context/index.js` 完全自包含，零 require |
| 托管数据限制 | 每用户 ≤128 个 KV；单项 key+value ≤1KB，key ≤128B | 同左 | 只写 1 个 `score` key，远低于上限 |

## 5. 广告接入

| 维度 | 微信 | 抖音 | 本项目实现 |
| --- | --- | --- | --- |
| 开通前提 | 流量主 + 激励视频广告位（来源：微信广告官方《小游戏流量主开通流程》，ad.weixin.qq.com/docs/237，核对 2026-12-29；以官方最新为准） | 流量主 + 激励视频广告位 | `js/platform/config.js` 中 `rewardUnitId` 留空或格式非 `adunit-` 开头时不创建实例，两个按钮自动降级隐藏；`debugPreview` 默认 `false`，未拿到真实 ID 时需临时开启 `debugPreview: true` 才能在开发版/体验版用本地预览层联调按钮与奖励流程，正式版（`envVersion === 'release'`）自动禁用且零广告接口调用 |
| 激励视频 | `wx.createRewardedVideoAd({adUnitId})` 基础库 2.0.4+，**全局单例**；`onClose(res).isEnded`（2.1.0+）标识完整观看；3.7.7+ 支持 `disableFallbackSharePage` 关闭 1004 兜底分享页（来源：微信开放文档小游戏广告专区，核对 2026-12-29） | `tt.createRewardedVideoAd({adUnitId})` 全局单例，基础库 1.3.0+；首次创建**不自动加载也不抛事件**，必须显式 `load()`；`onClose(res).isEnded` 同义 | `ads.js` 创建后即 `load()`，仅 `isEnded === true`（<2.1.0 时 `res === undefined`）才发奖；`show()` 失败按官方建议 `load()` 后重试 1 次；关闭后刷新填充状态；微信创建时关闭兜底分享页 |
| 场景与合规 | 用户主动触发，奖励内容由流量主自定义；每人每日观看次数由平台侧限制 | 同左 | 仅「看广告复活」「看广告得双倍分数」两个主动点击入口；复活单局 1 次、死亡结算页位于「重新开始」上方，翻倍单局 1 次且用后置灰；**已移除自动插屏**，无强制观看、无诱导文案 |
| 生命周期 | 激励视频原生组件层级最高，切后台由系统暂停，关闭时触发 `onClose` | 抖音 iOS 端播放/关闭会触发 `onShow`/`onHide`，安卓不会 | `ads.onBackground/onForeground` 与 `main.js` 联动：广告播放中切后台维持暂停，切回前台继续等 `onClose` 后恢复音频与帧循环，避免提前恢复 |
| PC 端与无填充 | 部分能力受限；无填充时 `onError` 或 `show()` reject | 抖音 PC **不支持广告接口** | 按钮仅在 `canShowReward()` 为真时出现；无填充、加载失败、PC 端均自动隐藏，不出现空白占位或错误提示 |

## 6. 包体与上传限制（官方核对值，2026-12-28）

| 平台 | 主包 | 整体上限 | 单分包 | 开放数据域 |
| --- | --- | --- | --- | --- |
| 微信小游戏 | ≤ 4MB | 主包 + 所有分包 ≤ 30MB | 普通分包不限；独立分包 ≤ 4MB | 目录不可设为分包 |
| 抖音小游戏 | ≤ 4MB | 未开通虚拟支付 ≤ 20MB；开通后 ≤ 30MB | 未开通虚拟支付 ≤ 20MB；开通后 ≤ 30MB | 开放数据域目录 ≤ 4MB |

本项目 100% 代码内绘制、无任何图片/音频素材，代码包远低于上限。

## 7. 移植到抖音的落地清单

1. 用抖音开发者工具导入 `wechat-game` 目录（入口 `game.js`），`game.json` 的 `deviceOrientation` 与 `openDataContext` 可直接复用。
2. 在抖音开放平台开通「商业化 → 流量主」，创建激励视频广告位，把 `adunit-` 开头的 `adUnitId` 填入 `js/platform/config.js` 的 `rewardUnitId`。
3. 若启用群挑战排行榜，需在后台配置排行榜 key 并改用 `tt.setUserGroup` + `type:'group'` 上报规范格式。
4. 真机验证广告（抖音开发者工具暂不支持调试广告 API）与 iOS 端广告触发 `onShow/onHide` 的防抖逻辑。
5. 主体资质、隐私协议、防沉迷与内容审核按抖音小游戏现行规范办理；个人主体无法开通虚拟支付。

## 8. 官方文档入口

- 微信小游戏开发指南：https://developers.weixin.qq.com/minigame/dev/guide/develop/start.html
- 微信小游戏配置：https://developers.weixin.qq.com/minigame/dev/reference/configuration/app.html
- 微信开放数据域：https://developers.weixin.qq.com/minigame/dev/guide/open-ability/opendata/basic
- 微信激励视频广告：https://developers.weixin.qq.com/minigame/dev/api/ad/wx.createRewardedVideoAd.html
- 微信分包加载：https://developers.weixin.qq.com/minigame/dev/guide/base-ability/subPackage/useSubPackage.html
- 抖音开放数据域：https://developer.open-douyin.com/docs/resource/zh-CN/mini-game/develop/open-capacity/relationship-chain/open-data-base
- 抖音激励视频广告：https://developer.open-douyin.com/docs/resource/zh-CN/mini-game/develop/open-capacity/ads/tt-create-rewarded-video-ad/
- 抖音插屏广告：https://developer.open-douyin.com/m/docs/resource/zh-CN/mini-game/develop/api/javascript-api/ads/tt-create-interstitial-ad
- 抖音代码包/分包：https://developer.open-douyin.com/m/docs/resource/zh-CN/mini-game/develop/guide/basic-function/subpackages/introduction

## 9. 正式发布规范（1.0.0 提审版）

- 游戏名称单一来源为 `app.json` 的 `name`（`app.js` 默认配置同步），游戏内 HUD、开始界面与 `wx.onShareAppMessage` 分享卡片标题均读取该字段，**必须与微信公众平台后台注册名称完全一致**；分享卡片不加副标题。
- `game.json` 为微信小游戏官方配置文件（仅含合法字段）；`app.json` 为项目自定义配置，与 `app.js` 配套使用。
- `project.config.json` 上传设置：`libVersion 3.18.3`（≥3.7.7 以启用 `disableFallbackSharePage`）、`urlCheck: true`、`uploadWithSourceMap: false`，`packOptions.ignore` 排除 `docs` 与 `project.private.config.json`，正式主包约 139.5 KB。
- 上线前须在公众平台完成：微信认证、类目「游戏 → 休闲游戏」、适龄提示、用户隐私保护指引（声明本地存储与好友排行榜）、小游戏备案 / 小程序 ICP 备案；广告位 ID 需在流量主开通后填入 `js/platform/config.js`。
