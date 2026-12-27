import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { execSync } from 'node:child_process'

// Id van deze build: tijdstip (UTC) + git-commit, bv. 20261218161502-cbadf93. Sorteerbaar op
// tijd, zodat de app alleen naar een nieuwere versie bijwerkt (src/native/liveUpdate.ts).
// Staat in de code als __APP_BUILD__ en in dist/build.json (voor scripts/build-update-bundle.mjs).
const BUILT_AT = new Date()
function gitSha() {
  try {
    return execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim()
  } catch {
    return 'local'
  }
}
const BUILD_ID = `${BUILT_AT.toISOString().replace(/[-:T]/g, '').slice(0, 14)}-${gitSha()}`

const buildInfo = {
  name: 'build-info',
  apply: 'build',
  generateBundle() {
    this.emitFile({ type: 'asset', fileName: 'build.json', source: JSON.stringify({ bundleId: BUILD_ID, builtAt: BUILT_AT.toISOString() }) })
  },
}

// Grote bibliotheken in eigen bestanden: die veranderen zelden, dus de browser kan ze in de
// cache houden als alleen de app-code verandert. three.js zit hier bewust niet bij; dat laadt
// pas mee met de editor/patroonpagina (zie lazy() in App.tsx en Pattern.tsx).
function vendorChunk(id) {
  if (!id.includes('node_modules')) return undefined
  if (/node_modules\/(@firebase|firebase)\//.test(id)) return 'firebase'
  if (/node_modules\/(@mui|@emotion|@popperjs|react-transition-group|stylis)\//.test(id)) return 'mui'
  if (/node_modules\/(react|react-dom|react-router|react-router-dom|scheduler)\//.test(id)) return 'react'
  return undefined
}

export default defineConfig({
  plugins: [react(), buildInfo],
  define: {
    __APP_BUILD__: JSON.stringify(BUILD_ID),
    __APP_BUILT_AT__: JSON.stringify(BUILT_AT.toISOString()),
  },
  optimizeDeps: {
    include: ['@react-three/drei', '@react-three/fiber', 'three', 'three-csg-ts'],
  },
  // Unit tests (npm test). De emulatortests in scripts/ draaien apart: npm run test:emulator.
  test: {
    include: ['src/**/*.test.ts', 'worker/src/**/*.test.js'],
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: vendorChunk,
      },
    },
  },
})
