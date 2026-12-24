import { defineConfig } from 'vite';

// base './'：构建产物使用相对路径，便于将来部署 GitHub Pages 任意子路径
export default defineConfig({
  base: './',
  build: {
    target: 'es2020',
  },
});
