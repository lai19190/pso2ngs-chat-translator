import { ElectronAPI } from '@electron-toolkit/preload'
import { AppMessage, AppUpdateInfo, Settings } from 'src/typings/types'

declare global {
  interface Window {
    electron: ElectronAPI
    api: {
      minimizeWindow: () => void
      closeWindow: () => void
      getSettings: () => Promise<Settings>
      setSettings: (settings: Settings) => void
      onNewMessage: (callback: (message: AppMessage) => void) => () => void
      translateInputMessage: (message: string) => Promise<string>
      checkUpdate: () => Promise<AppUpdateInfo>
      toggleTranslation: () => Promise<boolean>
      getIsPaused: () => Promise<boolean>
    }
  }
}
