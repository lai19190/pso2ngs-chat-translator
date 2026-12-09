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

  const actions: (TitleBarAction & { className?: string })[] = [
    {
      key: 'pause',
      label: isPaused ? t('TitleBar.resumeTranslation') : t('TitleBar.pauseTranslation'),
      icon: isPaused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />,
      onClick: onClickPause,
      className: isPaused
        ? 'border-amber-400/45 bg-amber-500/35 text-amber-100 hover:border-amber-300/60 hover:bg-amber-500/50 hover:text-white'
        : undefined
    },
    {
      key: 'settings',
      label: t('TitleBar.settings'),
      icon: <Settings className="h-4 w-4" />,
      onClick: onClickSettings,
      className:
        content === MainWindowContent.SETTINGS
          ? 'border-blue-400/55 bg-blue-500/40 text-white hover:border-blue-300/70 hover:bg-blue-500/55'
          : undefined
    },
    {
      key: 'minimize',
      label: t('TitleBar.minimize'),
      icon: <Minus className="h-4 w-4" />,
      onClick: () => window.api.minimizeWindow()
    },
    {
      key: 'close',
      label: t('TitleBar.close'),
      icon: <X className="h-4 w-4" />,
      onClick: () => window.api.closeWindow(),
      className: 'hover:border-red-400/50 hover:bg-red-500/45 hover:text-white'
    }
  ]

  return (
    <TooltipProvider delayDuration={300}>
      <div className="mb-1 flex h-9 w-full shrink-0 flex-row items-center gap-1 px-1 select-none">
        {/* @ts-expect-error WebkitAppRegion is an Electron CSS property */}
        <div style={{ WebkitAppRegion: 'drag' }} className="flex h-full flex-grow items-center">
          {isPaused && <span className="rounded bg-amber-500/25 px-1.5 py-0.5 text-[10px] leading-none font-semibold text-amber-200">PAUSED</span>}
        </div>
        {actions.map((action) => (
          <Tooltip key={action.key}>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className={`h-8 w-8 border border-blue-300/25 bg-slate-950/70 text-white hover:border-blue-300/45 hover:bg-slate-900/85 hover:text-white ${action.className ?? ''}`}
                aria-label={action.label}
                onClick={action.onClick}
              >
                {action.icon}
              </Button>
            </TooltipTrigger>
            <TooltipContent side="bottom" collisionPadding={8}>
              {action.label}
            </TooltipContent>
          </Tooltip>
        ))}
      </div>
    </TooltipProvider>
  )
}
