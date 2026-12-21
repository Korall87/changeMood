import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { lstatSync, rmSync, symlinkSync } from 'node:fs'
import { dirname, relative, resolve } from 'node:path'

function sharedMusicDirectory() {
  let source
  let destination

  return {
    name: 'shared-music-directory',
    apply: 'build',
    configResolved(config) {
      source = resolve(config.publicDir, 'music')
      destination = resolve(config.root, config.build.outDir, 'music')
      if (source === destination) throw new Error('Music source and output must differ')
    },
    buildStart() {
      // Remove the previous link before Vite cleans the output directory.
      try {
        if (lstatSync(destination).isSymbolicLink()) rmSync(destination)
      } catch (error) {
        if (error.code !== 'ENOENT') throw error
      }
    },
    closeBundle() {
      // Vite copies public files into dist. Replace that generated copy with a link.
      rmSync(destination, { recursive: true, force: true })
      const target = process.platform === 'win32'
        ? source
        : relative(dirname(destination), source)
      symlinkSync(target, destination, process.platform === 'win32' ? 'junction' : 'dir')
    },
  }
}

export default defineConfig({
  plugins: [vue(), sharedMusicDirectory()],
})
