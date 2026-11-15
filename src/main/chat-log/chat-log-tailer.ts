import * as readline from 'readline'
import * as fs from 'fs'
import { ChatGroup, ChatMessage, GamePlatform, GameVersion, Settings, StampMessage } from '../../typings/types'
import { SanitizeChatMessage } from './chat-santizer'
import EventEmitter from 'events'
import { app } from 'electron'
import { CronJob } from 'cron'
import moment from 'moment'

export class ChatLogTailer extends EventEmitter<{ 'new-message': [chatMessage: ChatMessage | StampMessage] }> {
  private settings: Settings
  private logFilePath?: string
  private static chatRegex = /(?<datetime>.+)\t(?<id>.+)\t(?<group>.+)\t(?<playerID>.+)\t(?<playerName>.+)\t(?<message>.+)/
  private static stampRegex = /^\/(?:st|stamp) (\d+)\s*$/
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
    const chatLogName = `ChatLog${moment().utc().format('YYYYMMDD')}_00.txt`
    const logFilePath = `${documentsPath}/SEGA/${gamePlatformFolder}/${gameVersionFolder}/${chatLogName}`
    this.logFilePath = logFilePath
    // watch the file for changes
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

  static processChatLog(lines: string[]): (ChatMessage | StampMessage)[] {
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

    const processedMessages: (ChatMessage | StampMessage)[] = []
    for (const chatMessage of chatMessages) {
      chatMessage.message = SanitizeChatMessage(chatMessage.message)
      const stampMatch = chatMessage.message.match(this.stampRegex)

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
    if (this.logFilePath) {
      fs.unwatchFile(this.logFilePath)
    }
  }
}
