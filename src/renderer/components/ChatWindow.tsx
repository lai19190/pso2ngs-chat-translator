import { useRef, useEffect } from 'react'
import { AppMessage, AppUpdateInfo, ChatGroup, ChatMessage, StampMessage, SymbolArtMessage, SystemMessage } from '../../typings/types'
import parse, { DOMNode, Element, HTMLReactParserOptions, domToReact } from 'html-react-parser'
import { useTranslation } from 'react-i18next'

const chatColorMap = new Map<ChatGroup, string>([
  [ChatGroup.PUBLIC, '#FFFFFF'],
  [ChatGroup.PARTY, '#4CE4FF'],
  [ChatGroup.GUILD, '#FFA500'],
  [ChatGroup.REPLY, '#FF87CC'],
  [ChatGroup.GROUP, '#99E069']
])

export type ChatWindowProps = {
  messages?: AppMessage[]
  hovered: boolean
  transliterationFontClassName: string
  showTransliteration?: boolean
  showTimestamp?: boolean
  appUpdateInfo?: AppUpdateInfo | null
}

export default function ChatWindow({
  hovered,
  messages,
  transliterationFontClassName,
  showTransliteration,
  showTimestamp,
  appUpdateInfo
}: ChatWindowProps): React.ReactElement {
  const messagesEndRef = useRef<HTMLDivElement | null>(null)
  const chatWindowDivRef = useRef<HTMLDivElement | null>(null)
  const { t } = useTranslation()

  useEffect(() => {
    if (!hovered && chatWindowDivRef.current && messagesEndRef.current) {
      // set height to bottom to avoid long animation
      chatWindowDivRef.current.scrollTop = chatWindowDivRef.current.scrollHeight
      // scroll to bottom when there is new incoming message
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' })
    }
  }, [messages, hovered])

  return (
    <div
      ref={chatWindowDivRef}
      className="w-full flex-grow overflow-y-auto rounded-lg border border-blue-300/15 bg-slate-950/60 p-2 wrap-break-word [word-spacing:0.15rem]"
    >
      <div className="space-y-1.5">
        <div className="mb-1.5 border-b border-blue-300/15 pb-1.5 text-xs leading-snug text-slate-200">
          <div className="font-medium text-blue-100">{t('Messages.welcomeMessage')}</div>
          <div className="text-slate-300/90">
            {t('Messages.version')} {appUpdateInfo?.currentVersion} · Twitter:{' '}
            <a
              href="https://twitter.com/usami_pso2ngs"
              rel="noreferrer"
              target="_blank"
              className="text-blue-300 underline underline-offset-2 hover:text-blue-200"
            >
              @usami_pso2ngs
            </a>
          </div>
          {appUpdateInfo?.updateAvailable && (
            <div className="mt-1 rounded border border-amber-400/30 bg-amber-500/15 px-1.5 py-0.5 text-amber-200">
              {t('Messages.updateAvailable')}{' '}
              <a
                href="https://github.com/lai19190/pso2ngs-chat-translator/releases"
                rel="noreferrer"
                target="_blank"
                className="text-amber-100 underline underline-offset-2 hover:text-white"
              >
                GitHub Releases
              </a>
            </div>
          )}
        </div>
        {messages?.map(renderMessage)}
      </div>
      <div ref={messagesEndRef} />
    </div>
  )

  function isChatMessage(message: AppMessage): message is ChatMessage {
    return 'group' in message && 'message' in message
  }

  function isStampMessage(message: AppMessage): message is StampMessage {
    return 'type' in message && message.type === 'stamp'
  }

  function isSymbolArtMessage(message: AppMessage): message is SymbolArtMessage {
    return 'type' in message && message.type === 'symbol-art'
  }

  function isSystemMessage(message: AppMessage): message is SystemMessage {
    return !('group' in message)
  }

  function renderMessage(message: AppMessage): React.ReactElement {
    if (isChatMessage(message)) {
      return renderChatMessage(message)
    }
    if (isStampMessage(message)) {
      return renderStampMessage(message)
    }
    if (isSymbolArtMessage(message)) {
      return renderSymbolArtMessage(message)
    }
    if (isSystemMessage(message)) {
      return renderSystemMessage(message)
    }
    throw new Error('Unknown message type')
  }

  function getChatGroupColor(group: ChatGroup): string {
    return chatColorMap.get(group) ?? '#FFFFFF'
  }

  function renderMessageHeader(message: ChatMessage | StampMessage | SymbolArtMessage): React.ReactElement {
    const formattedTime = showTimestamp ? formatTimestamp(message.timestamp) : null
    const groupLabel = t(`ChatGroup.${message.group}`, { defaultValue: message.group })
    return (
      <span className="block text-[0.85em] font-medium opacity-80">
        {formattedTime && `[${formattedTime}] `}[{groupLabel}] [{message.name}]
      </span>
    )
  }

  function renderChatMessage(message: ChatMessage): React.ReactElement {
    return (
      <div key={message.id} style={{ color: getChatGroupColor(message.group) }} className="leading-snug whitespace-pre-wrap">
        {renderMessageHeader(message)}
        <span>{message.translation}</span>
        {showTransliteration && message.transliteration && (
          <div className={`mt-1 border-l-2 border-current/40 pl-2 leading-relaxed text-slate-200/85 ${transliterationFontClassName}`}>
            {parseTransliteration(message.transliteration)}
          </div>
        )}
      </div>
    )
  }

  function renderStampMessage(message: StampMessage): React.ReactElement {
    const stampDisplayName = message.translation ?? message.stampName
    return (
      <div key={message.id} style={{ color: getChatGroupColor(message.group) }} className="leading-snug whitespace-pre-wrap">
        {renderMessageHeader(message)}
        <span>
          {t('Messages.stamp', { id: message.stampId })}
          {stampDisplayName ? ` ${stampDisplayName}` : ''}
        </span>
      </div>
    )
  }

  function renderSymbolArtMessage(message: SymbolArtMessage): React.ReactElement {
    return (
      <div key={message.id} style={{ color: getChatGroupColor(message.group) }} className="leading-snug whitespace-pre-wrap">
        {renderMessageHeader(message)}
        {message.imageDataUrl ? (
          <div className="my-1.5 w-3/5 max-w-[320px] overflow-hidden rounded-md border border-white/15 bg-white p-1 shadow-sm">
            <img src={message.imageDataUrl} alt={t('Messages.symbolArt', { id: message.symbolArtId })} className="block h-auto w-full" />
          </div>
        ) : (
          <span>{t('Messages.symbolArt', { id: message.symbolArtId })}</span>
        )}
      </div>
    )
  }

  function formatTimestamp(timestamp: string): string {
    // Parse the timestamp and format it as [HH:MM]
    const date = new Date(timestamp)
    const hours = date.getHours().toString().padStart(2, '0')
    const minutes = date.getMinutes().toString().padStart(2, '0')
    return `${hours}:${minutes}`
  }

  function renderSystemMessage(systemMessage: SystemMessage): React.ReactElement {
    return (
      <div key={systemMessage.id} style={{ color: '#D0F0F0' }} className="leading-snug">
        <span className="font-medium opacity-85">[{t('ChatGroup.SYSTEM')}]</span> {t(systemMessage.message)}
        {systemMessage.error?.message && (
          <>
            <br />
            <span className="text-rose-300">{t(systemMessage.error.message)}</span>
          </>
        )}
      </div>
    )
  }

  function parseTransliteration(transliteration: string): string | React.ReactElement | React.ReactElement[] {
    const options: HTMLReactParserOptions = {
      replace: (domNode) => {
        if (!(domNode instanceof Element)) {
          return
        }
        const children = domToReact(domNode.children as DOMNode[], options)
        switch (domNode.name) {
          case 'rt':
            return <rt className="text-[0.68em] leading-none opacity-90">{children}</rt>
          case 'ruby':
            return <ruby>{children}</ruby>
          case 'rp':
            return <rp>{children}</rp>
          default:
            // Disallow arbitrary HTML tags from chat messages
            return <>{children}</>
        }
      }
    }
    return parse(transliteration, options)
  }
}
