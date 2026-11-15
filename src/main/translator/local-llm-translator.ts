import { ChatOpenAI } from '@langchain/openai'
import { Translator } from '../../typings/interface'
import { ChatMessage, Language, Settings } from '../../typings/types'
import { DEFAULT_REQUEST_TIMEOUT } from '../../typings/constants'

export class LocalLLMTranslator implements Translator {
  private sourceLanguage: Language
  private destinationLanguage: Language
  private baseURL: string
  private modelName: string
  private apiKey: string
  private modelOptions?: string

  constructor(settings: Settings) {
    this.sourceLanguage = settings.translation.sourceLanguage
    this.destinationLanguage = settings.translation.destinationLanguage
    const localLLMConfig = settings.translation.localLLM
    if (!localLLMConfig.apiEndpoint || !localLLMConfig.model) {
      throw new Error('Translator.LocalLLM.errorMissingConfig')
    }

    this.baseURL = localLLMConfig.apiEndpoint
    this.modelName = localLLMConfig.model
    this.apiKey = localLLMConfig.apiKey || 'not-needed'
    this.modelOptions = localLLMConfig.modelOptions?.trim() || undefined
  }

  private createModel(targetLanguage: Language): ChatOpenAI {
    const languageCode = this.buildTargetLanguageCode(targetLanguage)
    const modelOptions = this.modelOptions ? this.parseModelOptions(this.modelOptions.split('{{{language}}}').join(languageCode)) : {}
    return new ChatOpenAI({
      apiKey: this.apiKey,
      model: this.modelName,
      configuration: {
        baseURL: this.baseURL
      },
      ...modelOptions
    })
  }

  private buildTargetLanguageCode(language: Language): string {
    switch (language) {
      case Language.TraditionalChinese:
      case Language.SimplifiedChinese:
        return 'zh'
      default:
        return language
    }
  }

  private parseModelOptions(value: string): Record<string, unknown> {
    let parsed: unknown
    try {
      parsed = JSON.parse(value)
    } catch {
      throw new Error('OpenAI-compatible API model options must be a valid JSON object')
    }

    if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('OpenAI-compatible API model options must be a valid JSON object')
    }

    return parsed as Record<string, unknown>
  }

  private async invokeTranslation(messages: Array<{ role: 'system' | 'user'; content: string }>, targetLanguage: Language): Promise<string> {
    const model = this.createModel(targetLanguage)
    const response = await model.invoke(messages, {
      timeout: DEFAULT_REQUEST_TIMEOUT
    })

    return response.content as string
  }

  async translateToDestinationLanguage(chatMessage: ChatMessage): Promise<string> {
    return this.invokeTranslation([{ role: 'user', content: chatMessage.message }], this.destinationLanguage)
  }

  async translateToSourceLanguage(message: string): Promise<string> {
    return this.invokeTranslation([{ role: 'user', content: message }], this.sourceLanguage)
  }
}
