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

// HTML 생성 플러그인
const htmlPlugin = {
  name: 'html',
  setup(build) {
    build.onEnd(async () => {
      const htmlTemplate = `<!doctype html>
<html lang="ko">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Ryllis Notes</title>
    <link rel="stylesheet" href="/index.css" />
  </head>
  <body>
    <div id="root"></div>
    <script src="/main.js"></script>
  </body>
</html>`;
      
      await fs.promises.writeFile(
        path.join(__dirname, 'dist', 'index.html'),
        htmlTemplate
      );
    });
  },
};

try {
  // 클라이언트 빌드
  await esbuild.build({
    entryPoints: [
      './src/main.jsx',
      './src/index.css'
    ],
    bundle: true,
    minify: true,
    sourcemap: true,
    target: ['es2020', 'chrome90', 'firefox88', 'safari14'],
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
    jsx: 'automatic', // React 17+ 자동 JSX transform
    jsxDev: false,
    plugins: [postcssPlugin, htmlPlugin],
    define: {
      'process.env.NODE_ENV': '"production"',
    },
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
    external: [],
    publicPath: '/',
    splitting: true,
    chunkNames: 'chunks/[name]-[hash]',
  });

  console.log('✓ 클라이언트 빌드 완료');
} catch (error) {
  console.error('✗ 클라이언트 빌드 실패:', error);
  process.exit(1);
}

