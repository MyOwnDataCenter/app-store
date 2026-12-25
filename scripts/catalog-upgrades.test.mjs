// Store listing upgrades: pinned apps move to a newer same-major image, and the
// listing version changes so an installed copy is offered Update.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {dirname, join} from 'node:path'
import {test} from 'node:test'
import {fileURLToPath} from 'node:url'
import {parse} from 'yaml'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')

async function listing(id) {
	return parse(await readFile(join(ROOT, id, 'omarchy-app.yml'), 'utf8'))
}

async function compose(id) {
	return parse(await readFile(join(ROOT, id, 'docker-compose.yml'), 'utf8'))
}

function images(doc) {
	return Object.values(doc.services ?? {}).map((s) => String(s.image ?? ''))
}

test('authentik listing version and image move to 2026.11.1, and Postgres stays on 16', async () => {
	const app = await listing('authentik')
	const doc = await compose('authentik')
	assert.equal(app.id, 'authentik')
	assert.equal(app.port, 8703)
	assert.equal(String(app.version), '2026.11.1')
	assert.ok(images(doc).some((img) => img.includes('goauthentik/server:2026.11.1')), images(doc).join('\n'))
	assert.ok(images(doc).some((img) => /(^|\/)postgres:16/.test(img)), images(doc).join('\n'))
	assert.ok(!images(doc).some((img) => img.includes('2026.8.5')))
})

test('alist listing version and image move to v3.70.0', async () => {
	const app = await listing('alist')
	const doc = await compose('alist')
	assert.equal(app.id, 'alist')
	assert.equal(String(app.version), 'v3.70.0')
	assert.ok(images(doc).some((img) => img.includes('alist:v3.70.0')), images(doc).join('\n'))
})

test('bookstack keeps the linuxserver version-v tag family and moves to 26.12', async () => {
	const app = await listing('bookstack')
	const doc = await compose('bookstack')
	assert.equal(app.port, 6875)
	assert.match(String(app.version), /26\.12/)
	const server = images(doc).find((img) => img.includes('bookstack'))
	assert.ok(server, images(doc).join('\n'))
	assert.match(server, /version-v26\.12/)
	assert.ok(!server.includes('26.09.3'))
	const db = images(doc).find((img) => img.includes('mariadb'))
	assert.ok(db)
	assert.match(db, /mariadb:11\./)
})

test('2FAuth stays on 6.1.3 until a major-upgrade pass', async () => {
	const doc = await compose('2fauth')
	assert.ok(images(doc).some((img) => img.includes('2fauth:6.1.3')), images(doc).join('\n'))
})

test('home-assistant pins stable to 2026.12.3 and changes the listing version', async () => {
	const app = await listing('home-assistant')
	const doc = await compose('home-assistant')
	assert.equal(app.id, 'home-assistant')
	assert.equal(app.port, 8123)
	assert.equal(String(app.version), '2026.12.3')
	assert.ok(images(doc).some((img) => img.includes('home-assistant:2026.12.3')), images(doc).join('\n'))
	assert.ok(!images(doc).some((img) => img.includes('home-assistant:stable')))
})

test('vaultwarden pins latest to 1.38.0 and changes the listing version', async () => {
	const app = await listing('vaultwarden')
	const doc = await compose('vaultwarden')
	assert.equal(app.id, 'vaultwarden')
	assert.equal(app.port, 8415)
	assert.equal(String(app.version), '1.38.0')
	assert.ok(images(doc).some((img) => img.includes('vaultwarden/server:1.38.0')), images(doc).join('\n'))
	assert.ok(!images(doc).some((img) => img.includes('vaultwarden/server:latest')))
})

test('adguard-home pins latest to v1.0.3 and changes the listing version', async () => {
	const app = await listing('adguard-home')
	const doc = await compose('adguard-home')
	assert.equal(app.id, 'adguard-home')
	assert.equal(app.port, 3003)
	assert.equal(String(app.version), 'v1.0.3')
	assert.ok(images(doc).some((img) => img.includes('adguard/adguardhome:v1.0.3')), images(doc).join('\n'))
	assert.ok(!images(doc).some((img) => img.includes('adguard/adguardhome:latest')))
})

test('frigate pins stable to 0.18.4 and keeps id and port', async () => {
	const app = await listing('frigate')
	const doc = await compose('frigate')
	assert.equal(app.id, 'frigate')
	assert.equal(app.port, 5005)
	assert.equal(String(app.version), '0.18.4')
	assert.ok(images(doc).some((img) => img.includes('frigate:0.18.4')), images(doc).join('\n'))
	assert.ok(!images(doc).some((img) => img.includes('frigate:stable')))
})

test('open-webui pins main to v0.14.3 and keeps id and port', async () => {
	const app = await listing('open-webui')
	const doc = await compose('open-webui')
	assert.equal(app.id, 'open-webui')
	assert.equal(app.port, 3080)
	assert.equal(String(app.version), 'v0.14.3')
	assert.ok(images(doc).some((img) => img.includes('open-webui:v0.14.3')), images(doc).join('\n'))
	assert.ok(!images(doc).some((img) => img.includes('open-webui:main')))
})

test('mediacms pins the stale numbered image and adds a floating listing', async () => {
	const app = await listing('mediacms')
	const doc = await compose('mediacms')
	assert.equal(app.id, 'mediacms')
	assert.equal(app.port, 10056)
	assert.equal(String(app.version), '7.2.0')
	assert.ok(images(doc).every((img) => !img.includes('mediacms/mediacms:latest')), images(doc).join('\n'))
	assert.ok(images(doc).some((img) => img.includes('mediacms/mediacms:7.2.0')), images(doc).join('\n'))

	const floating = await listing('mediacms-floating')
	const floatingDoc = await compose('mediacms-floating')
	assert.equal(floating.id, 'mediacms-floating')
	assert.notEqual(floating.port, 10056)
	assert.equal(String(floating.version), 'latest')
	assert.match(String(floating.description), /manual update/i)
	assert.ok(images(floatingDoc).some((img) => img.includes('mediacms/mediacms:latest')), images(floatingDoc).join('\n'))
})

test('opensign stays on main because no numbered image is published', async () => {
	const doc = await compose('opensign')
	assert.ok(images(doc).some((img) => img.includes('opensign/opensignserver:main')), images(doc).join('\n'))
	assert.ok(images(doc).some((img) => img.includes('opensign/opensign:main')), images(doc).join('\n'))
})

test('opodsync pins latest to 0.6.1-amd64 and keeps id and port', async () => {
	const app = await listing('opodsync')
	const doc = await compose('opodsync')
	assert.equal(app.id, 'opodsync')
	assert.equal(app.port, 10041)
	assert.equal(String(app.version), '0.6.1-amd64')
	assert.ok(images(doc).some((img) => img.includes('ganeshlab/opodsync:0.6.1-amd64')), images(doc).join('\n'))
	assert.ok(!images(doc).some((img) => img.includes('opodsync:latest')))
})

test('palmr pins latest to v3.3.2-beta and keeps id and port', async () => {
	const app = await listing('palmr')
	const doc = await compose('palmr')
	assert.equal(app.id, 'palmr')
	assert.equal(app.port, 5487)
	assert.equal(String(app.version), 'v3.3.2-beta')
	assert.ok(images(doc).some((img) => img.includes('kyantech/palmr:v3.3.2-beta')), images(doc).join('\n'))
	assert.ok(!images(doc).some((img) => img.includes('palmr:latest')))
})

test('filegator pins the published v8.2.0 image and keeps id and port', async () => {
	const app = await listing('filegator')
	const doc = await compose('filegator')
	assert.equal(app.id, 'filegator')
	assert.equal(app.port, 10088)
	assert.equal(String(app.version), 'v8.2.0')
	assert.ok(images(doc).some((img) => img.includes('filegator/filegator:v8.2.0')), images(doc).join('\n'))
})

test('neonlink pins the published v1.5.1 image and keeps id and port', async () => {
	const app = await listing('neonlink')
	const doc = await compose('neonlink')
	assert.equal(app.id, 'neonlink')
	assert.equal(app.port, 10143)
	assert.equal(String(app.version), 'v1.5.1')
	assert.ok(images(doc).some((img) => img.includes('alexscifier/neonlink:v1.5.1')), images(doc).join('\n'))
})

test('websurfx pins the published 1.0.0-hybrid image and keeps id and port', async () => {
	const app = await listing('websurfx')
	const doc = await compose('websurfx')
	assert.equal(app.id, 'websurfx')
	assert.equal(app.port, 10062)
	assert.equal(String(app.version), '1.0.0-hybrid')
	assert.ok(images(doc).some((img) => img.includes('neonmmd/websurfx:1.0.0-hybrid')), images(doc).join('\n'))
})

test('bracket keeps the previous postgres image so Update does not jump majors', async () => {
	const app = await listing('bracket')
	const doc = await compose('bracket')
	assert.equal(app.id, 'bracket')
	assert.equal(app.port, 10098)
	assert.equal(String(app.version), 'v3.0.0-rc1')
	assert.ok(images(doc).some((img) => img.includes('bracket:v3.0.0-rc1')), images(doc).join('\n'))
	assert.ok(images(doc).some((img) => img === 'postgres'), images(doc).join('\n'))
	assert.ok(!images(doc).some((img) => img.includes('postgres:19')), images(doc).join('\n'))
})

test('codex-docs keeps mongo on latest so Update does not jump majors', async () => {
	const app = await listing('codex-docs')
	const doc = await compose('codex-docs')
	assert.equal(app.id, 'codex-docs')
	assert.equal(app.port, 8101)
	assert.ok(images(doc).some((img) => img.includes('codex.docs:v2.3.4')), images(doc).join('\n'))
	assert.ok(images(doc).some((img) => img === 'mongo:latest'), images(doc).join('\n'))
	assert.ok(!images(doc).some((img) => img.includes('mongo:9')), images(doc).join('\n'))
})

test('canary-tokens-floating runs one host-network opencanary service', async () => {
	const app = await listing('canary-tokens-floating')
	const doc = await compose('canary-tokens-floating')
	assert.equal(app.id, 'canary-tokens-floating')
	assert.equal(app.port, 12000)
	assert.equal(app.web?.service, 'latest')
	const services = Object.values(doc.services ?? {})
	assert.equal(services.length, 1)
	assert.equal(String(services[0].image), 'thinkst/opencanary:latest')
	assert.equal(services[0].network_mode, 'host')
})
