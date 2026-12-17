// Convert a binary .glb into an equivalent self-contained glTF JSON file (buffer embedded as a
// data: URI). The hosted artifact can only serve a fixed set of file types; .json is one of them,
// and GLTFLoader parses JSON glTF whatever the URL's extension.
//   node tools/glb-to-json.mjs public/models/anatomy.glb public/models/anatomy.gltf.json
import fs from 'node:fs'

const [src, dst] = process.argv.slice(2)
const b = fs.readFileSync(src)
if (b.toString('utf8', 0, 4) !== 'glTF') throw new Error('not a GLB file')
let off = 12
let json = null
let bin = null
while (off < b.length) {
  const len = b.readUInt32LE(off)
  const type = b.readUInt32LE(off + 4)
  const data = b.subarray(off + 8, off + 8 + len)
  if (type === 0x4e4f534a) json = JSON.parse(data.toString('utf8').replace(/\0+$/, ''))
  else if (type === 0x004e4942) bin = data
  off += 8 + len
}
if (!json) throw new Error('GLB has no JSON chunk')
if (bin) {
  const buf = json.buffers?.find((x) => x.uri === undefined && !x.extensions?.EXT_meshopt_compression?.fallback)
  if (!buf) throw new Error('no buffer to hold the BIN chunk')
  buf.uri = `data:application/octet-stream;base64,${bin.toString('base64')}`
}
fs.writeFileSync(dst, JSON.stringify(json))
console.log(`${dst}: ${(fs.statSync(dst).size / 1e6).toFixed(2)} MB (buffers: ${json.buffers.length})`)
