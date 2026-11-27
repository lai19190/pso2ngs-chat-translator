import * as readline from 'readline'
import * as fs from 'fs'
import { ChatGroup, ChatMessage, GamePlatform, GameVersion, Settings, StampMessage, SymbolArtMessage } from '../../typings/types'
import { SanitizeChatMessage } from './chat-santizer'
import EventEmitter from 'events'
import { app } from 'electron'
import { CronJob } from 'cron'
import moment from 'moment'
import { join } from 'path'

export class ChatLogTailer extends EventEmitter<{ 'new-message': [chatMessage: ChatMessage | StampMessage | SymbolArtMessage] }> {
  private settings: Settings
  private logFilePaths: string[] = []
  private static chatRegex = /(?<datetime>.+)\t(?<id>.+)\t(?<group>.+)\t(?<playerID>.+)\t(?<playerName>.+)\t(?<message>.+)/
  private static stampRegex = /^\/(?:st|stamp) (\d+)\s*$/
  private static symbolArtRegex = /^[\da-f]{32}$/i
  // restart the tailing job every day at 00:00 UTC
  private restartCronJob = new CronJob(
    '0 0 0 * * *', // every 00:00 UTC
    () => {
      this.stopTailing()
      this.startTailing()
    },
    null,
    true,
    'UTC'
  )

  constructor(settings: Settings) {
    super()
    this.settings = settings
  }

  startTailing(): void {
    const documentsPath = app.getPath('documents')
    const gamePlatformFolder = this.getGamePlatformFolder(this.settings)
    const gameVersionFolder = this.getGameVersionFolder(this.settings)
    const logDirectory = join(documentsPath, 'SEGA', gamePlatformFolder, gameVersionFolder)
    const logFileNames = ChatLogTailer.getChatLogFileNames(moment().utc().format('YYYYMMDD'))
    this.logFilePaths = logFileNames.map((fileName) => join(logDirectory, fileName))

    for (const logFilePath of this.logFilePaths) {
      fs.watchFile(logFilePath, { interval: 500 }, async (curr, prev) => {
        if (curr.size > prev.size) {
          const stream = fs.createReadStream(logFilePath, { encoding: 'utf16le', start: prev.size, end: curr.size })
          const rl = readline.createInterface({
            input: stream,
            crlfDelay: Infinity
          })
          const lines: string[] = []
          for await (const line of rl) {
            lines.push(line)
          }
          const chatMessages = await ChatLogTailer.processChatLog(lines)
          for (const chatMessage of chatMessages) {
            this.emit('new-message', chatMessage)
          }
        }
      })
    }
  }

  static getChatLogFileNames(date: string): string[] {
    return [`ChatLog${date}_00.txt`, `SymbolChatLog${date}_00.txt`]
  }

  static processChatLog(lines: string[]): (ChatMessage | StampMessage | SymbolArtMessage)[] {
    const chatMessages: ChatMessage[] = []
    let currentMultiLineMessage: ChatMessage | undefined

    for (const line of lines) {
      const match = line.match(this.chatRegex)

      if (match?.groups) {
        const { datetime, id, group, playerName, message } = match.groups

        if (currentMultiLineMessage) {
          // Previous line wasn't actually a multi-line start, push it now
          chatMessages.push(currentMultiLineMessage)
          currentMultiLineMessage = undefined
        }

        const chatMessage: ChatMessage = {
          id: `chat-message-${id}`,
          group: ChatGroup[group as keyof typeof ChatGroup],
          name: playerName,
          message: message,
          timestamp: datetime
        }

        if (message.startsWith('"')) {
          currentMultiLineMessage = chatMessage
        } else {
          chatMessages.push(chatMessage)
        }
      } else if (currentMultiLineMessage) {
        // This is a continuation of a multi-line message
        currentMultiLineMessage.message += `\n${line}`

        if (line.endsWith('"')) {
          // End of multi-line message; strip outer quotes
          currentMultiLineMessage.message = currentMultiLineMessage.message.slice(1, -1)
          chatMessages.push(currentMultiLineMessage)
          currentMultiLineMessage = undefined
        }
      }
    }

    const processedMessages: (ChatMessage | StampMessage | SymbolArtMessage)[] = []
    for (const chatMessage of chatMessages) {
      chatMessage.message = SanitizeChatMessage(chatMessage.message)
      const stampMatch = chatMessage.message.match(this.stampRegex)
      const symbolArtMatch = chatMessage.message.match(this.symbolArtRegex)

      if (stampMatch) {
        const stampMessage: StampMessage = {
          type: 'stamp',
          id: chatMessage.id,
          group: chatMessage.group,
          name: chatMessage.name,
          stampId: Number(stampMatch[1]),
          timestamp: chatMessage.timestamp
        }
        processedMessages.push(stampMessage)
      } else if (symbolArtMatch) {
        const symbolArtMessage: SymbolArtMessage = {
          type: 'symbol-art',
          id: chatMessage.id,
          group: chatMessage.group,
          name: chatMessage.name,
          symbolArtId: symbolArtMatch[0].toLowerCase(),
          timestamp: chatMessage.timestamp
        }
        processedMessages.push(symbolArtMessage)
      } else if (chatMessage.message !== '') {
        processedMessages.push(chatMessage)
      }
    }

    return processedMessages
  }

  getGamePlatformFolder(settings: Settings): string {
    switch (settings.general.gamePlatform) {
      case GamePlatform.JP:
        return 'PHANTASYSTARONLINE2'
      case GamePlatform.GLOBAL_STEAM:
        return 'PHANTASYSTARONLINE2_NA_STEAM'
      case GamePlatform.GLOBAL_EPIC:
        return 'PHANTASYSTARONLINE2_NA_EPICGAMES'
      case GamePlatform.GLOBAL_MICROSOFT:
        return 'PHANTASYSTARONLINE2_NA'
      default:
        throw new Error(`Unsupported game platform: ${settings.general.gamePlatform}`)
    }
  }

  getGameVersionFolder(settings: Settings): string {
    switch (settings.general.gameVersion) {
      case GameVersion.PSO2NGS:
        return 'log_ngs'
      case GameVersion.PSO2:
        return 'log'
      default:
        throw new Error(`Unsupported game version: ${settings.general.gameVersion}`)
    }
  }

  // Stop tailing the log file
  stopTailing(): void {
    for (const logFilePath of this.logFilePaths) {
      fs.unwatchFile(logFilePath)
    }
    this.logFilePaths = []
  }
}
