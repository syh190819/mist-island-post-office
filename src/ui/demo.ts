/**
 * ?ui-demo 演示入口：由 index.html 在 main.ts 之前加载。
 * 仅当 URL 带 ui-demo 参数时生效，正常游玩零影响；
 * 集成到 main.ts 后也可直接 import { initUiDemo } from './ui/panels' 调用。
 */
import { initUiDemo, mountMuteButton } from './panels';

mountMuteButton();
initUiDemo();
