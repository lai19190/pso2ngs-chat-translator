import { readFile } from 'fs/promises'
import { deflateSync, inflateSync } from 'zlib'

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
const CELL_SIZE = 64
const CELLS_PER_ROW = 16

export type RgbaImage = {
  width: number
  height: number
  data: Uint8Array
}

export type AtlasCell = {
  sheet: 0 | 1 | 2 | 3
  x: number
  y: number
}

const SHAPE_RANGES: ReadonlyArray<{ start: number; end: number; offset: number }> = [
  { start: 0, end: 79, offset: 0 }, // Characters
  { start: 240, end: 301, offset: 16 }, // Basic Diagram
  { start: 320, end: 383, offset: 0 }, // Lines
  { start: 400, end: 463, offset: -16 }, // Ink
  { start: 480, end: 543, offset: 32 }, // Gradients
  { start: 560, end: 607, offset: 16 }, // Fractals
  { start: 608, end: 623, offset: 16 }, // Marks
  { start: 640, end: 703, offset: 0 }, // Game Symbols
  { start: 720, end: 767, offset: 240 } // Pictures
]

const SHAPE_MAPPING = new Map<number, AtlasCell>()
for (const range of SHAPE_RANGES) {
  for (let symbolId = range.start; symbolId <= range.end; symbolId++) {
    const mappedId = symbolId + range.offset
    SHAPE_MAPPING.set(symbolId, {
      sheet: ((mappedId >> 8) & 0x03) as 0 | 1 | 2 | 3,
      x: mappedId & 0x0f,
      y: (mappedId >> 4) & 0x0f
    })
  }
}

export const SUPPORTED_ATLAS_SYMBOL_IDS: ReadonlySet<number> = new Set(SHAPE_MAPPING.keys())

/** Maps a 0-based SAR symbol ID to its atlas sheet channel and 16x16 grid coordinates. */
export function mapSymbolIdToAtlasCell(symbolId: number): AtlasCell | undefined {
  return SHAPE_MAPPING.get(symbolId)
}

/** Decodes an 8-bit RGBA PNG buffer into raw pixel bytes. */
export function decodePngRgba(buffer: Buffer): RgbaImage {
  if (buffer.length < 8 || !buffer.subarray(0, 8).equals(PNG_SIGNATURE)) {
    throw new Error('Invalid PNG signature')
  }

  let offset = 8
  let width = 0
  let height = 0
  const idatChunks: Buffer[] = []

  while (offset + 8 <= buffer.length) {
    const length = buffer.readUInt32BE(offset)
    const type = buffer.toString('ascii', offset + 4, offset + 8)
    const dataStart = offset + 8
    const dataEnd = dataStart + length
    if (dataEnd + 4 > buffer.length) {
      throw new Error(`Truncated PNG chunk: ${type}`)
    }

    const chunkData = buffer.subarray(dataStart, dataEnd)
    if (type === 'IHDR') {
      width = chunkData.readUInt32BE(0)
      height = chunkData.readUInt32BE(4)
      const bitDepth = chunkData[8]
      const colorType = chunkData[9]
      const interlace = chunkData[12]
      if (bitDepth !== 8 || colorType !== 6 || interlace !== 0) {
        throw new Error(`Unsupported PNG format: bitDepth=${bitDepth}, colorType=${colorType}, interlace=${interlace}`)
      }
    } else if (type === 'IDAT') {
      idatChunks.push(chunkData)
    } else if (type === 'IEND') {
      break
    }

    offset = dataEnd + 4
  }

  if (width === 0 || height === 0 || idatChunks.length === 0) {
    throw new Error('Missing PNG image data')
  }

  const inflated = inflateSync(Buffer.concat(idatChunks))
  const stride = width * 4
  const expectedLength = height * (stride + 1)
  if (inflated.length !== expectedLength) {
    throw new Error(`Unexpected PNG decompressed length: ${inflated.length} !== ${expectedLength}`)
  }

  const rgba = new Uint8Array(width * height * 4)
  for (let y = 0; y < height; y++) {
    const srcRowStart = y * (stride + 1)
    const filterType = inflated[srcRowStart]
    const dstRowStart = y * stride

    for (let x = 0; x < stride; x++) {
      const raw = inflated[srcRowStart + 1 + x]
      const left = x >= 4 ? rgba[dstRowStart + x - 4] : 0
      const up = y > 0 ? rgba[dstRowStart - stride + x] : 0
      const upLeft = x >= 4 && y > 0 ? rgba[dstRowStart - stride + x - 4] : 0

      let value: number
      switch (filterType) {
        case 0:
          value = raw
          break
        case 1:
          value = (raw + left) & 0xff
          break
        case 2:
          value = (raw + up) & 0xff
          break
        case 3:
          value = (raw + ((left + up) >> 1)) & 0xff
          break
        case 4:
          value = (raw + paethPredictor(left, up, upLeft)) & 0xff
          break
        default:
          throw new Error(`Unsupported PNG filter type: ${filterType}`)
      }
      rgba[dstRowStart + x] = value
    }
  }

  return { width, height, data: rgba }
}

/** Encodes raw 8-bit RGBA pixels into a PNG buffer. */
export function encodePngRgba(width: number, height: number, data: Uint8Array): Buffer {
  const stride = width * 4
  const raw = Buffer.allocUnsafe(height * (stride + 1))
  for (let y = 0; y < height; y++) {
    const dstRowStart = y * (stride + 1)
    raw[dstRowStart] = 0
    Buffer.from(data.buffer, data.byteOffset + y * stride, stride).copy(raw, dstRowStart + 1)
  }

  const ihdr = Buffer.allocUnsafe(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8 // bit depth
  ihdr[9] = 6 // RGBA
  ihdr[10] = 0 // compression
  ihdr[11] = 0 // filter
  ihdr[12] = 0 // interlace

  const idat = deflateSync(raw)
  return Buffer.concat([PNG_SIGNATURE, makeChunk('IHDR', ihdr), makeChunk('IDAT', idat), makeChunk('IEND', Buffer.alloc(0))])
}

/** Loads the packed symbol atlas PNG and extracts per-symbol RGBA textures on demand. */
export class SymbolArtAtlas {
  private readonly atlasPath: string
  private atlasPromise: Promise<RgbaImage> | null = null
  private readonly textureCache = new Map<number, string>()

  constructor(atlasPath: string) {
    this.atlasPath = atlasPath
  }

  async getTextureDataUrl(symbolId: number): Promise<string> {
    const cached = this.textureCache.get(symbolId)
    if (cached) {
      return cached
    }

    const cell = mapSymbolIdToAtlasCell(symbolId)
    if (!cell) {
      throw new Error(`Unsupported symbol texture index: ${symbolId}`)
    }

    const atlas = await this.loadAtlas()
    const expectedSize = CELLS_PER_ROW * CELL_SIZE
    if (atlas.width < expectedSize || atlas.height < expectedSize) {
      throw new Error(`Invalid symbol art atlas dimensions: ${atlas.width}x${atlas.height}`)
    }

    const cellPixels = new Uint8Array(CELL_SIZE * CELL_SIZE * 4)
    const startX = cell.x * CELL_SIZE
    const startY = cell.y * CELL_SIZE

    for (let y = 0; y < CELL_SIZE; y++) {
      for (let x = 0; x < CELL_SIZE; x++) {
        const srcIdx = ((startY + y) * atlas.width + (startX + x)) * 4
        const dstIdx = (y * CELL_SIZE + x) * 4

        if (cell.sheet === 3) {
          cellPixels[dstIdx] = atlas.data[srcIdx]
          cellPixels[dstIdx + 1] = atlas.data[srcIdx + 1]
          cellPixels[dstIdx + 2] = atlas.data[srcIdx + 2]
          cellPixels[dstIdx + 3] = atlas.data[srcIdx + 3]
        } else {
          // Sheets 0..2 store monochrome symbol alpha masks in R, G, or B channels.
          cellPixels[dstIdx] = 255
          cellPixels[dstIdx + 1] = 255
          cellPixels[dstIdx + 2] = 255
          cellPixels[dstIdx + 3] = atlas.data[srcIdx + cell.sheet]
        }
      }
    }

    const png = encodePngRgba(CELL_SIZE, CELL_SIZE, cellPixels)
    const dataUrl = `data:image/png;base64,${png.toString('base64')}`
    this.textureCache.set(symbolId, dataUrl)
    return dataUrl
  }

  private loadAtlas(): Promise<RgbaImage> {
    if (!this.atlasPromise) {
      this.atlasPromise = readFile(this.atlasPath).then(decodePngRgba)
    }
    return this.atlasPromise
  }
}

function paethPredictor(a: number, b: number, c: number): number {
  const p = a + b - c
  const pa = Math.abs(p - a)
  const pb = Math.abs(p - b)
  const pc = Math.abs(p - c)
  if (pa <= pb && pa <= pc) return a
  if (pb <= pc) return b
  return c
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    }
    table[n] = c >>> 0
  }
  return table
})()

function crc32(data: Buffer): number {
  let c = 0xffffffff
  for (let i = 0; i < data.length; i++) {
    c = CRC_TABLE[(c ^ data[i]) & 0xff] ^ (c >>> 8)
  }
  return (c ^ 0xffffffff) >>> 0
}

function makeChunk(type: string, data: Buffer): Buffer {
  const chunk = Buffer.allocUnsafe(12 + data.length)
  chunk.writeUInt32BE(data.length, 0)
  chunk.write(type, 4, 4, 'ascii')
  data.copy(chunk, 8)
  chunk.writeUInt32BE(crc32(chunk.subarray(4, 8 + data.length)), 8 + data.length)
  return chunk
}
