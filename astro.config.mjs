import { cp } from 'node:fs/promises';
import { defineConfig } from 'astro/config';
import { htaccessRedirects } from './src/utils/htaccess-redirects.ts';
import { markdownForAgents } from './src/utils/markdown-for-agents.ts';
import { ogpImages } from './src/utils/ogp-images.ts';

const isStaging = process.env.DEPLOY_ENV === 'staging';

/** ニュースの管理画面（cms/）を、テスト環境のビルドにだけ /admin/ として入れる。本番には出さない */
const stagingAdmin = () => ({
  name: 'staging-admin',
  hooks: {
    'astro:build:done': async ({ dir, logger }) => {
      if (!isStaging) return;
      await cp(new URL('./cms/', import.meta.url), new URL('./admin/', dir), { recursive: true });
      logger.info('ニュースの管理画面を /admin/ に書き出しました');
    },
  },
});

export default defineConfig({
  site: isStaging ? 'https://test.phosprism.com' : 'https://phosprism.com',
  base: '/',
  output: 'static',
  integrations: [htaccessRedirects(), markdownForAgents(), ogpImages(), stagingAdmin()],
  build: {
    // CSSをHTMLに埋め込み、表示を止めるCSSファイルの読み込みをなくす（PageSpeed Insights #13）
    inlineStylesheets: 'always',
  },
  image: {
    service: {
      entrypoint: './src/utils/lossless-png-image-service.ts',
    },
  },
});
