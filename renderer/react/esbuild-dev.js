import * as esbuild from 'esbuild';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// PostCSS 플러그인
import postcss from 'postcss';
import tailwindcss from 'tailwindcss';
import autoprefixer from 'autoprefixer';

// CSS 처리 플러그인
const postcssPlugin = {
  name: 'postcss',
  setup(build) {
    build.onLoad({ filter: /\.css$/ }, async (args) => {
      const css = await fs.promises.readFile(args.path, 'utf8');
      const result = await postcss([tailwindcss, autoprefixer]).process(css, {
        from: args.path,
      });
      return {
        contents: result.css,
        loader: 'css',
      };
    });
  },
};

try {
  const ctx = await esbuild.context({
    entryPoints: [
      './src/main.jsx',
      './src/index.css'
    ],
    bundle: true,
    sourcemap: true,
    target: ['es2020'],
    platform: 'browser',
    format: 'esm',
    outdir: './dist',
    loader: {
      '.jsx': 'jsx',
      '.js': 'jsx',
      '.svg': 'file',
      '.png': 'file',
      '.jpg': 'file',
      '.jpeg': 'file',
      '.gif': 'file',
      '.woff': 'file',
      '.woff2': 'file',
      '.ttf': 'file',
      '.eot': 'file',
    },
    plugins: [postcssPlugin],
    define: {
      'process.env.NODE_ENV': '"development"',
    },
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
    publicPath: '/',
    splitting: true,
  });

  await ctx.watch();
  
  const { host, port } = await ctx.serve({
    servedir: './dist',
    port: 5173,
    fallback: './dist/index.html',
  });

  console.log(`✓ 개발 서버 실행 중: http://${host}:${port}`);
} catch (error) {
  console.error('✗ 개발 서버 시작 실패:', error);
  process.exit(1);
}

