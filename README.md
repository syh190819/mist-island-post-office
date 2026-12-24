# 《雾岛邮局》Mist Island Post Office

一只戴绿色围巾的猫邮差，在一座会被雾吞没的小岛上送信、钓鱼、捡漂流瓶。
把 7 封迟到了很多年的信送到收信人手里，雾就会散，灯塔重新亮起。

A cozy three.js game: a cat postman delivers letters that arrived years late on a foggy island.

## 玩法

- **探索**：小镇、渔港、山丘灯塔、花田、礁石滩、雾林；昼夜交替，黄昏起雾，夜里收集星尘。
- **送信**：7 位岛民，各有一段故事和一封迟到的信；集齐触发结局。
- **收集**：钓鱼图鉴、漂流瓶小诗、贝壳与星尘，换围巾颜色和邮局装饰。

没有战斗，没有数值肝。一次游玩 10–20 分钟，完整通关约 1.5–2 小时。

## 运行

```bash
npm install
npm run dev
```

构建：`npm run build`（纯静态产物，部署于 GitHub Pages）。

## 技术

Vite + TypeScript + three.js；3D 资产全部程序化建模，音效由 WebAudio 程序化合成，零外部模型与音频文件。

## 状态

开发中（P0 可玩灰盒阶段）。设计文档见 `docs/GAME_DESIGN.md`，协作规则见 `AGENTS.md`。
