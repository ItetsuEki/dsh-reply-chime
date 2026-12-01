import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const { name, version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url)))
const basename = name.replace(/^@/, '').replace('/', '-') + '-' + version
const archive = 'dist/' + basename + '.zip'
const tarball = 'dist/' + basename + '.tgz'

function run(command, args) {
  const result = spawnSync(command, args, { cwd: root, stdio: 'inherit' })
  if (result.error) throw result.error
  if (result.status !== 0) throw new Error(command + ' failed with status ' + result.status)
}

run(process.execPath, ['scripts/build.mjs'])
run('git', ['diff', '--exit-code', 'HEAD', '--'])
run('git', ['diff', '--exit-code', '--cached', 'HEAD', '--'])
mkdirSync(new URL('../dist/', import.meta.url), { recursive: true })
if (process.env.npm_execpath?.endsWith('npm-cli.js')) {
  run(process.execPath, [process.env.npm_execpath, 'pack', '--pack-destination', 'dist'])
} else if (process.platform === 'win32') {
  run(process.env.ComSpec ?? 'cmd.exe', ['/d', '/c', 'npm pack --pack-destination dist'])
} else {
  run('npm', ['pack', '--pack-destination', 'dist'])
}
run('git', ['archive', '--format=zip', '-o', archive, 'HEAD'])

const sums = [tarball, archive].map(path => {
  const hash = createHash('sha256').update(readFileSync(new URL('../' + path, import.meta.url))).digest('hex')
  return hash + '  ' + path.slice('dist/'.length)
}).join('\n')
writeFileSync(new URL('../dist/SHA256SUMS', import.meta.url), sums + '\n')
console.log(sums)
