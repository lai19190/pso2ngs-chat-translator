import { eld } from 'eld/large'
import { ChatMessage, Language, Settings, StampMessage, SymbolArtMessage, TranslatorType, SystemMessage } from '../typings/types'
import { ChatLogTailer } from './chat-log/chat-log-tailer'
import { app, BrowserWindow } from 'electron'
import { Translator } from '../typings/interface'
import { kuroshiro, SetupKuroshiro } from './translator/kuroshiro'
import { GoogleTranslator } from './translator/google-translator'
import { LangChainTranslator } from './translator/langchain-translator'
import { LocalLLMTranslator } from './translator/local-llm-translator'
import { DeepLTranslator } from './translator/deepl-translator'
import PQueue from 'p-queue'
import { DEFAULT_REQUEST_TIMEOUT } from '../typings/constants'
import { SymbolArtRenderer } from './symbol-art/symbol-art-renderer'
import { AppDataService } from './app-data/app-data-service'
import { join } from 'path'

function isStampMessage(message: ChatMessage | StampMessage | SymbolArtMessage): message is StampMessage {
  return 'type' in message && message.type === 'stamp'
}

function isSymbolArtMessage(message: ChatMessage | StampMessage | SymbolArtMessage): message is SymbolArtMessage {
  return 'type' in message && message.type === 'symbol-art'
}

export class ChatServiceController {
  private mainWindow: BrowserWindow

  private settings: Settings
  private chatLogTailer?: ChatLogTailer
  private translator?: Translator
  private symbolArtRenderer = new SymbolArtRenderer()
  private appDataService: AppDataService

  private chatHistory: ChatMessage[] = []
  private stampTranslationCache = new Map<string, string>()
  private systemMessageCount = 0
  private queue = new PQueue({ concurrency: 1, timeout: DEFAULT_REQUEST_TIMEOUT })
  private isPaused = false
  private kuroshiroReady: Promise<void>
  private isKuroshiroReady = false

  constructor(mainWindow: BrowserWindow, settings: Settings, appDataService: AppDataService = new AppDataService()) {
    this.mainWindow = mainWindow
    this.appDataService = appDataService
    this.kuroshiroReady = SetupKuroshiro()
      .then(() => {
        this.isKuroshiroReady = true
      })
      .catch((error) => {
        console.error('Failed to initialize Kuroshiro:', error)
      })
    void this.appDataService.refresh()

    this.settings = settings
    try {
      const { chatLogTailer, translator } = this.start(settings)
      this.chatLogTailer = chatLogTailer
      this.translator = translator
    } catch {
      // Error notification is already sent by start()
    }
  }

  start(settings: Settings): {
    chatLogTailer: ChatLogTailer
    translator: Translator
  } {
    try {
      const chatLogTailer = new ChatLogTailer(settings)
      chatLogTailer.on('new-message', async (chatMessage: ChatMessage | StampMessage | SymbolArtMessage) => {
        try {
          await this.queue.add(() => this.notifyNewChatMessage(chatMessage))
        } catch (error) {
          const errorMessage = isSymbolArtMessage(chatMessage) ? 'Messages.errorRenderingSymbolArt' : 'Messages.errorTranslating'
          this.notifyNewSystemMessage(errorMessage, error as Error)
        }
      })
      let translator: Translator
      switch (settings.translation.translator) {
        case TranslatorType.Gemini:
        case TranslatorType.OpenAI:
        case TranslatorType.XAI:
          translator = new LangChainTranslator(settings, this.chatHistory)
          break
        case TranslatorType.LocalLLM:
          translator = new LocalLLMTranslator(settings)
          break
        case TranslatorType.GoogleTranslate:
          translator = new GoogleTranslator(settings)
          break
        case TranslatorType.DeepL:
          translator = new DeepLTranslator(settings)
          break
        default:
          throw new Error(`Unknown translator type: ${settings.translation.translator}`)
      }
      chatLogTailer.startTailing()
      this.notifyNewSystemMessage('Messages.systemInitialized')
      return {
        chatLogTailer: chatLogTailer,
        translator: translator
      }
    } catch (error) {
      this.notifyNewSystemMessage('Messages.errorInitializing', error as Error)
      throw new Error('Failed to start ChatServiceController' + (error instanceof Error ? ': ' + error.message : ''))
    }
  }

  stop(): void {
    this.chatLogTailer?.stopTailing()
  }

  restart(settings: Settings): void {
    this.stop()
    this.settings = settings
    this.stampTranslationCache.clear()
    try {
      const { chatLogTailer, translator } = this.start(settings)
      this.chatLogTailer = chatLogTailer
      this.translator = translator
    } catch {
      this.chatLogTailer = undefined
      this.translator = undefined
    }
  }

  async notifyNewChatMessage(message: ChatMessage | StampMessage | SymbolArtMessage): Promise<void> {
    // Skip translation if paused
    if (this.isPaused) {
      return
    }

    try {
      if (isStampMessage(message)) {
        const targetLanguage = this.settings.translation.destinationLanguage
        const stampInfo = this.appDataService.getStampInfo(message.stampId, targetLanguage)
        if (stampInfo) {
          message.stampName = stampInfo.name
          message.translation = await this.translateStampName(message, stampInfo.name, stampInfo.language)
        }
        this.sendToRenderer('new-message', message)
        return
      }

      if (isSymbolArtMessage(message)) {
        try {
          const platformFolder = this.chatLogTailer?.getGamePlatformFolder(this.settings)
          if (!platformFolder) {
            return
          }
          const cacheDirectory = join(app.getPath('documents'), 'SEGA', platformFolder, 'symbolarts', 'cache')
          message.imageDataUrl = await this.symbolArtRenderer.render(message.symbolArtId, cacheDirectory)
        } catch (error) {
          const isMissingCacheFile = typeof error === 'object' && error !== null && 'code' in error && error.code === 'ENOENT'
          if (!isMissingCacheFile) {
            await this.notifyNewSystemMessage('Messages.errorRenderingSymbolArt', error instanceof Error ? error : new Error(String(error)))
          }
        }
        this.sendToRenderer('new-message', message)
        return
      }

      const chatMessage = message
      const detectedLanguageResult = eld.detect(chatMessage.message)
      let translatedChatMessage = chatMessage.message
      // Only translate if the detected language is different from the user's selected destination language
      // or if the detection is not reliable
      // handle zh-CN and zh-TW cases for Chinese
      if (!detectedLanguageResult.isReliable() || !this.settings.translation.destinationLanguage.startsWith(detectedLanguageResult.language)) {
        if (!this.translator) {
          throw new Error('Translator not initialized')
        }
        translatedChatMessage = await this.translator.translateToDestinationLanguage(chatMessage)
      }
      chatMessage.translation = translatedChatMessage

      if (this.settings.translation.showTransliteration) {
        if (detectedLanguageResult.language === 'ja') {
          await this.kuroshiroReady
          if (this.isKuroshiroReady) {
            // add transliteration to the message
            const transliteration = await kuroshiro.convert(chatMessage.message, {
              mode: this.settings.translation.transliterationType,
              to: 'hiragana'
            })
            chatMessage.transliteration = transliteration
          } else {
            chatMessage.transliteration = chatMessage.message
          }
        } else {
          // display the original message
          chatMessage.transliteration = chatMessage.message
        }
      }

      this.sendToRenderer('new-message', chatMessage)

      // store the chat message in history, limit to 10 messages
      this.chatHistory.push(chatMessage)
      if (this.chatHistory.length > 10) {
        this.chatHistory.shift()
      }
    } catch (error) {
      this.notifyNewSystemMessage('Messages.errorTranslating', error as Error)
    }
  }

  async notifyNewSystemMessage(message: string, error?: Error): Promise<void> {
    const systemMessage: SystemMessage = {
      id: `system-message-${this.systemMessageCount}`,
      message,
      error
    }
    this.sendToRenderer('new-message', systemMessage)
    this.systemMessageCount++
  }

  private sendToRenderer(channel: string, payload: unknown): void {
    if (!this.mainWindow.isDestroyed() && !this.mainWindow.webContents.isDestroyed()) {
      this.mainWindow.webContents.send(channel, payload)
    }
  }

  async translateInputMessage(message: string): Promise<string> {
    if (!this.translator) {
      throw new Error(`Translator not initialized`)
    }
    return this.translator.translateToSourceLanguage(message)
  }

  togglePause(): boolean {
    this.isPaused = !this.isPaused
    return this.isPaused
  }

  getIsPaused(): boolean {
    return this.isPaused
  }

  private async translateStampName(message: StampMessage, stampName: string, sourceLanguage: Language.Japanese | Language.English): Promise<string> {
    const targetLanguage = this.settings.translation.destinationLanguage
    if (targetLanguage === sourceLanguage) {
      return stampName
    }

    const cacheKey = `${targetLanguage}:${message.stampId}:${stampName}`
    const cached = this.stampTranslationCache.get(cacheKey)
    if (cached) {
      return cached
    }

    const stMatch = sourceLanguage === Language.Japanese ? stampName.match(/^St「([\s\S]*)」$/) : stampName.match(/^STP:\s*([\s\S]*)$/)
    const textToTranslate = stMatch ? stMatch[1] : stampName
    if (!textToTranslate) {
      return stampName
    }

    try {
      if (!this.translator) {
        throw new Error('Translator not initialized')
      }
      const translatedText = await this.translator.translateToDestinationLanguage({
        id: message.id,
        group: message.group,
        name: message.name,
        message: textToTranslate,
        timestamp: message.timestamp
      })
      const result = stMatch ? (sourceLanguage === Language.Japanese ? `「${translatedText}」` : `STP: ${translatedText}`) : translatedText
      this.stampTranslationCache.set(cacheKey, result)
      return result
    } catch (error) {
      console.error('Failed to translate stamp name:', error)
      return stampName
    }
  }
}
