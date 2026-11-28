import * as fs from 'fs'
import * as os from 'os'
import * as path from 'path'
import moment from 'moment'
import { app } from 'electron'
import { ChatMessage, GamePlatform, GameVersion, Settings } from '../../typings/types'
import { ChatLogTailer } from './chat-log-tailer'

jest.mock('electron', () => ({
  app: {
    getPath: jest.fn()
  }
}))

describe('Chat Log Tailer', () => {
  test('multi-line messages', async () => {
    const chatMessages = ChatLogTailer.processChatLog([
      `2025-04-25T00:39:00	189	PUBLIC	14219799	TEST1	"/a Test`,
      `Multiple Line Message1"`,
      `2025-04-25T00:41:00	191	PARTY	13182309	TEST2	"Test Message2"`,
      `2025-04-25T00:59:00	192	GUILD	11032520	TEST3	Test Message3`,
      `2025-04-25T01:00:00	193	PUBLIC	14219793	TEST4	"/a Test`,
      `Message4"`,
      `2025-04-25T01:01:00	194	PUBLIC	14219794	TEST5	/la PRpose11 rha lsign`
    ])
    expect(chatMessages).toMatchSnapshot()
  })

  test('spaces and special characters', async () => {
    const chatMessages = ChatLogTailer.processChatLog([
      `2026-01-07T21:56:12	636	GUILD	14219853	TEST1	"/toge /ci2 /mla banzai  彡⌒ ミ `,
      `(´･ω･｀) 禿は動じない "`,
      `2026-01-07T21:56:14	637	GUILD	14219853	TEST1	"/toge /ci2 /mla banzai    ⌒ `,
      `(´;ω;｀)　毛が失くなった・・"`
    ])
    expect(chatMessages).toMatchSnapshot()
  })

  test('stamp messages', async () => {
    const chatMessages = ChatLogTailer.processChatLog([
      `2026-01-07T21:56:12\t636\tPUBLIC\t14219853\tTEST1\t/stamp 553`,
      `2026-01-07T21:56:13\t637\tPUBLIC\t14219853\tTEST1\t/st 554`
    ])

    expect(chatMessages).toHaveLength(2)
    expect(chatMessages[0]).toMatchObject({
      type: 'stamp',
      group: 'PUBLIC',
      name: 'TEST1',
      stampId: 553
    })
    expect(chatMessages[1]).toMatchObject({
      type: 'stamp',
      group: 'PUBLIC',
      name: 'TEST1',
      stampId: 554
    })
  })

  test('maps CHANNEL in symbol art log to GROUP', async () => {
    const chatMessages = ChatLogTailer.processChatLog([
      `2026-11-28T10:28:44\t33\tCHANNEL\t13182309\tUsami\t1502057609d2621f9169164c84fa5343`
    ])

    expect(chatMessages).toHaveLength(1)
    expect(chatMessages[0]).toMatchObject({
      type: 'symbol-art',
      group: 'GROUP',
      name: 'Usami',
      symbolArtId: '1502057609d2621f9169164c84fa5343'
    })
  })

  test('こんばんは', async () => {
    const chatMessages = ChatLogTailer.processChatLog([
      `2026-01-04T17:42:16	60	GUILD	15405714	Test1	"/t ━┓┃　　　┃━╋ Ⅱ┃　　　╋`,
      `　　┣┓　　┃┏╋ 　┣┓　　╋━┓`,
      `━━┃┗━  ┃┗┛ 　┃┗━  ┃　┛"`
    ])
    expect(chatMessages).toMatchSnapshot()
  })

  test('tails newly created utf16le log file and handles partial writes', async () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'chat-tailer-test-'))
    const logDir = path.join(tempDir, 'SEGA', 'PHANTASYSTARONLINE2_NA_STEAM', 'log_ngs')
    fs.mkdirSync(logDir, { recursive: true })
    ;(app.getPath as jest.Mock).mockReturnValue(tempDir)

    const settings = {
      general: {
        gamePlatform: GamePlatform.GLOBAL_STEAM,
        gameVersion: GameVersion.PSO2NGS
      }
    } as unknown as Settings

    const tailer = new ChatLogTailer(settings)
    const received: ChatMessage[] = []
    tailer.on('new-message', (msg) => {
      received.push(msg as ChatMessage)
    })

    try {
      tailer.startTailing()

      const today = moment().utc().format('YYYYMMDD')
      const [chatLogFileName] = ChatLogTailer.getChatLogFileNames(today)
      const logFilePath = path.join(logDir, chatLogFileName)

      // Create file with UTF-16LE BOM and a trailing message starting with a quote
      const firstLine = `\uFEFF2026-01-07T21:56:12\t636\tPUBLIC\t14219853\tTEST1\t"hello\r\n`
      fs.writeFileSync(logFilePath, Buffer.from(firstLine, 'utf16le'))

      await waitFor(() => expect(received).toHaveLength(1))
      expect(received[0]).toMatchObject({
        id: 'chat-message-636',
        name: 'TEST1',
        message: '"hello',
        timestamp: '2026-01-07T21:56:12'
      })

      // Simulate a partial line (no newline yet) followed by the rest of the line
      const part1 = `2026-01-07T21:56:13\t637\tPARTY\t14219853\tTEST2\tpartial `
      const part2 = `message\r\n`
      fs.appendFileSync(logFilePath, Buffer.from(part1, 'utf16le'))
      await new Promise((resolve) => setTimeout(resolve, 100))
      expect(received).toHaveLength(1)

      fs.appendFileSync(logFilePath, Buffer.from(part2, 'utf16le'))
      await waitFor(() => expect(received).toHaveLength(2))
      expect(received[1]).toMatchObject({
        id: 'chat-message-637',
        name: 'TEST2',
        message: 'partial message'
      })
    } finally {
      tailer.stopTailing()
      fs.rmSync(tempDir, { recursive: true, force: true })
    }
  })
})

async function waitFor(assertion: () => void, timeoutMs = 3000): Promise<void> {
  const start = Date.now()
  while (true) {
    try {
      assertion()
      return
    } catch (error) {
      if (Date.now() - start >= timeoutMs) {
        throw error
      }
      await new Promise((resolve) => setTimeout(resolve, 25))
    }
  }
}
