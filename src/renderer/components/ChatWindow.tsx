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
    <div ref={chatWindowDivRef} className="w-full flex-grow overflow-y-auto bg-gray-950/50 p-1 wrap-break-word [word-spacing:0.15rem]">
      <div>
        <span className="block pb-1 text-white">
          {t('Messages.welcomeMessage')}
          <br />
          {t('Messages.version')} {appUpdateInfo?.currentVersion}
          <br />
          {'Twitter: '}
          <a href="https://twitter.com/usami_pso2ngs" rel="noreferrer" target="_blank" className="underline">
            @usami_pso2ngs
          </a>
          {appUpdateInfo?.updateAvailable && (
            <>
              <br />
              {t('Messages.updateAvailable')}
              <br />
              <a href="https://github.com/lai19190/pso2ngs-chat-translator/releases" rel="noreferrer" target="_blank" className="underline">
                https://github.com/lai19190/pso2ngs-chat-translator/releases
              </a>
            </>
          )}
        </span>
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
      <>
        {formattedTime && `[${formattedTime}] `}[{groupLabel}] [{message.name}] <br />
      </>
    )
  }

  function renderChatMessage(message: ChatMessage): React.ReactElement {
    return (
      <span key={message.id} style={{ color: getChatGroupColor(message.group) }} className="block pb-1 whitespace-pre-wrap">
        {renderMessageHeader(message)}
        <span>{message.translation}</span>
        {showTransliteration && message.transliteration && (
          <>
            <br />
            <span className="border-b-1 border-solid">{parseTransliteration(message.transliteration)}</span>
          </>
        )}
      </span>
    )
  }

  function renderStampMessage(message: StampMessage): React.ReactElement {
    const stampDisplayName = message.translation ?? message.stampName
    return (
      <span key={message.id} style={{ color: getChatGroupColor(message.group) }} className="block pb-1 whitespace-pre-wrap">
        {renderMessageHeader(message)}
        <span>
          {t('Messages.stamp', { id: message.stampId })}
          {stampDisplayName ? ` ${stampDisplayName}` : ''}
        </span>
      </span>
    )
  }

  function renderSymbolArtMessage(message: SymbolArtMessage): React.ReactElement {
    return (
      <div key={message.id} style={{ color: getChatGroupColor(message.group) }} className="block pb-1 whitespace-pre-wrap">
        {renderMessageHeader(message)}
        {message.imageDataUrl ? (
          <div className="my-1 w-3/5 max-w-[320px] rounded bg-white p-1">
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
      <span key={systemMessage.id} style={{ color: '#D0F0F0' }} className="block pb-1">
        [{t('ChatGroup.SYSTEM')}] {t(systemMessage.message)} <br />
        {t(systemMessage.error?.message ?? '')}
      </span>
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
            return <rt className={`${transliterationFontClassName} pt-1`}>{children}</rt>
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
