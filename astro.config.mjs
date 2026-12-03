// @ts-check
import { defineConfig } from 'astro/config';
import remarkCjkStrong from './src/remark/cjk-strong.mjs';

export default defineConfig({
  site: 'https://xueuncia-product.github.io',
  markdown: { remarkPlugins: [remarkCjkStrong] },
});
