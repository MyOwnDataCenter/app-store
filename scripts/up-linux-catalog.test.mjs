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

test('MODC-OS Pre-Alpha is the published pre-alpha-1.0.1F ISO, installed by hand, the same as the server’s own list', async () => {
	const images = (await catalog()).images.filter((image) => image.familyId === 'modc-os')
	assert.equal(images.length, 1)
	const image = images[0]
	assert.equal(image.id, 'modc-os-pre-alpha-amd64')
	assert.equal(image.name, 'MODC-OS')
	assert.equal(image.variantName, 'Pre-Alpha')
	assert.equal(image.version, '1.0.1F')
	assert.equal(image.kind, 'iso')
	assert.equal(image.install, 'manual')
	assert.equal(image.url, 'https://github.com/MyOwnDataCenter/UP-MODC-OS/releases/download/pre-alpha-1.0.1F/up-modc-server.iso')
	assert.equal(image.sha256, 'bdf4af8f7f5c0f9796c603eeee9119f422f9834a18a330be8ac020b27d8ce370')
	assert.equal(image.minDiskGb, 40)
	const catalogText = await readFile(join(ROOT, 'machines/catalog.json'), 'utf8')
	assert.equal(catalogText.includes('test-1.0.1C'), false, 'the older test ISO is gone')
})
