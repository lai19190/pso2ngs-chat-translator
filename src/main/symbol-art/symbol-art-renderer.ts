import { app } from 'electron'
import { readFile } from 'fs/promises'
import { dirname, join, resolve } from 'path'
import SymbolArt from 'symbol-art-parser'
import { SUPPORTED_ATLAS_SYMBOL_IDS, SymbolArtAtlas } from './symbol-art-atlas'
import { createSymbolArtSvg, filterToSupportedSymbolTextures, SymbolArtDocument } from './symbol-art-svg'

export class SymbolArtRenderer {
  private readonly assetsDirectory: string | null
  private readonly atlas: SymbolArtAtlas | null
  private readonly renderedArts = new Map<string, string>()

  constructor(options?: { assetsDirectory?: string; atlasPath?: string }) {
    const customAssetsDirectory = options?.assetsDirectory ?? process.env.PSO2_SYMBOL_ART_ASSETS_PATH
    if (customAssetsDirectory) {
      this.assetsDirectory = resolve(customAssetsDirectory)
      this.atlas = null
    } else {
      const atlasPath = options?.atlasPath ?? join(app.getAppPath(), 'resources', 'symbol-art', 'atlas.png')
      this.assetsDirectory = null
      this.atlas = new SymbolArtAtlas(resolve(atlasPath))
    }
  }

  async render(symbolArtId: string, cacheDirectory: string): Promise<string> {
    if (!/^[\da-f]{32}$/i.test(symbolArtId)) {
      throw new Error(`Invalid symbol art ID: ${symbolArtId}`)
    }

    const cacheKey = join(resolve(cacheDirectory), symbolArtId.toLowerCase())
    const cachedImage = this.renderedArts.get(cacheKey)
    if (cachedImage) {
      return cachedImage
    }

    const symbolArtPath = join(resolve(cacheDirectory), `sa${symbolArtId.toLowerCase()}.sar`)
    const fileData = await readFile(symbolArtPath)
    const parser = new SymbolArt()
    parser.data = Uint8Array.from(fileData).buffer
    const art = parser.json as SymbolArtDocument
    if (!Array.isArray(art.layers) || art.layers.length === 0) {
      throw new Error(`Symbol art contains no layers: ${symbolArtPath}`)
    }

    const supportedTextureIds = await this.getSupportedTextureIds()
    const supportedArt = filterToSupportedSymbolTextures(art, supportedTextureIds)
    if (!supportedArt.layers.some((layer) => layer.isVisible)) {
      throw new Error(`Symbol art has no visible layers with supported textures: ${symbolArtPath}`)
    }

    const textureIds = new Set(supportedArt.layers.filter((layer) => layer.isVisible).map((layer) => layer.symbol))
    const textures = new Map<number, string>()
    await Promise.all(
      Array.from(textureIds, async (textureId) => {
        if (!Number.isSafeInteger(textureId) || textureId < 0 || textureId > 1023) {
          throw new Error(`Invalid symbol texture index: ${textureId}`)
        }
        textures.set(textureId, await this.loadTextureDataUrl(textureId))
      })
    )

    const svg = createSymbolArtSvg(supportedArt, textures)
    const imageDataUrl = `data:image/svg+xml;base64,${Buffer.from(svg, 'utf8').toString('base64')}`
    this.renderedArts.set(cacheKey, imageDataUrl)
    if (this.renderedArts.size > 20) {
      const oldestKey = this.renderedArts.keys().next().value
      if (oldestKey) {
        this.renderedArts.delete(oldestKey)
      }
    }
    return imageDataUrl
  }

  private async getSupportedTextureIds(): Promise<ReadonlySet<number>> {
    if (!this.assetsDirectory) {
      return SUPPORTED_ATLAS_SYMBOL_IDS
    }

    const assetCatalogPath = join(dirname(this.assetsDirectory), 'assetCatalog.json')
    const assetCatalog: unknown = JSON.parse(await readFile(assetCatalogPath, 'utf8'))
    if (!Array.isArray(assetCatalog) || !assetCatalog.every((assetPath) => typeof assetPath === 'string')) {
      throw new Error(`Invalid symbol art asset catalog: ${assetCatalogPath}`)
    }

    const supportedTextureIds = new Set<number>()
    for (const assetPath of assetCatalog) {
      const match = assetPath.match(/^assets\/(\d+)\.png$/)
      if (!match) {
        throw new Error(`Invalid symbol art asset path in catalog: ${assetPath}`)
      }
      const textureId = Number(match[1]) - 1
      if (!Number.isSafeInteger(textureId) || textureId < 0 || textureId > 1023) {
        throw new Error(`Invalid symbol art texture index in catalog: ${assetPath}`)
      }
      supportedTextureIds.add(textureId)
    }
    return supportedTextureIds
  }

  private async loadTextureDataUrl(textureId: number): Promise<string> {
    if (this.atlas) {
      return this.atlas.getTextureDataUrl(textureId)
    }
    const texturePath = join(this.assetsDirectory!, `${textureId + 1}.png`)
    const textureData = await readFile(texturePath)
    return `data:image/png;base64,${textureData.toString('base64')}`
  }
}
