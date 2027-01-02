// MODC-OS Pre-Alpha: our own installer ISO, pinned to a published release and its
// sha256. Servers refuse a download that does not match.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {test} from 'node:test'

test('MODC-OS is the published pre-alpha installer', async () => {
	const {images} = JSON.parse(await readFile(new URL('../machines/catalog.json', import.meta.url), 'utf8'))
	assert.deepEqual(images.filter((image) => image.familyId === 'modc-os'), [
		{
			id: 'modc-os-pre-alpha-amd64',
			familyId: 'modc-os',
			name: 'MODC-OS',
			variantName: 'Pre-Alpha',
			version: '1.0.1F',
			arch: 'amd64',
			kind: 'iso',
			install: 'manual',
			url: 'https://github.com/MyOwnDataCenter/UP-MODC-OS/releases/download/pre-alpha-1.0.1F/up-modc-server.iso',
			sha256: 'bdf4af8f7f5c0f9796c603eeee9119f422f9834a18a330be8ac020b27d8ce370',
			sizeMb: 1286,
			minDiskGb: 40,
		},
	])
})
