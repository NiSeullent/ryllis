import * as esbuild from 'esbuild';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Node.js 내장 모듈 폴리필 플러그인
const nodeBuiltinsPlugin = {
  name: 'node-builtins',
  setup(build) {
    // Node.js 내장 모듈을 빈 모듈로 대체
    const builtins = ['util', 'stream', 'buffer', 'events', 'process', 'path', 'fs', 'crypto'];
    
    builtins.forEach(builtin => {
      build.onResolve({ filter: new RegExp(`^${builtin}$`) }, args => {
        return { path: args.path, namespace: 'node-builtin' };
      });
      
      build.onLoad({ filter: /.*/, namespace: 'node-builtin' }, args => {
        return {
          contents: `
            export default {};
            export const inspect = () => '';
            export const inherits = () => {};
            export const format = () => '';
            export const deprecate = (fn) => fn;
          `,
          loader: 'js',
        };
      });
    });
  },
};

try {
  const polyfills = path.resolve('./polyfill.js');
  
  // SSR 번들 직접 빌드
  await esbuild.build({
    entryPoints: ['./src/entry-server.jsx'],
    bundle: true,
    platform: 'browser',
    target: 'es2015',
    format: 'iife',
    inject: [polyfills],
    outdir: './dist-ssr',
    outExtension: { '.js': '.js' },
    entryNames: 'ssr-bundle',
    minify: false,
    keepNames: true,
    loader: {
      '.jsx': 'jsx',
      '.js': 'jsx',
      '.css': 'empty',
      '.svg': 'file',
      '.png': 'file',
      '.jpg': 'file',
      '.jpeg': 'file',
      '.gif': 'file',
    },
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
    define: {
      'process.env.NODE_ENV': '"production"',
      'global': 'globalThis',
    },
    jsxFactory: 'React.createElement',
    jsxFragment: 'React.Fragment',
    plugins: [nodeBuiltinsPlugin],
    conditions: ['browser'],
  });

  console.log('✓ SSR 번들 생성 완료 (esbuild + polyfills)');
} catch (error) {
  console.error('✗ SSR 빌드 실패:', error);
  process.exit(1);
}

