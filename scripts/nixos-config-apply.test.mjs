import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {chmod, mkdir, mkdtemp, readFile, rm, symlink, writeFile} from 'node:fs/promises'
import os from 'node:os'
import {dirname, join} from 'node:path'
import {after, test} from 'node:test'
import {fileURLToPath} from 'node:url'

const APPLY = join(dirname(fileURLToPath(import.meta.url)), '../machines/nixos/module/apply.sh')
const roots = []
after(() => Promise.all(roots.map((dir) => rm(dir, {recursive: true, force: true}))))

async function fixture({rebuild = 'ok', active = false} = {}) {
	const dir = await mkdtemp(join(os.tmpdir(), 'nixos-apply-'))
	roots.push(dir)
	const mount = join(dir, 'mount')
	const dest = join(dir, 'etc')
	const bin = join(dir, 'bin')
	const state = join(dir, 'state')
	await mkdir(mount)
	await mkdir(dest)
	await mkdir(bin)
	await mkdir(state)
	await writeFile(join(mount, 'configuration.nix'), '{ ... }: {}\n')
	await writeFile(join(dir, 'old-system'), 'old')
	await writeFile(join(dir, 'new-system'), 'new')
	await symlink(join(dir, 'old-system'), join(dir, 'booted'))
	await symlink(join(dir, 'old-system'), join(dir, 'current'))
	const log = join(dir, 'log')
	await writeFile(log, '')
	await writeFile(join(bin, 'systemctl'), `#!/bin/sh
echo "systemctl $*" >> "${log}"
if [ "$1" = is-active ]; then
  ${active ? 'exit 0' : 'exit 1'}
fi
exit 0
`)
	await writeFile(join(bin, 'systemd-run'), `#!/bin/sh
echo "systemd-run $*" >> "${log}"
envfile="${join(dir, 'unit.env')}"
: > "$envfile"
while [ "$#" -gt 0 ]; do
  case "$1" in
    --setenv=*) printf '%s\\n' "\${1#--setenv=}" >> "$envfile" ;;
    --wait|--collect) ;;
    --unit=*) ;;
    --*) echo "unexpected systemd-run flag $1" >&2; exit 2 ;;
    *) break ;;
  esac
  shift
done
exec /usr/bin/env -i /bin/sh -c '
  while IFS= read -r line; do
    [ -n "$line" ] || continue
    export "$line"
  done < "$1"
  shift
  exec "$@"
' sh "$envfile" "$@"
`)
	await writeFile(join(bin, 'nixos-rebuild'), `#!/bin/sh
echo "nixos-rebuild $*" >> "${log}"
if [ "${rebuild}" = fail ]; then exit 1; fi
if [ "${rebuild}" = switch ]; then
  ln -sfn "${join(dir, 'new-system')}" "${join(dir, 'current')}"
fi
exit 0
`)
	for (const name of ['systemctl', 'systemd-run', 'nixos-rebuild']) await chmod(join(bin, name), 0o755)
	return {dir, mount, dest, bin, state, log, stamp: join(state, 'stamp'), pending: join(state, 'pending')}
}

function run(fx) {
	return spawnSync('sh', [APPLY], {
		encoding: 'utf8',
		env: {
			...process.env,
			PATH: `${fx.bin}:${process.env.PATH}`,
			MODC_NIXOS_MOUNT: fx.mount,
			MODC_NIXOS_STAMP: fx.stamp,
			MODC_NIXOS_PENDING: fx.pending,
			MODC_NIXOS_DEST: fx.dest,
			MODC_NIXOS_BOOTED: join(fx.dir, 'booted'),
			MODC_NIXOS_CURRENT: join(fx.dir, 'current'),
		},
	})
}

test('a failed rebuild leaves no applied stamp', async () => {
	const fx = await fixture({rebuild: 'fail'})
	const result = run(fx)
	assert.equal(result.status, 1)
	await assert.rejects(readFile(fx.stamp, 'utf8'))
	await assert.rejects(readFile(fx.pending, 'utf8'))
})

test('an interrupted rebuild retries instead of treating the config as applied', async () => {
	const fx = await fixture({rebuild: 'switch'})
	await writeFile(fx.pending, 'placeholder\n')
	const first = run(fx)
	assert.equal(first.status, 0, first.stderr)
	const stamp = await readFile(fx.stamp, 'utf8')
	await rm(fx.stamp)
	await writeFile(fx.pending, stamp)
	await rm(join(fx.dir, 'current'))
	await symlink(join(fx.dir, 'old-system'), join(fx.dir, 'current'))
	const second = run(fx)
	assert.equal(second.status, 0, second.stderr)
	assert.equal(await readFile(fx.stamp, 'utf8'), stamp)
	const log = await readFile(fx.log, 'utf8')
	assert.equal(log.split('systemd-run').length - 1, 2)
})

test('rebuild runs outside the apply service', async () => {
	const fx = await fixture({rebuild: 'switch'})
	const result = run(fx)
	assert.equal(result.status, 0, result.stderr)
	const log = await readFile(fx.log, 'utf8')
	assert.match(log, /systemd-run .*--unit=modc-nixos-config-rebuild/)
	assert.match(log, /^nixos-rebuild switch$/m)
	assert.equal((await readFile(fx.stamp, 'utf8')).trim().length > 0, true)
})

test('a finished switch that never stamped reboots without rebuilding again', async () => {
	const fx = await fixture({rebuild: 'switch'})
	const first = run(fx)
	assert.equal(first.status, 0, first.stderr)
	const stamp = await readFile(fx.stamp, 'utf8')
	await rm(fx.stamp)
	await writeFile(fx.pending, stamp)
	const second = run(fx)
	assert.equal(second.status, 0, second.stderr)
	assert.equal(await readFile(fx.stamp, 'utf8'), stamp)
	const log = await readFile(fx.log, 'utf8')
	assert.equal(log.split('systemd-run').length - 1, 1)
	assert.match(log, /systemctl reboot/)
})

test('the rebuild unit is given PATH and NIX_PATH', async () => {
	const fx = await fixture({rebuild: 'switch'})
	const result = run(fx)
	assert.equal(result.status, 0, result.stderr)
	const log = await readFile(fx.log, 'utf8')
	assert.match(log, /systemd-run .*--setenv=PATH=/)
	assert.match(log, /systemd-run .*--setenv=NIX_PATH=nixos-config=/)
})

test('the rebuild unit stamps and reboots, not the apply script', async () => {
	const fx = await fixture({rebuild: 'switch'})
	const result = run(fx)
	assert.equal(result.status, 0, result.stderr)
	const log = await readFile(fx.log, 'utf8')
	assert.match(log, /systemd-run .* --finish/)
	assert.doesNotMatch(log, /systemd-run .* nixos-rebuild switch/)
	assert.match(log, /^nixos-rebuild switch$/m)
	assert.match(log, /^systemctl reboot$/m)
	assert.equal((await readFile(fx.stamp, 'utf8')).trim().length > 0, true)
})

test('a rebuild already running is left alone', async () => {
	const fx = await fixture({active: true})
	const result = run(fx)
	assert.equal(result.status, 0, result.stderr)
	assert.match(result.stdout, /already running/)
	await assert.rejects(readFile(fx.stamp, 'utf8'))
})
