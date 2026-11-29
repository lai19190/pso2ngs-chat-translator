import { Rectangle } from 'electron'

export enum MainWindowContent {
  TRANSLATION = 'TRANSLATION',
  SETTINGS = 'SETTINGS'
}

export type ChatMessage = {
  id: string
  group: ChatGroup
  name: string
  message: string
  timestamp: string
  translation?: string
  transliteration?: string
}

export type StampMessage = {
  type: 'stamp'
  id: string
  group: ChatGroup
  name: string
  stampId: number
  stampName?: string
  translation?: string
  timestamp: string
}

export type SymbolArtMessage = {
  type: 'symbol-art'
  id: string
  group: ChatGroup
  name: string
  symbolArtId: string
  timestamp: string
  imageDataUrl?: string
}

export type SystemMessage = {
  id: string
  message: string
  error?: Error
}

export type AppMessage = ChatMessage | StampMessage | SymbolArtMessage | SystemMessage

export enum ChatGroup {
  PUBLIC = 'PUBLIC',
  PARTY = 'PARTY',
  GUILD = 'GUILD',
  REPLY = 'REPLY',
  GROUP = 'GROUP'
}

export type Settings = {
  general: {
    locale: Locale
    gameVersion: GameVersion
    gamePlatform: GamePlatform
    fontSize: fontSize
    showChatWindowOnly: boolean
    showTimestamp: boolean
  }
  translation: {
    translator: TranslatorType
    sourceLanguage: Language
    destinationLanguage: Language
    showTransliteration: boolean
    transliterationType: TransliterationType
    openAI: {
      model?: string
      apiKey?: string
    }
    gemini: {
      model?: string
      apiKey?: string
    }
    localLLM: {
      apiEndpoint?: string
      model?: string
      apiKey?: string
      modelOptions?: string
    }
    xai: {
      model?: string
      apiKey?: string
    }
    deepl: {
      apiKey?: string
    }
  }
  window: Partial<Rectangle>
}

export enum GameVersion {
  PSO2NGS = 'PSO2NGS',
  PSO2 = 'PSO2'
}

export enum GamePlatform {
  JP = 'JP',
  GLOBAL_STEAM = 'Steam',
  GLOBAL_EPIC = 'Epic Games Store',
  GLOBAL_MICROSOFT = 'Microsoft Store'
}

export enum TransliterationType {
  Okurigana = 'okurigana',
  Furigana = 'furigana'
}

export enum fontSize {
  Small = 'Small',
  Medium = 'Medium',
  Large = 'Large'
}

export enum Locale {
  English = 'en',
  Japanese = 'ja',
  Chinese = 'zh-TW'
}

export enum Language {
  English = 'en',
  Japanese = 'ja',
  TraditionalChinese = 'zh-TW',
  SimplifiedChinese = 'zh-CN',
  Spanish = 'es',
  Portuguese = 'pt',
  Korean = 'ko',
  French = 'fr',
  German = 'de',
  Italian = 'it',
  Russian = 'ru',
  Indonesian = 'id',
  Tagalog = 'tl'
}

export const LanguageNames: Record<Language, string> = {
  [Language.English]: 'English',
  [Language.Japanese]: 'Japanese',
  [Language.TraditionalChinese]: 'Traditional Chinese',
  [Language.SimplifiedChinese]: 'Simplified Chinese',
  [Language.Spanish]: 'Spanish',
  [Language.Portuguese]: 'Portuguese',
  [Language.Korean]: 'Korean',
  [Language.French]: 'French',
  [Language.German]: 'German',
  [Language.Italian]: 'Italian',
  [Language.Russian]: 'Russian',
  [Language.Indonesian]: 'Indonesian',
  [Language.Tagalog]: 'Tagalog'
}

export enum TranslatorType {
  GoogleTranslate = 'GoogleTranslate',
  DeepL = 'DeepL',
  OpenAI = 'OpenAI',
  Gemini = 'Gemini',
  XAI = 'XAI',
  LocalLLM = 'LocalLLM'
}

export type TranslatorUserMessageInput = {
  speakerName: string
  message: string
  group: ChatGroup
  targetLanguage: string
}

export type TranslatorUserReplyMessageInput = {
  message: string
  targetLanguage: string
}

export type AppUpdateInfo = {
  currentVersion: string
  updateAvailable: boolean
}
