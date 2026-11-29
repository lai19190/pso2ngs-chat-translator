import React, { useState, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { Minus, Pause, Play, Settings, X } from 'lucide-react'
import { MainWindowContent } from '../../typings/types'
import { Button } from './ui/button'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from './ui/tooltip'

export type TitleBarProps = {
  content: MainWindowContent
  setContent: React.Dispatch<React.SetStateAction<MainWindowContent>>
  onSaveSettingToStore: () => void
}

type TitleBarAction = {
  key: string
  label: string
  icon: React.ReactNode
  onClick: () => void
}

export default function TitleBar({ content, setContent, onSaveSettingToStore }: TitleBarProps): React.ReactElement {
  const { t } = useTranslation()
  const [isPaused, setIsPaused] = useState<boolean>(false)

  useEffect(() => {
    ;(async (): Promise<void> => {
      const paused = await window.api.getIsPaused()
      setIsPaused(paused)
    })()
  }, [])

  const onClickPause = async (): Promise<void> => {
    const newPausedState = await window.api.toggleTranslation()
    setIsPaused(newPausedState)
  }

  const onClickSettings = (): void => {
    switch (content) {
      case MainWindowContent.TRANSLATION:
        setContent(MainWindowContent.SETTINGS)
        break
      case MainWindowContent.SETTINGS:
        // save settings to store when user is back from settings page
        onSaveSettingToStore()
        setContent(MainWindowContent.TRANSLATION)
        break
    }
  }

  const actions: TitleBarAction[] = [
    {
      key: 'pause',
      label: isPaused ? t('TitleBar.resumeTranslation') : t('TitleBar.pauseTranslation'),
      icon: isPaused ? <Play className="h-5 w-5" /> : <Pause className="h-5 w-5" />,
      onClick: onClickPause
    },
    {
      key: 'settings',
      label: t('TitleBar.settings'),
      icon: <Settings className="h-5 w-5" />,
      onClick: onClickSettings
    },
    {
      key: 'minimize',
      label: t('TitleBar.minimize'),
      icon: <Minus className="h-5 w-5" />,
      onClick: () => window.api.minimizeWindow()
    },
    {
      key: 'close',
      label: t('TitleBar.close'),
      icon: <X className="h-5 w-5" />,
      onClick: () => window.api.closeWindow()
    }
  ]

  return (
    <TooltipProvider delayDuration={300}>
      <div className="flex h-10 w-full flex-row items-center">
        {/* @ts-expect-error WebkitAppRegion is an Electron CSS property */}
        <div style={{ WebkitAppRegion: 'drag' }} className="h-full flex-grow" />
        {actions.map((action) => (
          <Tooltip key={action.key}>
            <TooltipTrigger asChild>
              <Button type="button" variant="ghost" size="icon" aria-label={action.label} onClick={action.onClick}>
                {action.icon}
              </Button>
            </TooltipTrigger>
            <TooltipContent>{action.label}</TooltipContent>
          </Tooltip>
        ))}
      </div>
    </TooltipProvider>
  )
}
