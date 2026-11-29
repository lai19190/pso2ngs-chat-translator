import { Language } from '../../typings/types'
import { AppDataService, isNewerVersion } from './app-data-service'

describe('AppDataService', () => {
  const originalFetch = global.fetch

  afterEach(() => {
    global.fetch = originalFetch
    jest.restoreAllMocks()
  })

  test('returns bundled version and stamp info by language', () => {
    const service = new AppDataService({
      version: '1.1.10',
      stamps: {
        ja: { '1': '初期登録1', '966': 'St「ゼフェット：お前たちに任せる」', '999': 'St「日本限定」' },
        en: { '1': 'STP: Ash - Hello!', '966': 'STP: Zephetto - The Rest Is Up to You' }
      }
    })

    expect(service.getLatestVersion()).toBe('1.1.10')
    expect(service.getStampInfo(1, Language.English)).toEqual({ name: 'STP: Ash - Hello!', language: Language.English })
    expect(service.getStampInfo(966, Language.English)).toEqual({
      name: 'STP: Zephetto - The Rest Is Up to You',
      language: Language.English
    })
    expect(service.getStampInfo(999, Language.English)).toEqual({ name: 'St「日本限定」', language: Language.Japanese })
    expect(service.getStampInfo(966, Language.Japanese)).toEqual({
      name: 'St「ゼフェット：お前たちに任せる」',
      language: Language.Japanese
    })
    expect(service.getStampInfo(966, Language.TraditionalChinese)).toEqual({
      name: 'St「ゼフェット：お前たちに任せる」',
      language: Language.Japanese
    })
    expect(service.getStampInfo(999999, Language.English)).toBeUndefined()
  })

  test('uses bundled app-data.json by default', () => {
    const service = new AppDataService()
    expect(service.getLatestVersion()).toBeTruthy()
    expect(service.getStampInfo(1, Language.Japanese)).toEqual({ name: '初期登録1', language: Language.Japanese })
    expect(service.getStampInfo(1, Language.English)).toEqual({ name: 'STP: Ash - Hello!', language: Language.English })
    expect(service.getStampInfo(966, Language.English)).toEqual({
      name: 'STP: Zephetto - The Rest Is Up to You',
      language: Language.English
    })
  })

  test('refresh updates version and stamp lists in a single fetch even when called concurrently', async () => {
    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        version: '1.2.0',
        stamps: {
          ja: { '999': 'St「テスト：新しいスタンプ」' },
          en: { '999': 'STP: Test - New Stamp' }
        }
      })
    })
    global.fetch = fetchMock as unknown as typeof fetch

    const service = new AppDataService({
      version: '1.1.10',
      stamps: { ja: { '1': '初期登録1' }, en: { '1': 'STP: Ash - Hello!' } }
    })
    const [first, second] = await Promise.all([
      service.refresh('https://example.com/app-data.json'),
      service.refresh('https://example.com/app-data.json')
    ])

    expect(first).toBe(true)
    expect(second).toBe(true)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(service.getLatestVersion()).toBe('1.2.0')
    expect(service.getStampInfo(999, Language.English)).toEqual({ name: 'STP: Test - New Stamp', language: Language.English })
  })

  test('refresh keeps fallback data when fetch fails or returns invalid data', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {})
    global.fetch = jest.fn().mockRejectedValue(new Error('Network error')) as unknown as typeof fetch

    const service = new AppDataService({
      version: '1.1.10',
      stamps: { ja: { '1': '初期登録1' }, en: { '1': 'STP: Ash - Hello!' } }
    })
    const updated = await service.refresh('https://example.com/app-data.json')

    expect(updated).toBe(false)
    expect(service.getLatestVersion()).toBe('1.1.10')
    expect(service.getStampInfo(1, Language.English)).toEqual({ name: 'STP: Ash - Hello!', language: Language.English })

    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ version: '1.2.0', stamps: { ja: { invalidKey: 'bad' }, en: {} } })
    }) as unknown as typeof fetch

    const invalidUpdated = await service.refresh('https://example.com/app-data.json')
    expect(invalidUpdated).toBe(false)
    expect(service.getLatestVersion()).toBe('1.1.10')
    expect(service.getStampInfo(1, Language.English)).toEqual({ name: 'STP: Ash - Hello!', language: Language.English })
  })

  test('isNewerVersion compares semantic versions numerically', () => {
    expect(isNewerVersion('1.1.9', '1.1.10')).toBe(false)
    expect(isNewerVersion('1.1.10', '1.1.10')).toBe(false)
    expect(isNewerVersion('1.1.11', '1.1.10')).toBe(true)
    expect(isNewerVersion('1.2.0', '1.1.10')).toBe(true)
    expect(isNewerVersion('2.0.0', '1.9.9')).toBe(true)
    expect(isNewerVersion('v1.2.0', '1.1.10')).toBe(true)
    expect(isNewerVersion('1.2.0', '1.2.0-beta.1')).toBe(true)
    expect(isNewerVersion('1.2.0-beta.1', '1.2.0')).toBe(false)
  })
})
