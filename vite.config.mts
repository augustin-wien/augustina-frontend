import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath, URL } from 'node:url'

import { defineConfig, type Connect, type Plugin } from 'vite'
import vue from '@vitejs/plugin-vue'
import istanbul from 'vite-plugin-istanbul'

const e2eBaseline: Record<string, unknown> = {}

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf-8'))

// The embeddable newsletter form is its own page, served at /newsletter like in docker/nginx.conf
const serveNewsletterPage: Connect.NextHandleFunction = (req, _res, next) => {
  if (req.url && /^\/newsletter\/?(\?|$)/.test(req.url)) {
    req.url = req.url.replace(/^\/newsletter\/?/, '/newsletter.html')
  }
  next()
}

const newsletterPage: Plugin = {
  name: 'newsletter-page',
  configureServer(server) {
    server.middlewares.use(serveNewsletterPage)
  },
  configurePreviewServer(server) {
    server.middlewares.use(serveNewsletterPage)
  }
}

// https://vitejs.dev/config/
export default defineConfig({
  define: {
    __APP_VERSION__: JSON.stringify(version)
  },
  plugins: [
    newsletterPage,
    vue({
      template: {
        // The captcha of the newsletter forms is a web component
        compilerOptions: { isCustomElement: (tag) => tag.startsWith('altcha-') }
      }
    }),
    ...(process.env.E2E_COVERAGE
      ? [
          istanbul({
            include: 'src/**',
            exclude: ['node_modules', 'cypress'],
            extension: ['.ts', '.vue'],
            requireEnv: false,
            forceBuildInstrument: true,
            onCover: (filename: string, fileCoverage: unknown) => {
              e2eBaseline[filename] = fileCoverage
            }
          }),
          {
            name: 'e2e-coverage-baseline',
            closeBundle() {
              writeFileSync('coverage-e2e-baseline.json', JSON.stringify(e2eBaseline))
            }
          }
        ]
      : [])
  ],
  build: {
    rolldownOptions: {
      input: {
        main: fileURLToPath(new URL('./index.html', import.meta.url)),
        newsletter: fileURLToPath(new URL('./newsletter.html', import.meta.url))
      }
    }
  },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url))
    }
  }
})
