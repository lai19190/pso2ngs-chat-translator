import ChatWindow from './components/ChatWindow'
import InputWindow from './components/InputWindow'
import TitleBar from './components/TitleBar'
import { useState, useEffect, useRef, Activity } from 'react'
import { AppMessage, MainWindowContent, Settings, fontSize, AppUpdateInfo } from '../typings/types'
import SettingsPage from './components/SettingsPage'
import i18next from 'i18next'

export default function App(): React.ReactElement {
  const [content, setContent] = useState<MainWindowContent>(MainWindowContent.TRANSLATION)
  const [hovered, setHovered] = useState<boolean>(false)
  const [messages, setMessages] = useState<AppMessage[]>()
  const [settings, setSettings] = useState<Settings>()
  const [appUpdateInfo, setAppUpdateInfo] = useState<AppUpdateInfo | null>(null)

  const { systemFontClassName, transliterationFontClassName } = getFontSize(settings)

  const hoveredTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    return () => {
      if (hoveredTimeoutRef.current) {
        clearTimeout(hoveredTimeoutRef.current)
      }
    }
  }, [])

  // fetch settings from store at start
  useEffect(() => {
    ;(async (): Promise<void> => {
      const settings = await window.api.getSettings()
      setSettings(settings)
    })()
  }, [])

  // watch for language change
  useEffect(() => {
    if (settings) {
      i18next.changeLanguage(settings.general.locale)
    }
  }, [settings])

  // check app update
  useEffect(() => {
    ;(async (): Promise<void> => {
      setAppUpdateInfo(await window.api.checkUpdate())
    })()
  }, [])

  // receive new chat message
  useEffect(() => {
    const cleanup = window.api.onNewMessage((message: AppMessage) => {
      setMessages((prev) => {
        const newMessages = [...(prev ?? []), message]
        // limit array size to 100 for performance
        if (newMessages.length > 100) {
          newMessages.shift()
        }
        return newMessages
      })
    })
    return cleanup
  }, [])

  if (!settings) {
    return (
      <div className="font-ngs flex h-screen w-screen items-center justify-center rounded-xl border border-blue-300/20 bg-gradient-to-b from-blue-500/30 to-blue-600/20 p-1 text-sm text-blue-100/80 shadow-2xl">
        Loading...
      </div>
    )
  }

  const onTranslationWindow = content === MainWindowContent.TRANSLATION
  const onSettingsWindow = content === MainWindowContent.SETTINGS
  const showTitleBar = hovered || onSettingsWindow
  const showAllWindows = hovered || !settings.general.showChatWindowOnly

  return (
    <div
      className={`font-ngs flex h-screen w-screen flex-col overflow-hidden rounded-xl border border-blue-300/20 bg-gradient-to-b from-blue-500/30 to-blue-600/20 p-1 shadow-2xl ${systemFontClassName}`}
      // tracking JP IME Composition State, avoid unexpcted unhovering
      onCompositionStart={onHovered}
      onCompositionUpdate={onHovered}
      onMouseOver={onHovered}
      onMouseLeave={onUnhovered}
    >
      <Activity mode={showTitleBar ? 'visible' : 'hidden'}>
        <TitleBar content={content} setContent={setContent} onSaveSettingToStore={onSaveSettingToStore} />
      </Activity>
      <Activity mode={onTranslationWindow ? 'visible' : 'hidden'}>
        <ChatWindow
          messages={messages}
          hovered={hovered}
          transliterationFontClassName={transliterationFontClassName}
          showTransliteration={settings.translation.showTransliteration}
          showTimestamp={settings.general.showTimestamp}
          appUpdateInfo={appUpdateInfo}
        />
        <Activity mode={showAllWindows ? 'visible' : 'hidden'}>
          <InputWindow />
        </Activity>
      </Activity>
      <Activity mode={onSettingsWindow ? 'visible' : 'hidden'}>
        <SettingsPage settings={settings} setSettings={setSettings} />
      </Activity>
    </div>
  )

  function onHovered(): void {
    setHovered(true)
    if (hoveredTimeoutRef.current) {
      clearTimeout(hoveredTimeoutRef.current)
      hoveredTimeoutRef.current = null
    }
  }

  function onUnhovered(): void {
    if (hoveredTimeoutRef.current) {
      clearTimeout(hoveredTimeoutRef.current)
    }
    hoveredTimeoutRef.current = setTimeout(() => {
      hoveredTimeoutRef.current = null
      setHovered(false)
    }, 1000)
  }

  function onSaveSettingToStore(): void {
    if (settings) {
      window.api.setSettings(settings)
    }
  }

  function getFontSize(settings: Settings | undefined): {
    systemFontClassName: string
    transliterationFontClassName: string
  } {
    let systemFontClassName: string
    let transliterationFontClassName: string
    switch (settings?.general.fontSize) {
      case fontSize.Small:
        systemFontClassName = 'text-sm'
        transliterationFontClassName = 'text-xs'
        break
      case fontSize.Medium:
        systemFontClassName = 'text-base'
        transliterationFontClassName = 'text-sm'
        break
      case fontSize.Large:
        systemFontClassName = 'text-lg'
        transliterationFontClassName = 'text-base'
        break
      default:
        systemFontClassName = 'text-base'
        transliterationFontClassName = 'text-sm'
        break
    }
    return { systemFontClassName, transliterationFontClassName }
  }
}
