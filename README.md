# 桌面宠物小猫 v2

精致、通透现代、流畅、可玩性更强的桌面宠物猫(Electron)。

## 升级亮点

- **架构**:`index.html` 635 行单文件 → 拆为 9 个 ES 模块 + 5 个 CSS,职责清晰
- **帧率**:`setInterval(50ms)` 轮询 → `requestAnimationFrame` 主循环 + 鼠标事件驱动,稳定 60 FPS
- **平滑转头**:硬切帧 → 角度 lerp 平滑追赶
- **视觉**:`backdrop-filter` 毛玻璃气泡 + 软阴影 + 呼吸/眨眼/悬停反馈
- **可玩性**:闲置行为(眨眼/打哈欠/伸懒腰/踱步) + 系统联动(早晚问候/用户缺席) + 右键菜单 + 系统托盘 + 设置持久化

## 项目结构

```
desktop_pet_electron/
├── main.js                       # 主进程:窗口/托盘/IPC
├── preload.js                    # contextBridge
├── package.json
├── renderer/
│   ├── index.html
│   ├── styles/{base,pet,bubble,menu,debug}.css
│   └── scripts/
│       ├── main.js               # 入口
│       ├── config.js             # 常量
│       ├── state.js              # 状态机
│       ├── sprite.js             # 精灵
│       ├── animation.js          # RAF + 缓动
│       ├── behavior.js           # 闲置/系统联动
│       ├── interaction.js        # 拖动/单击/双击/右键
│       ├── ipc.js                # Electron 通信
│       └── ui.js                 # 气泡/调试/菜单
└── tests/                        # 单元测试
```

## 使用

```bash
npm install
npm start
```

## 交互

| 操作 | 效果 |
|------|------|
| 鼠标移动 | 小猫平滑转头跟踪 |
| 单击 | 播放互动动作(跳跃/卖萌/漂浮/膨胀 轮播) |
| 双击 | 小猫走到点击位置 |
| 拖动 | 移动小猫 |
| 右键 | 弹出菜单(暂停/隐藏到托盘/退出) |
| D | 切换调试面板 |
| 1–4 | 直接触发对应动作 |
| 方向键 | 测试走路 |

## 闲置行为(无需操作时)

- **眨眼**:每 4–8 秒
- **打哈欠**:每 30–60 秒(播放 puff 动作)
- **伸懒腰**:每 90–180 秒(播放 float 动作)
- **踱步**:每 60–120 秒
- **早晚问候**:启动后 / 整点切换状态时
- **用户缺席反应**:用户无操作 ≥30 秒,猫回头看一下 + 气泡"你在哪?"

## 设置

存储位置:`%APPDATA%/desktop-pet-cat/settings.json`(Windows)
字段:`opacity` / `scale` / `idleFrequency` / `walkSpeed` / `paused`

## 打包

```bash
npm run build:win
# 输出: dist/桌面宠物小猫 1.0.0.exe
```

## 测试

```bash
node --test tests/*.test.js
```

## 设计文档

- 规格:`docs/superpowers/specs/2026-08-02-desktop-pet-v2-design.md`
- 计划:`docs/superpowers/plans/2026-08-02-desktop-pet-v2.md`