// The machine catalog offers one Up Linux cloud image, pinned to a published
// release URL and sha256. Servers refuse a download that does not match.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {dirname, join} from 'node:path'
import {test} from 'node:test'
import {fileURLToPath} from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')

async function catalog() {
	return JSON.parse(await readFile(join(ROOT, 'machines/catalog.json'), 'utf8'))
}

test('Up Linux catalog entry is the published 0.6.9 cloud image', async () => {
	// Up MODC Server is in the same family; this pin is about the Up Linux image itself.
	const images = (await catalog()).images.filter((image) => image.familyId === 'up' && image.name === 'Up Linux')
	assert.equal(images.length, 1)
	const image = images[0]
	assert.equal(image.id, 'up-0.6.9-amd64')
	assert.equal(image.name, 'Up Linux')
	assert.equal(image.version, '0.6.9')
	assert.equal(image.arch, 'amd64')
	assert.equal(image.kind, 'cloud')
	assert.equal(image.firmware, 'efi')
	assert.equal(image.url, 'https://github.com/calledtoconstruct/up/releases/download/0.6.9/up-0.6.9-amd64.qcow2')
	assert.equal(image.sha256, '7ebf6f6036408df0404641efe1a1d1923e69f3c7d38a708b79346a24dfb9b278')
	assert.equal(image.sizeMb, 1555)
	assert.equal(image.adminGroup, 'wheel')
	assert.equal(image.minDiskGb, 40)
	assert.equal(image.checksums, undefined)
})

test('Up Linux catalog does not keep the previous 0.6.8 pin', async () => {
	const catalogText = await readFile(join(ROOT, 'machines/catalog.json'), 'utf8')
	assert.equal(catalogText.includes('up-0.6.8-amd64'), false)
	assert.equal(catalogText.includes('0.6.8/up-0.6.8-amd64.qcow2'), false)
	assert.equal(catalogText.includes('6beed13c23238524e4e5418a7b40aab6b79608ecb4cdfb62b7e7eb3c3a88a013'), false)
})

test('Up MODC Server is the published test-1.0.1C ISO, installed by hand and marked test', async () => {
	const images = (await catalog()).images.filter((image) => image.name === 'Up MODC Server')
	assert.equal(images.length, 1)
	const image = images[0]
	assert.equal(image.id, 'up-modc-server-1.0.1c-amd64')
	assert.equal(image.familyId, 'up')
	assert.equal(image.variantName, '(test)')
	assert.equal(image.kind, 'iso')
	assert.equal(image.install, 'manual')
	assert.equal(image.url, 'https://github.com/MyOwnDataCenter/UP-MODC-OS/releases/download/test-1.0.1C/up-modc-server.iso')
	assert.equal(image.sha256, '8a6af6488631dbabb5c6e92c44ffdfb7e2cbd66f90586722a8ce018c93f432ff')
	assert.equal(image.minDiskGb, 40)
})
