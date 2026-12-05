import { join } from 'path'
import { decodePngRgba, encodePngRgba, mapSymbolIdToAtlasCell, SUPPORTED_ATLAS_SYMBOL_IDS, SymbolArtAtlas } from './symbol-art-atlas'
import { createSymbolArtSvg, filterToSupportedSymbolTextures, SymbolArtDocument } from './symbol-art-svg'

describe('Symbol Art Atlas & SVG', () => {
  test('mapSymbolIdToAtlasCell maps symbol ranges to expected sheets and coordinates', () => {
    expect(mapSymbolIdToAtlasCell(0)).toEqual({ sheet: 0, x: 0, y: 0 })
    expect(mapSymbolIdToAtlasCell(240)).toEqual({ sheet: 1, x: 0, y: 0 })
    expect(mapSymbolIdToAtlasCell(480)).toEqual({ sheet: 2, x: 0, y: 0 })
    expect(mapSymbolIdToAtlasCell(720)).toEqual({ sheet: 3, x: 0, y: 12 })
    expect(mapSymbolIdToAtlasCell(9999)).toBeUndefined()
    expect(SUPPORTED_ATLAS_SYMBOL_IDS.has(0)).toBe(true)
    expect(SUPPORTED_ATLAS_SYMBOL_IDS.has(301)).toBe(true)
    expect(SUPPORTED_ATLAS_SYMBOL_IDS.has(369)).toBe(true)
    expect(SUPPORTED_ATLAS_SYMBOL_IDS.has(383)).toBe(true)
    expect(SUPPORTED_ATLAS_SYMBOL_IDS.has(463)).toBe(true)
    expect(SUPPORTED_ATLAS_SYMBOL_IDS.has(543)).toBe(true)
    expect(SUPPORTED_ATLAS_SYMBOL_IDS.has(623)).toBe(true)
    expect(SUPPORTED_ATLAS_SYMBOL_IDS.has(753)).toBe(true)
    expect(SUPPORTED_ATLAS_SYMBOL_IDS.has(767)).toBe(true)
  })

  test('encodePngRgba and decodePngRgba round-trip pixel data', () => {
    const pixels = new Uint8Array([255, 0, 0, 255, 0, 255, 0, 128, 0, 0, 255, 64, 255, 255, 255, 0])
    const png = encodePngRgba(2, 2, pixels)
    const decoded = decodePngRgba(png)
    expect(decoded.width).toBe(2)
    expect(decoded.height).toBe(2)
    expect(Array.from(decoded.data)).toEqual(Array.from(pixels))
  })

  test('SymbolArtAtlas extracts valid 64x64 PNG data URLs from bundled atlas.png', async () => {
    const atlas = new SymbolArtAtlas(join(process.cwd(), 'resources', 'symbol-art', 'atlas.png'))
    const monoDataUrl = await atlas.getTextureDataUrl(0)
    const colorDataUrl = await atlas.getTextureDataUrl(720)

    expect(monoDataUrl.startsWith('data:image/png;base64,')).toBe(true)
    expect(colorDataUrl.startsWith('data:image/png;base64,')).toBe(true)

    const monoDecoded = decodePngRgba(Buffer.from(monoDataUrl.replace('data:image/png;base64,', ''), 'base64'))
    expect(monoDecoded.width).toBe(64)
    expect(monoDecoded.height).toBe(64)

    const line369DataUrl = await atlas.getTextureDataUrl(369)
    const line369Decoded = decodePngRgba(Buffer.from(line369DataUrl.replace('data:image/png;base64,', ''), 'base64'))
    expect(line369Decoded.data.some((value, index) => index % 4 === 3 && value > 0)).toBe(true)
  })

  test('filterToSupportedSymbolTextures filters out unsupported symbols', () => {
    const doc: SymbolArtDocument = {
      size: { width: 193, height: 128 },
      layers: [
        {
          symbol: 0,
          isVisible: true,
          position: { topLeft: { x: 40, y: 80 }, topRight: { x: 80, y: 80 }, bottomLeft: { x: 40, y: 120 }, bottomRight: { x: 80, y: 120 } },
          a: 7,
          r: 63,
          g: 0,
          b: 0
        },
        {
          symbol: 999,
          isVisible: true,
          position: { topLeft: { x: 40, y: 80 }, topRight: { x: 80, y: 80 }, bottomLeft: { x: 40, y: 120 }, bottomRight: { x: 80, y: 120 } },
          a: 7,
          r: 63,
          g: 0,
          b: 0
        }
      ]
    }

    const filtered = filterToSupportedSymbolTextures(doc, SUPPORTED_ATLAS_SYMBOL_IDS)
    expect(filtered.layers).toHaveLength(1)
    expect(filtered.layers[0].symbol).toBe(0)
  })

  test('createSymbolArtSvg renders visible layers back-to-front with correct dimensions', () => {
    const doc: SymbolArtDocument = {
      size: { width: 193, height: 128 },
      layers: [
        {
          symbol: 0,
          isVisible: true,
          position: {
            topLeft: { x: 31.5, y: 79.5 },
            topRight: { x: 131.5, y: 79.5 },
            bottomLeft: { x: 31.5, y: 174.5 },
            bottomRight: { x: 131.5, y: 174.5 }
          },
          a: 7,
          r: 63,
          g: 0,
          b: 0
        },
        {
          symbol: 0,
          isVisible: true,
          position: {
            topLeft: { x: 40, y: 80 },
            topRight: { x: 90, y: 80 },
            bottomLeft: { x: 31.5, y: 174.5 },
            bottomRight: { x: 131.5, y: 174.5 }
          },
          a: 7,
          r: 63,
          g: 0,
          b: 0
        },
        {
          symbol: 240,
          isVisible: false,
          position: { topLeft: { x: 0, y: 0 }, topRight: { x: 10, y: 0 }, bottomLeft: { x: 0, y: 10 }, bottomRight: { x: 10, y: 10 } },
          a: 7,
          r: 0,
          g: 63,
          b: 0
        }
      ]
    }

    const textures = new Map<number, string>([[0, 'data:image/png;base64,AAAA']])
    const svg = createSymbolArtSvg(doc, textures)
    expect(svg).toContain('viewBox="0 0 191 95"')
    expect(svg).toContain('<image id="symbol-texture-0"')
    expect(svg).not.toContain('symbol-texture-240')
    expect(svg).toContain('opacity="1"')
    expect(svg).not.toContain('symbol-clip-a-2')
    expect(svg).toContain('symbol-clip-a-1')

    const flagSvg = createSymbolArtSvg({ ...doc, size: { width: 64, height: 64 } }, textures)
    expect(flagSvg).toContain('viewBox="0 0 31 31"')
  })
})
