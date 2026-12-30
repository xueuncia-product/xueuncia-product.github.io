// @ts-check
import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://xueuncia-product.github.io',
  // Cache the engine separately from the art direction and theme shaders.
  vite: {
    build: {
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              { name: 'three-core', test: /three\/build\/three\.core\.js/ },
            ],
          },
        },
      },
    },
  },
});
