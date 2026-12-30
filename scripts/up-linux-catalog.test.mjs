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

test('Up Linux catalog entry is the published 0.6.8 cloud image', async () => {
	const images = (await catalog()).images.filter((image) => image.familyId === 'up')
	assert.equal(images.length, 1)
	const image = images[0]
	assert.equal(image.id, 'up-0.6.8-amd64')
	assert.equal(image.name, 'Up Linux')
	assert.equal(image.version, '0.6.8')
	assert.equal(image.arch, 'amd64')
	assert.equal(image.kind, 'cloud')
	assert.equal(image.firmware, 'efi')
	assert.equal(image.url, 'https://github.com/calledtoconstruct/up/releases/download/0.6.8/up-0.6.8-amd64.qcow2')
	assert.equal(image.sha256, '6beed13c23238524e4e5418a7b40aab6b79608ecb4cdfb62b7e7eb3c3a88a013')
	assert.equal(image.sizeMb, 1554)
	assert.equal(image.adminGroup, 'wheel')
	assert.equal(image.minDiskGb, 40)
	assert.equal(image.checksums, undefined)
})

test('Up Linux catalog does not keep the previous 0.6.7 pin', async () => {
	const catalogText = await readFile(join(ROOT, 'machines/catalog.json'), 'utf8')
	assert.equal(catalogText.includes('up-0.6.7-amd64'), false)
	assert.equal(catalogText.includes('0.6.7/up-0.6.7-amd64.qcow2'), false)
	assert.equal(catalogText.includes('f8c5e19679875dd5e4aa537b289f56beb4a4cbca49bdef09e715d24beb85ec4b'), false)
})
