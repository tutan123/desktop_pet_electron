# desktop_pet_v2 — 设计规格

**日期**:2026-08-02
**状态**:已批准
**目标路径**:`G:\Projects\Agent\Agent Cli\desktop_pet_electron`

## 1. 背景与目标

现有 `desktop_pet_electron` 是一个能跑的桌面宠物猫(基于 Electron),但有以下不足:

- **架构**:`index.html` 单文件 635 行,渲染逻辑全堆在一起,难以维护
- **渲染**:用 `setInterval(50ms)` 轮询鼠标位置,非 60 FPS,转头响应有可见延迟
- **视觉**:气泡朴素、阴影硬、没有悬停反馈、闲置时猫完全静止
- **可玩性**:只有单击 4 个动作 + 双击走路 + 拖动,缺乏闲置行为、系统联动、菜单/托盘
- **设置**:无任何持久化配置

本次升级目标:**精致 · 通透现代 · 流畅 · 可玩性更强**。

## 2. 已收集的需求(用户已确认)

| # | 决策 | 选择 |
|---|------|------|
| 1 | 改造范围 | 重构 + 视觉升级 |
| 2 | 原始素材 | 不可用,仅用现有 webp |
| 3 | 可玩性范围 | 闲置行为 + 系统联动 + 菜单/托盘(无小游戏) |
| 4 | 音效 | 不加 |
| 5 | 视觉风格 | 通透现代(macOS Dynamic Island 调调) |

## 3. 模块拆分

```
desktop_pet_electron/
├── main.js                       # 瘦主进程(原本 68 行 → 目标 ~140 行)
├── preload.js                    # contextBridge,扩展 API
├── renderer/
│   ├── index.html                # 入口 HTML(<script type="module">)
│   ├── styles/
│   │   ├── base.css              # 基础 + 透明背景
│   │   ├── pet.css               # 宠物(阴影/呼吸/缩放/悬停)
│   │   ├── bubble.css            # 气泡毛玻璃
│   │   ├── menu.css              # 右键菜单
│   │   └── debug.css             # 调试面板
│   └── scripts/
│       ├── main.js               # 入口:组装模块,启动 RAF 循环
│       ├── state.js              # 状态机 + 状态切换规则
│       ├── sprite.js             # 精灵图预加载/帧切换
│       ├── animation.js          # RAF 主循环 + 缓动函数
│       ├── behavior.js           # 闲置行为调度 + 系统联动
│       ├── interaction.js        # 拖动/单击/双击/右键
│       ├── ipc.js                # Electron API 封装
│       ├── ui.js                 # 气泡/调试/菜单 DOM 操作
│       └── config.js             # 常量(精灵表、动作表、走路表、角度表)
├── assets/                       # 现有 webp 移入(可选,也可保持原位)
├── package.json                  # 更新(增加 iconfiles)
├── README.md                     # 更新
└── docs/superpowers/
    ├── specs/2026-08-02-desktop-pet-v2-design.md  # 本文件
    └── plans/                                     # 实现计划(下阶段)
```

## 4. 状态机

```
                mousemove / timeout
            ┌─────────────────────────┐
            │                         │
            ▼                         │
        ┌──────┐    单击动作     ┌────┴──┐
        │ LOOK │ ──────────────→ │ ACT  │
        │ 转头 │                 │ 动作 │
        └──┬───┘ ←────────────── └──┬───┘
           │     动画结束           │
   双击走路│                       │
           ▼                       │
        ┌──────┐                   │
        │ WALK │ ──── 到达/拖动 ──→│
        │ 走路 │                   │
        └──┬───┘                   │
           │                       │
           └──── 鼠标闲置 ≥5s ──→ ┌──────┐
                                 │ IDLE │
                                 │ 闲置 │
                                 └──┬───┘
                                    │ 鼠标移动
                                    └────→ LOOK
```

**状态切换规则**:

- `LOOK → ACT`:单击宠物
- `ACT → LOOK`:动作播放完毕(动画完)
- `LOOK → WALK`:双击屏幕
- `WALK → LOOK`:到达目标 / 拖动打断
- `LOOK → IDLE`:无鼠标移动 ≥5s
- `IDLE → LOOK`:任意鼠标移动
- 任意状态 → 拖动中:`LOOK` 暂停,松手后回 `LOOK`

## 5. 关键技术决策

### 5.1 渲染循环

- 全应用统一 `requestAnimationFrame`,在 `animation.js` 中实现
- 主循环每帧:
  1. 计算 `dt`(秒)
  2. 更新状态(转头 lerp、走路位置、闲置计时、动作帧)
  3. 更新精灵图帧
  4. 更新气泡/调试面板

### 5.2 输入响应

- **鼠标位置**:从主进程 `setInterval` 50ms IPC 轮询,改为**事件驱动**
  - 主进程监听 `mousemove`(`screen` 模块或窗口级 `BrowserWindow.webContents.on('mousemove')`)
  - 通过 IPC 推送到渲染端
  - 渲染端仅在收到事件时更新目标角度
- **鼠标点击**:用渲染端 `mousedown` / `mouseup` 处理(已有)

### 5.3 平滑转头

```javascript
// 每帧
const targetAngle = computeAngleFromMouse(...);
let displayAngle = lerp(displayAngle, targetAngle, 0.2);
const frame = getFrameForAngle(displayAngle);
setLookFrame(frame);
```

- 角度 lerp 系数 0.2(可配置)
- 当 `|target - display| < 1°` 时直接 snap,避免无尽收敛

### 5.4 状态切换过渡

- 状态切换时:
  - 透明度 fade(100ms)
  - 或缩放反馈(切换到 ACT 时 scale 1.1 → 1.0)
- 具体缓动函数见 `animation.js`:`easeOutCubic`

### 5.5 闲置行为

闲置计时器:

```javascript
let lastMouseMoveAt = Date.now();
let idleBehaviorIndex = 0;

function tick(dt) {
  const idleSeconds = (Date.now() - lastMouseMoveAt) / 1000;
  if (idleSeconds >= 5 && state === 'LOOK' && !busyAnimating()) {
    scheduleIdleBehavior();
  }
}
```

闲置行为库(均复用现有精灵):

| 行为 | 触发 | 实现 | 持续 |
|------|------|------|------|
| 眨眼 | 每 4–8s 随机 | 垂直缩放 ±0.05,150ms | 150ms |
| 微微转头 | 每 8–15s | 头部角度往两侧偏 5°,缓动 | 1s |
| 打哈欠 | 每 30–60s 随机 | 现有 `puff` 动作 | 2.5s |
| 原地踱步 | 每 60–120s 随机 | 随机方向走两步(5–15 像素) | 2s |
| 伸懒腰 | 每 90–180s 随机 | 现有 `float` 动作 | 2.7s |

### 5.6 系统联动

| 联动 | 检测 | 反馈 |
|------|------|------|
| 时间问候 | 整点 / 启动后第一次进入 LOOK | 气泡"早上好/下午好/晚上好~" |
| 用户闲置 | 无键盘/鼠标 ≥30s | 猫回头看一眼(头部快速左右摆 + 气泡"你在哪?") |
| 长时间不动 | 无键盘/鼠标 ≥5min | 猫眯眼(sprite 缩放 + 色调偏暗) |

时间检测:

```javascript
function getTimeGreeting() {
  const h = new Date().getHours();
  if (h < 6) return '夜深了~';
  if (h < 11) return '早上好~';
  if (h < 14) return '中午好~';
  if (h < 18) return '下午好~';
  return '晚上好~';
}
```

### 5.7 菜单与托盘

**右键菜单**(宠物上右键):
- 暂停 / 恢复
- 隐藏到托盘
- 设置(打开子菜单:透明度 / 缩放 / 闲置频率 / 走路速度)
- 退出

**系统托盘**(Tray + 图标):
- 显示 / 隐藏
- 设置
- 暂停 / 恢复
- 退出

实现位置:主进程 `main.js`(Electron `Menu` + `Tray` API)。

### 5.8 设置持久化

- 存储:`app.getPath('userData')/settings.json`
- 内容:`{ opacity, scale, idleFrequency, walkSpeed, paused }`
- 渲染端通过 IPC `get-settings` / `set-settings` 访问

## 6. 视觉规格

### 6.1 宠物元素

```css
#pet-container {
  filter: drop-shadow(0 8px 16px rgba(0, 0, 0, 0.25));
  transition: transform 150ms ease-out, filter 150ms ease-out;
}

#pet-container:hover {
  transform: scale(1.05);
  filter: drop-shadow(0 12px 24px rgba(0, 0, 0, 0.35));
}

#pet-container.idle-breathing {
  animation: breathing 4s ease-in-out infinite;
}

@keyframes breathing {
  0%, 100% { transform: translateY(0) scale(1); }
  50% { transform: translateY(-2px) scale(1.02); }
}
```

### 6.2 气泡

```css
#bubble {
  background: rgba(255, 255, 255, 0.7);
  backdrop-filter: blur(12px) saturate(180%);
  -webkit-backdrop-filter: blur(12px) saturate(180%);
  border: 1px solid rgba(255, 255, 255, 0.4);
  border-radius: 16px;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.15);
  padding: 10px 14px;
  font-size: 14px;
  color: #333;
  white-space: nowrap;
}
```

### 6.3 眨眼

```css
#pet-container.blinking #pet {
  transform: scaleY(0.05);
  transition: transform 80ms ease-in;
}
```

### 6.4 右键菜单

```css
.context-menu {
  background: rgba(255, 255, 255, 0.85);
  backdrop-filter: blur(20px) saturate(180%);
  border: 1px solid rgba(255, 255, 255, 0.5);
  border-radius: 10px;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.2);
  padding: 6px;
  min-width: 160px;
}

.context-menu-item {
  padding: 6px 12px;
  border-radius: 6px;
  cursor: pointer;
}

.context-menu-item:hover {
  background: rgba(0, 122, 255, 0.15);
}
```

## 7. 主进程 IPC 接口

`main.js` 暴露(经 `preload.js`):

| 通道 | 方向 | 用途 |
|------|------|------|
| `get-mouse-position` | invoke | 备用(调试/降级) |
| `get-window-position` | invoke | 备用 |
| `set-window-position` | invoke | 拖动/走路 |
| `mouse-moved` | push(主→渲) | 鼠标移动事件推送(取代轮询) |
| `get-settings` | invoke | 读设置 |
| `set-settings` | invoke | 写设置 |
| `show-context-menu` | invoke | 弹出原生菜单(可选) |
| `set-paused` | invoke | 暂停/恢复 |
| `quit` | invoke | 退出应用 |

## 8. 验收标准

| # | 标准 | 验证方法 |
|---|------|----------|
| 1 | 渲染稳定 60 FPS | DevTools Performance 录制 |
| 2 | 转头无明显跳变 | 鼠标移动 + 视觉对比 |
| 3 | 闲置 5s 触发闲置行为 | 观察 + 日志 |
| 4 | 用户闲置 30s 系统联动 | 触发"你在哪?"气泡 |
| 5 | 单击/双击/拖动/右键全可用 | 手动 |
| 6 | 气泡毛玻璃可见 | 截图对比 |
| 7 | 呼吸/眨眼可见 | 闲置 10s 后观察 |
| 8 | 右键菜单可暂停/隐藏/退出 | 手动 |
| 9 | 系统托盘可显示/隐藏/退出 | 手动 |
| 10 | 设置持久化(改透明度重启后保留) | 手动 |
| 11 | 现有精灵渲染与原版一致 | 视觉对比 |
| 12 | 走路方向/速度合理 | 手动 |

## 9. 不在本期范围(明确排除)

- 新增动作或新精灵图(无原视频)
- 音效
- 小游戏
- 多只宠物
- 自定义皮肤导入
- 国际化(暂只中文)
- 自动更新

## 10. 风险与对策

| 风险 | 对策 |
|------|------|
| 拆分模块破坏现有精灵/角度表 | 抽离 `config.js`,完全复用现有常量 |
| RAF 在 Electron 后台降频 | 已暂停的不需要 RAF;前台保证 60 |
| backdrop-filter 在某些 Win10 上不生效 | 加 `-webkit-` 前缀 + 备选半透明背景 |
| 托盘图标缺失 | 复用 `icon.ico`,缺失时用占位 |
| 设置文件损坏 | 启动时 try/catch,失败回默认 |