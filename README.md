# 铺路守城（Path Defender） `v1.0.0`

> **一句话卖点**：亲手铺砖把敌人绕进九曲回廊，再用炮塔沿途交叉拦截——零下载、手机横竖屏即开即玩的迷宫式策略塔防。

- **在线试玩**：https://3shisan3.github.io/path-defender/
- **当前版本**：`v1.0.0`（与页面 HUD / 开始界面及 [status.json](./status.json) 保持一致）
- **技术栈**：原生 ES Modules + Canvas 2D + Web Audio API 合成音效（零 npm 依赖、零外部 CDN、静态直出 GitHub Pages）
- **开源许可**：[MIT License](./LICENSE)（详细素材与依赖审计见 [LICENSES.md](./LICENSES.md)）

---

## 宣传素材与实机截图

所有宣传截图均为实机渲染采集，位于 [`docs/screenshots/`](./docs/screenshots/)，可直接用于渠道发布与展示：

| 开始界面与选关（桌面端） | 绕路布塔实战（桌面端） |
| --- | --- |
| ![开始界面与选关](docs/screenshots/title-desktop.png) | ![绕路布塔实战](docs/screenshots/gameplay-desktop.png) |

| 竖屏触控（390×844） | 横屏布局（844×390） |
| --- | --- |
| ![移动端竖屏 390x844](docs/screenshots/gameplay-mobile-portrait.png) | ![移动端横屏 844x390](docs/screenshots/gameplay-mobile-landscape.png) |

**可直接复用的推广文案**：
- **一句话卖点（中文）**：亲手铺砖把敌人绕进九曲回廊，再用炮塔沿途交叉拦截——零下载、手机横竖屏即开即玩的迷宫式策略塔防。
- **一句话卖点（English）**：Build winding mazes with road blocks to stretch the enemy path, then line it with sentry towers to hold the gate—playable instantly on desktop and mobile.
- **截图文件路径**：
  - `docs/screenshots/title-desktop.png`（开始界面、三步引导、4 关选关、`v1.0.0` 标识）
  - `docs/screenshots/gameplay-desktop.png`（桌面实战：15 格折返绕路、哨戒塔开火、敌兵与击杀反馈）
  - `docs/screenshots/gameplay-mobile-portrait.png`（390×844 手机竖屏全屏布局与底部托盘）
  - `docs/screenshots/gameplay-mobile-landscape.png`（844×390 手机横屏左战场右操控布局）

---

## 核心玩法与关卡设计

1. **三步循环**：① 拖拽「绕路块」（10 金）把敌军行进路线绕长 → ② 沿路部署「哨戒塔」（25 金）建立交叉火力 → ③ 点击「开始波次」迎战敌军，守住底部城门。
2. **A\* 实时重算与防封死**：每次放置前即时高亮新路径与 `+N` 格长度增量；禁止完全封死出入口或压在敌兵身上，保证迷宫策略公平流畅。
3. **4 大关卡与 4 种敌兵**：
   - **第 1 关 · 边塞前哨**（3 波）：开阔沙盘，熟悉绕路与布塔节奏。
   - **第 2 关 · 断崖隘口**（4 波）：中路巨岩地形，借岩障构筑折返长廊。
   - **第 3 关 · 迷雾峡谷**（4 波）：错落岩壁与疾行狂潮，考验交叉火力网。
   - **第 4 关 · 终焉王城**（5 波）：重装连营压阵，最终波迎战高血量「攻城首领」。
   - **敌兵类型**：步兵（均衡）、疾行（高速突袭）、重甲（高血推进）、攻城首领（终战 Boss）。
4. **计分与持久化**：击杀敌兵、清波奖励与绕路长度加成共同计入总分；历史最高分、关卡解锁/通关记录与静音偏好自动保存至 `localStorage`。

---

## 操作说明

### 触屏与鼠标
- **拖拽放置**：从底部托盘按住「绕路块」或「哨戒塔」拖至战场网格，松手即建造；触屏端自带手指防遮挡上偏移与浮标提示。
- **点选放置**：先点击托盘中的地块卡片，再点击目标网格即可快速放置；点击已建炮塔可查看射程圈。
- **顶部控制栏**：支持静音切换、暂停/继续、`1× / 2×` 倍速切换、重开本关（全按钮 ≥44×44px，适配安全区）。

### 键盘快捷键

| 按键 | 功能 |
| --- | --- |
| `1` | 选择「绕路块」（10 金） |
| `2` | 选择「哨戒塔」（25 金） |
| `Space` | 开始游戏 / 开启下一波 / 暂停时继续 |
| `P` / `Esc` | 暂停或继续游戏 |
| `M` | 切换静音 |
| `R` | 重开本关 |

---

## 本地运行与构建发布

本项目为**纯原生 ES Modules 静态前端**，**无需 `npm install`、无需打包构建链**。由于浏览器对 ES Modules (`<script type="module">`) 有同源要求，请使用任意本地静态 HTTP 服务器启动（不要直接双击 `file://` 打开）。

### 方式一：Python 3（推荐，零安装）

```bash
git clone https://github.com/3shisan3/path-defender.git
cd path-defender
python -m http.server 8000 --bind 127.0.0.1
```

启动后在浏览器访问：`http://127.0.0.1:8000/`

> Windows 如同时装有多版本 Python，可使用 `py -3 -m http.server 8000 --bind 127.0.0.1`。

### 方式二：其它任意静态服务器

如果你本地已有其他静态服务工具（如 `caddy file-server`、`php -S 127.0.0.1:8000`、`miniserve` 等），在仓库根目录直接托管即可。

### 发布说明（GitHub Pages）

- 仓库 `main` 分支根目录即为最终静态发布产物，推送到 `origin/main` 后由 GitHub Pages 自动部署至 `https://3shisan3.github.io/path-defender/`。
- 运行时不依赖任何外部 CDN 或后端服务，离线静态托管同样可用。

---

## 项目结构

```text
path-defender/
├── index.html          # 页面入口、HUD、开始/暂停/结算浮层与地块托盘
├── style.css           # 暗色战术视觉风格、竖屏/横屏双布局与安全区适配
├── src/
│   ├── config.js       # 版本号 (APP_VERSION)、网格、炮塔、敌兵与配色常量
│   ├── levels.js       # 4 关岩障地形、波次编组与递进难度曲线
│   ├── pathfinding.js  # 网格 A* 寻路、路径缓存与封死检测
│   ├── storage.js      # 最高分、关卡解锁/通关与静音偏好持久化
│   ├── audio.js        # 零依赖 Web Audio API 合成音效与静音开关
│   ├── game.js         # 完整状态机、波次刷怪、炮塔索敌、特效与结算
│   ├── renderer.js     # Canvas 2D DPR 自适应渲染与动态路径预览
│   ├── input.js        # Pointer Events 拖拽/点选、触控防遮挡偏移与快捷键
│   └── main.js         # 主循环、版本号同步与 HUD / 浮层驱动
├── docs/screenshots/   # 宣传实机截图（桌面端 + 手机竖屏/横屏）
├── PLAN.md             # P0–P3 阶段开发计划与验收记录
├── status.json         # 项目阶段、版本号与部署状态源
├── LICENSE             # MIT License 全文
└── LICENSES.md         # 自研代码、素材与零依赖合规清单
```

---

## 许可协议

本项目源代码、样式、程序化音频/渲染与宣传截图均以 **MIT License** 开源，详见 [LICENSE](./LICENSE) 与 [LICENSES.md](./LICENSES.md)。
