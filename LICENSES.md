# 许可清单（LICENSES）

本项目 `path-defender`（铺路守城，v1.0.0）采用 **MIT License** 开源发布，完整协议全文见 [LICENSE](./LICENSE)。

## 自研代码与资源

| 类别 | 范围 | 版权归属 | 许可协议 |
| --- | --- | --- | --- |
| 游戏源码与样式 | `index.html`、`style.css`、`src/*.js` | Copyright (c) 2026 3shisan3 | MIT License |
| 画面渲染与 UI | Canvas 2D 程序化几何绘制与 CSS 样式（无第三方图片/精灵图） | Copyright (c) 2026 3shisan3 | MIT License |
| 游戏音效 | Web Audio API 程序化合成音效（`src/audio.js`，无第三方音频文件） | Copyright (c) 2026 3shisan3 | MIT License |
| 宣传截图与文档 | `docs/screenshots/*.png`、`README.md`、`PLAN.md` | Copyright (c) 2026 3shisan3 | MIT License |

## 第三方依赖与合规审计

- **第三方运行库 / npm 依赖**：无（`0` 个运行时依赖，纯原生 ES Modules + HTML5 Canvas 2D + Web Audio API）。
- **外部网络资源 / CDN**：无（运行时不请求任何第三方 CDN、外部字体、图片、音频、统计或广告脚本）。
- **系统字体**：仅使用操作系统自带字体栈（`-apple-system`, `BlinkMacSystemFont`, `"Segoe UI"`, `"PingFang SC"`, `"Microsoft YaHei"`, `sans-serif`）。
- **品牌与商标**：游戏名称「铺路守城（`path-defender`）」及全部关卡、兵种、UI 文案均为原创通用描述，不含第三方商标、角色或受保护表达。
