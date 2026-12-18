import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { argv } from 'node:process'

import { getURL } from '@netlify/edge-functions-bootstrap/version'
import { execa } from 'execa'
import { defineConfig } from 'tsup'

const __filename = fileURLToPath(import.meta.url)

const BOOTSTRAP_FILENAME = 'bootstrap.mjs'

export default defineConfig({
  clean: true,
  outDir: 'dist/node',
  entry: ['src/node/main.ts'],
  format: ['esm'],
  dts: true,
  splitting: false,
  watch: argv.includes('--watch'),
  platform: 'node',
  bundle: true,

  // Using a custom function to copy the contents of the `deno` directory and
  // preserve the original structure, so that the relative path to the worker
  // files is consistent.
  onSuccess: async () => {
    const bootstrapURL = await getURL()
    const denoPath = path.resolve(path.dirname(__filename), 'src', 'deno')
    const distPath = path.resolve(path.dirname(__filename), 'dist')

    await fs.cp(denoPath, path.resolve(distPath, 'deno'), { recursive: true })

    // We need to bundle the bootstrap layer with the package because Deno
    // does not support HTTP imports when inside a `node_modules` directory.
    // We import `server.ts` so it patches the globals, and re-export
    // `handleRequest` for the workers.
    const distBootstrapPath = path.resolve(distPath, 'deno', BOOTSTRAP_FILENAME)
    const bootstrapEntryPath = path.resolve(distPath, 'bootstrap-entry.ts')
    await fs.writeFile(
      bootstrapEntryPath,
      `import ${JSON.stringify(bootstrapURL)}\nexport { handleRequest } from ${JSON.stringify(new URL('handler.ts', bootstrapURL).href)}\n`,
    )
    await execa(
      'deno',
      [
        'run',
        '--allow-all',
        '--no-lock',
        'bootstrap-bundle.mjs',
        pathToFileURL(bootstrapEntryPath).href,
        distBootstrapPath,
      ],
      { stdio: 'inherit' },
    )
    await fs.rm(bootstrapEntryPath)

    // In addition to putting the bootstrap file in `dist`, we must also
    // put it in the source directory so that the reference to the bootstrap
    // file still works in tests and local development. This is not great. At
    // least we're gitignoring the file so that it doesn't end up in version
    // control.
    await fs.cp(distBootstrapPath, path.resolve(denoPath, BOOTSTRAP_FILENAME))
  },
})
