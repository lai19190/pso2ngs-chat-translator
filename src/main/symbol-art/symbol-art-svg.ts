export type SymbolArtPoint = { x: number; y: number }

export type SymbolArtLayer = {
  symbol: number
  isVisible: boolean
  position: {
    topLeft: SymbolArtPoint
    topRight: SymbolArtPoint
    bottomLeft: SymbolArtPoint
    bottomRight: SymbolArtPoint
  }
  a: number
  r: number
  g: number
  b: number
}

export type SymbolArtDocument = {
  size: { width: number; height: number }
  layers: SymbolArtLayer[]
}

// 6-bit SAR color channel lookup table (0..63 -> 0..255).
const COLOR_MAP = [
  0, 1, 3, 4, 5, 7, 8, 10, 12, 14, 16, 18, 20, 22, 24, 27, 29, 32, 35, 38, 41, 44, 47, 50, 53, 56, 60, 63, 67, 71, 75, 79, 83, 87, 91, 95, 100, 104,
  109, 114, 118, 123, 128, 133, 138, 144, 149, 155, 160, 166, 171, 177, 183, 189, 195, 202, 208, 214, 221, 227, 234, 241, 248, 255
]

// 3-bit SAR alpha lookup table (0..7 -> 0..1).
const OPACITY_MAP = [0x0a / 255, 0x1b / 255, 0x32 / 255, 0x4f / 255, 0x72 / 255, 0x9b / 255, 0xca / 255, 0xff / 255]

/** Filters layers to those whose symbol IDs are present in the supported texture set. */
export function filterToSupportedSymbolTextures(art: SymbolArtDocument, supportedTextureIds: ReadonlySet<number>): SymbolArtDocument {
  return {
    ...art,
    layers: art.layers.filter((layer) => supportedTextureIds.has(layer.symbol))
  }
}

/** Renders a parsed Symbol Art document into an SVG string using per-symbol texture data URLs. */
export function createSymbolArtSvg(art: SymbolArtDocument, textures: ReadonlyMap<number, string>): string {
  const isAllianceFlag = art.size.width === 64
  const width = isAllianceFlag ? 31 : 191
  const height = isAllianceFlag ? 31 : 95
  const left = (254 - width) / 2
  const top = (254 - height) / 2

  const textureDefinitions: string[] = []
  const definitions: string[] = []
  const definedTextureIds = new Set<number>()
  const renderedLayers: string[] = []

  // SAR stores layers top-to-bottom; render in reverse so layer 0 is drawn last (on top).
  const layersBackToFront = art.layers.slice().reverse()
  layersBackToFront.forEach((layer, index) => {
    if (!layer.isVisible) {
      return
    }

    const texture = textures.get(layer.symbol)
    if (!texture) {
      throw new Error(`Missing symbol texture ${layer.symbol + 1}.png`)
    }

    if (!definedTextureIds.has(layer.symbol)) {
      textureDefinitions.push(
        `<image id="symbol-texture-${layer.symbol}" href="${texture}" x="0" y="0" width="64" height="64" preserveAspectRatio="none"/>`
      )
      definedTextureIds.add(layer.symbol)
    }

    const a = toPoint(layer.position.topLeft, left, top)
    const b = toPoint(layer.position.topRight, left, top)
    const c = toPoint(layer.position.bottomRight, left, top)
    const d = toPoint(layer.position.bottomLeft, left, top)

    const filterId = `symbol-tint-${index}`
    const red = getMappedColor(layer.r)
    const green = getMappedColor(layer.g)
    const blue = getMappedColor(layer.b)
    const opacity = getMappedOpacity(layer.a)

    definitions.push(
      `<filter id="${filterId}" x="0%" y="0%" width="100%" height="100%" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="${red} 0 0 0 0 0 ${green} 0 0 0 0 0 ${blue} 0 0 0 0 0 1 0"/></filter>`
    )

    const firstTransform = matrix((b.x - a.x) / 64, (b.y - a.y) / 64, (c.x - b.x) / 64, (c.y - b.y) / 64, a.x, a.y)
    const image = `<use href="#symbol-texture-${layer.symbol}"/>`

    if (isAffineQuad(a, b, c, d)) {
      // Parallelograms map cleanly with a single affine matrix, avoiding triangle-seam anti-aliasing artifacts.
      renderedLayers.push(`<g opacity="${opacity}" filter="url(#${filterId})"><g transform="${firstTransform}">${image}</g></g>`)
      return
    }

    const firstClipId = `symbol-clip-a-${index}`
    const secondClipId = `symbol-clip-b-${index}`
    const [aOverlap, cOverlap] = offsetEdgeTowardPoint(a, c, d, 0.35)
    definitions.push(
      `<clipPath id="${firstClipId}" clipPathUnits="userSpaceOnUse"><path d="M${aOverlap.x} ${aOverlap.y}L${b.x} ${b.y}L${cOverlap.x} ${cOverlap.y}Z"/></clipPath>`,
      `<clipPath id="${secondClipId}" clipPathUnits="userSpaceOnUse"><path d="M${a.x} ${a.y}L${c.x} ${c.y}L${d.x} ${d.y}Z"/></clipPath>`
    )

    // Split non-affine quad (a, b, c, d) into two triangles (a-b-c and a-c-d) with affine transforms from 64x64 texture.
    const secondTransform = matrix((c.x - d.x) / 64, (c.y - d.y) / 64, (d.x - a.x) / 64, (d.y - a.y) / 64, a.x, a.y)
    renderedLayers.push(
      `<g opacity="${opacity}" filter="url(#${filterId})"><g clip-path="url(#${firstClipId})"><g transform="${firstTransform}">${image}</g></g><g clip-path="url(#${secondClipId})"><g transform="${secondTransform}">${image}</g></g></g>`
    )
  })

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><defs>${textureDefinitions.join('')}${definitions.join('')}</defs>${renderedLayers.join('')}</svg>`
}

function isAffineQuad(a: SymbolArtPoint, b: SymbolArtPoint, c: SymbolArtPoint, d: SymbolArtPoint): boolean {
  return Math.abs(b.x - a.x - (c.x - d.x)) < 1e-3 && Math.abs(b.y - a.y - (c.y - d.y)) < 1e-3
}

function offsetEdgeTowardPoint(p1: SymbolArtPoint, p2: SymbolArtPoint, target: SymbolArtPoint, distance: number): [SymbolArtPoint, SymbolArtPoint] {
  const dx = p2.x - p1.x
  const dy = p2.y - p1.y
  const len = Math.hypot(dx, dy)
  if (len === 0) {
    return [p1, p2]
  }
  let nx = -dy / len
  let ny = dx / len
  if (nx * (target.x - p1.x) + ny * (target.y - p1.y) < 0) {
    nx = -nx
    ny = -ny
  }
  return [
    { x: p1.x + nx * distance, y: p1.y + ny * distance },
    { x: p2.x + nx * distance, y: p2.y + ny * distance }
  ]
}

function toPoint(point: SymbolArtPoint, left: number, top: number): SymbolArtPoint {
  if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) {
    throw new Error('Invalid symbol art coordinates')
  }
  return { x: point.x - left, y: point.y - top }
}

function matrix(a: number, b: number, c: number, d: number, e: number, f: number): string {
  return `matrix(${a} ${b} ${c} ${d} ${e} ${f})`
}

function getMappedColor(value: number): string {
  const mappedColor = COLOR_MAP[value]
  if (mappedColor === undefined) {
    throw new Error(`Invalid symbol art color value: ${value}`)
  }
  return (mappedColor / 255).toString()
}

function getMappedOpacity(value: number): string {
  const opacity = OPACITY_MAP[value]
  if (opacity === undefined) {
    throw new Error(`Invalid symbol art opacity value: ${value}`)
  }
  return opacity.toString()
}
