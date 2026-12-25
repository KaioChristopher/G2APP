import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

// Service worker mínimo, necessário para o Android mostrar notificações.
// É gerado aqui para o projeto não precisar de nenhuma pasta "public".
const SW_SOURCE = [
  "self.addEventListener('install', () => self.skipWaiting())",
  "self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))",
  "self.addEventListener('notificationclick', (event) => {",
  '  event.notification.close()',
  '  event.waitUntil(',
  "    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {",
  "      for (const client of list) { if ('focus' in client) return client.focus() }",
  "      return self.clients.openWindow('/')",
  '    })',
  '  )',
  '})',
  "self.addEventListener('push', (event) => {",
  '  let data = {}',
  '  try { data = event.data ? event.data.json() : {} } catch (e) {}',
  "  event.waitUntil(self.registration.showNotification(data.title || 'G2APP', {",
  "    body: data.body || '', vibrate: [200, 100, 200], tag: 'g2app-parceiro', renotify: true",
  '  }))',
  '})',
].join('\n')

function serviceWorkerPlugin(): Plugin {
  return {
    name: 'g2app-service-worker',
    configureServer(server) {
      server.middlewares.use('/sw.js', (_req, res) => {
        res.setHeader('Content-Type', 'application/javascript')
        res.setHeader('Cache-Control', 'no-cache')
        res.end(SW_SOURCE)
      })
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: SW_SOURCE })
    },
  }
}

export default defineConfig({
  plugins: [react(), serviceWorkerPlugin()],
  server: { port: 5173 },
})
