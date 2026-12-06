# 铺路守城 (`path-defender`)

拖拽地块为敌人铺出更长的进攻路线，再用炮塔沿途拦截，漏过终点扣血，守住一波波进攻。

- **技术栈**：原生 ES Modules + Canvas 2D + Web Audio API 合成音效（无 npm / 无外链 CDN，静态直出 GitHub Pages）
- **线上地址**：https://3shisan3.github.io/path-defender/
- **源码结构**：
  - `index.html` / `style.css`：页面外壳、HUD、开始/暂停/结算层与地块托盘
  - `src/config.js`：网格、炮塔参数、敌兵外观与配色常量
  - `src/levels.js`：4 关地形岩障、波次编组与递进难度曲线（步兵 / 疾行 / 重甲 / 攻城首领）
  - `src/pathfinding.js`：网格 A* 寻路与封死检测
  - `src/storage.js`：最高分、关卡解锁/通关进度与静音偏好的 `localStorage` 持久化
  - `src/audio.js`：零依赖 Web Audio 合成音效与静音开关
  - `src/game.js`：完整状态机（开始 / 备战 / 迎战 / 暂停 / 过关 / 失败）、波次刷怪、炮塔索敌与结算
  - `src/renderer.js`：Canvas 2D 渲染（网格、岩障、动态路径预览、炮塔、多兵种与浮字反馈）
  - `src/input.js`：Pointer Events 拖拽铺路、点选放置与键盘快捷键
  - `src/main.js`：主循环、DPR 自适应与 HUD / 浮层同步

## 操作说明

- **开始与选关**：开始界面选择已解锁关卡并点击「开始第 N 关」（或按 `Space`）；通关后自动解锁下一关。
- **触屏 / 鼠标拖拽**：从底部托盘拖出「绕路块」（10 金）或「哨戒塔」（25 金）到战场网格，实时预览绕路长度与射程；也可先点选地块再点击网格放置。
- **开始波次**：点击「开始第 N 波」或按 `Space`。
- **暂停 / 静音 / 倍速 / 重开**：顶部按钮支持静音开关（`M`）、暂停/继续（`P` / `Esc`）、`1×/2×` 倍速、重开本关（`R`）。
- **键盘快捷键**：`1` 选绕路块、`2` 选哨戒塔、`Space` 开始、`P`/`Esc` 暂停、`M` 静音、`R` 重开。

## 本地运行

```bash
python -m http.server 8000 --bind 127.0.0.1
# 浏览器访问 http://127.0.0.1:8000/
```

## 项目文档

- 开发阶段与验收清单：[PLAN.md](./PLAN.md)
- 当前进度状态：[status.json](./status.json)
- 许可声明：[LICENSES.md](./LICENSES.md)
