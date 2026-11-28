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
  private logDirectory = ''
  private targetFileNames = new Map<string, string>()
  private fileOffsets = new Map<string, number>()
  private readingFiles = new Set<string>()
  private pendingReads = new Set<string>()
  private watcher?: fs.FSWatcher
  private directoryPollTimer?: NodeJS.Timeout
  private filePollTimer?: NodeJS.Timeout
  private isTailing = false
  private static chatRegex = /(?<datetime>.+)\t(?<id>.+)\t(?<group>.+)\t(?<playerID>.+)\t(?<playerName>.+)\t(?<message>.+)/
  private static stampRegex = /^\/(?:st|stamp) (\d+)\s*$/
  private static symbolArtRegex = /^[\da-f]{32}$/i
  // restart the tailing job every day at 00:00 UTC
  private restartCronJob = new CronJob(
    '0 0 0 * * *', // every 00:00 UTC
    () => {
      void this.rolloverToCurrentDay()
    },
    null,
    false,
    'UTC'
  )

  constructor(settings: Settings) {
    super()
    this.settings = settings
  }

  startTailing(): void {
    this.stopTailing()
    this.isTailing = true

    const documentsPath = app.getPath('documents')
    const gamePlatformFolder = this.getGamePlatformFolder(this.settings)
    const gameVersionFolder = this.getGameVersionFolder(this.settings)
    this.logDirectory = join(documentsPath, 'SEGA', gamePlatformFolder, gameVersionFolder)

    this.updateTargetFiles(true)
    this.startWatchingDirectory()
    // Windows NTFS defers ReadDirectoryChangesW directory notifications while a process keeps the log file handle open,
    // so periodically stat the active target files to pick up appended writes immediately.
    this.filePollTimer = setInterval(() => {
      if (!this.isTailing) {
        return
      }
      for (const matchedName of this.targetFileNames.values()) {
        void this.scheduleRead(join(this.logDirectory, matchedName))
      }
    }, 500)
    this.restartCronJob.start()
  }

  private updateTargetFiles(skipExistingContent: boolean): void {
    const logFileNames = ChatLogTailer.getChatLogFileNames(moment().utc().format('YYYYMMDD'))
    this.targetFileNames.clear()

    for (const fileName of logFileNames) {
      this.targetFileNames.set(fileName.toLowerCase(), fileName)
      const filePath = join(this.logDirectory, fileName)
      if (!this.fileOffsets.has(filePath)) {
        if (skipExistingContent && fs.existsSync(filePath)) {
          try {
            this.fileOffsets.set(filePath, fs.statSync(filePath).size)
          } catch {
            this.fileOffsets.set(filePath, 0)
          }
        } else {
          this.fileOffsets.set(filePath, 0)
        }
      }
    }
  }

  private async rolloverToCurrentDay(): Promise<void> {
    if (!this.isTailing) {
      return
    }

    // Flush any remaining lines from the previous day's files before switching targets
    const previousFilePaths = Array.from(this.targetFileNames.values(), (fileName) => join(this.logDirectory, fileName))
    await Promise.all(previousFilePaths.map((filePath) => this.scheduleRead(filePath)))

    if (!this.isTailing) {
      return
    }

    this.updateTargetFiles(false)
    for (const fileName of this.targetFileNames.values()) {
      void this.scheduleRead(join(this.logDirectory, fileName))
    }
  }

  private startWatchingDirectory(): void {
    if (!this.isTailing) {
      return
    }

    if (!fs.existsSync(this.logDirectory)) {
      this.directoryPollTimer = setTimeout(() => {
        this.directoryPollTimer = undefined
        this.startWatchingDirectory()
      }, 2000)
      return
    }

    this.watcher = fs.watch(this.logDirectory, (_eventType, filename) => {
      if (!this.isTailing) {
        return
      }

      if (typeof filename === 'string') {
        const matchedName = this.targetFileNames.get(filename.toLowerCase())
        if (matchedName) {
          void this.scheduleRead(join(this.logDirectory, matchedName))
        }
      } else {
        for (const matchedName of this.targetFileNames.values()) {
          void this.scheduleRead(join(this.logDirectory, matchedName))
        }
      }
    })

    this.watcher.on('error', () => {
      this.watcher?.close()
      this.watcher = undefined
      if (this.isTailing) {
        this.directoryPollTimer = setTimeout(() => {
          this.directoryPollTimer = undefined
          this.startWatchingDirectory()
        }, 2000)
      }
    })
  }

  private async scheduleRead(filePath: string): Promise<void> {
    if (this.readingFiles.has(filePath)) {
      this.pendingReads.add(filePath)
      return
    }

    this.readingFiles.add(filePath)
    try {
      do {
        this.pendingReads.delete(filePath)
        await this.readNewBytes(filePath)
      } while (this.isTailing && this.pendingReads.has(filePath))
    } finally {
      this.readingFiles.delete(filePath)
      this.pendingReads.delete(filePath)
    }
  }

  private async readNewBytes(filePath: string): Promise<void> {
    let stats: fs.Stats
    try {
      stats = await fs.promises.stat(filePath)
    } catch {
      return
    }

    let offset = this.fileOffsets.get(filePath) ?? 0
    if (stats.size < offset) {
      offset = 0
      this.fileOffsets.set(filePath, 0)
    }

    const availableBytes = stats.size - offset
    const bytesToRead = availableBytes - (availableBytes % 2)
    if (bytesToRead <= 0) {
      return
    }

    const buffer = Buffer.allocUnsafe(bytesToRead)
    let bytesRead = 0
    const handle = await fs.promises.open(filePath, 'r')
    try {
      const result = await handle.read(buffer, 0, bytesToRead, offset)
      bytesRead = result.bytesRead
    } finally {
      await handle.close()
    }

    const evenBytesRead = bytesRead - (bytesRead % 2)
    if (evenBytesRead <= 0) {
      return
    }

    const text = buffer.subarray(0, evenBytesRead).toString('utf16le')
    const lastNewlineIndex = text.lastIndexOf('\n')
    if (lastNewlineIndex === -1) {
      return
    }

    const completeText = text.slice(0, lastNewlineIndex + 1)
    this.fileOffsets.set(filePath, offset + Buffer.byteLength(completeText, 'utf16le'))

    const lines = completeText.replace(/\r\n/g, '\n').split('\n')
    lines.pop()
    if (lines.length > 0) {
      lines[0] = lines[0].replace(/^\uFEFF/, '')
    }

    const chatMessages = ChatLogTailer.processChatLog(lines)
    for (const chatMessage of chatMessages) {
      this.emit('new-message', chatMessage)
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

        const normalizedGroup = group === 'CHANNEL' ? ChatGroup.GROUP : group
        const chatMessage: ChatMessage = {
          id: `chat-message-${id}`,
          group: ChatGroup[normalizedGroup as keyof typeof ChatGroup] ?? (normalizedGroup as ChatGroup),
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

    if (currentMultiLineMessage) {
      chatMessages.push(currentMultiLineMessage)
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
    this.isTailing = false
    this.restartCronJob.stop()
    if (this.directoryPollTimer) {
      clearTimeout(this.directoryPollTimer)
      this.directoryPollTimer = undefined
    }
    if (this.filePollTimer) {
      clearInterval(this.filePollTimer)
      this.filePollTimer = undefined
    }
    this.watcher?.close()
    this.watcher = undefined
    this.targetFileNames.clear()
    this.fileOffsets.clear()
    this.pendingReads.clear()
  }
}
