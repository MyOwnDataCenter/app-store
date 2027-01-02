// MODC-OS Pre-Alpha: our own installer ISO, pinned to a published release and its
// sha256. Servers refuse a download that does not match.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {test} from 'node:test'

test('MODC-OS is the published pre-alpha installer', async () => {
	const {images} = JSON.parse(await readFile(new URL('../machines/catalog.json', import.meta.url), 'utf8'))
	assert.deepEqual(images.filter((image) => image.url?.includes('/UP-MODC-OS/')), [
		{
			id: 'modc-os-1.0.1h-amd64',
			familyId: 'modc-os',
			name: 'MODC-OS',
			variantName: 'Pre-Alpha',
			version: '1.0.1H',
			arch: 'amd64',
			kind: 'iso',
			install: 'manual',
			url: 'https://github.com/MyOwnDataCenter/UP-MODC-OS/releases/download/pre-alpha-1.0.1H/up-modc-server.iso',
			sha256: 'afe4c3f4113d2480921c8fd34017d19c12780e3d3c0618a3833dc204750ba9ad',
			sizeMb: 2031,
			minDiskGb: 40,
		},
	])
})
