# 铺路守城 (`path-defender`)

拖拽地块为敌人铺出更长的进攻路线，再用炮塔沿途拦截，漏过终点扣血，守住一波波进攻。

- **技术栈**：原生 ES Modules + Canvas 2D（无构建依赖，静态直出 GitHub Pages）
- **线上地址**：https://3shisan3.github.io/path-defender/
- **源码结构**：
  - `index.html` / `style.css`：页面外壳、HUD、地块托盘与结算层
  - `src/config.js`：网格、炮塔参数、波次与配色常量
  - `src/pathfinding.js`：网格 A* 寻路与封死检测
  - `src/game.js`：核心状态机、波次刷怪、炮塔索敌与血量结算
  - `src/renderer.js`：Canvas 2D 渲染（网格、动态路径预览、炮塔与敌人）
  - `src/input.js`：Pointer Events 拖拽铺路、点选放置与键盘快捷键
  - `src/main.js`：主循环、DPR 自适应与 HUD 同步

## 操作说明

- **触屏 / 鼠标拖拽**：从底部托盘拖出「绕路块」（10 金）或「哨戒塔」（25 金）到战场网格，实时预览绕路长度与射程；也可先点选地块再点击网格放置。
- **开始波次**：点击「开始第 N 波」或按 `Space`。
- **倍速 / 重开**：顶部 `1×/2×` 切换倍速，`重开`（或按 `R`）随时重置本局。
- **键盘快捷键**：`1` 选绕路块、`2` 选哨戒塔、`Space` 开始波次、`R` 重开。

## 本地运行

```bash
python -m http.server 8000 --bind 127.0.0.1
# 浏览器访问 http://127.0.0.1:8000/
```

## 项目文档

- 开发阶段与验收清单：[PLAN.md](./PLAN.md)
- 当前进度状态：[status.json](./status.json)
- 许可声明：[LICENSES.md](./LICENSES.md)
