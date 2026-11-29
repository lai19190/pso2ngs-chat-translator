import { useForm, UseFormRegister } from 'react-hook-form'
import { Tab, TabList, TabPanel, Tabs } from 'react-tabs'
import { fontSize, GamePlatform, GameVersion, Language, Locale, Settings, TranslatorType, TransliterationType } from '../../typings/types'
import { useEffect, ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import * as Tooltip from '@radix-ui/react-tooltip'
import { CircleHelp } from 'lucide-react'

export type SettingsPageProps = {
  settings: Settings
  setSettings: React.Dispatch<React.SetStateAction<Settings | undefined>>
}

// Reusable row component
function SettingsRow({ children }: { children: ReactNode }): React.ReactElement {
  return <div className="m-1 flex p-1">{children}</div>
}

// Reusable column component
function SettingsColumn({ children }: { children: ReactNode }): React.ReactElement {
  return <div className="m-1 p-1">{children}</div>
}

// Reusable section subtitle component
function SettingsSubtitle({ children }: { children: ReactNode }): React.ReactElement {
  return <div className="border-b">{children}</div>
}

// Reusable toggle switch component
function ToggleSwitch({
  defaultChecked,
  register
}: {
  defaultChecked?: boolean
  register: ReturnType<UseFormRegister<Settings>>
}): React.ReactElement {
  return (
    <label className="inline-flex cursor-pointer items-center">
      <input type="checkbox" className="peer sr-only" defaultChecked={defaultChecked} {...register} />
      <div className="peer relative h-6 w-11 rounded-full bg-gray-200 peer-checked:bg-blue-600 peer-focus:ring-4 peer-focus:ring-blue-300 peer-focus:outline-none after:absolute after:start-[2px] after:top-[2px] after:h-5 after:w-5 after:rounded-full after:border after:border-gray-300 after:bg-white after:transition-all after:content-[''] peer-checked:after:translate-x-full peer-checked:after:border-white rtl:peer-checked:after:-translate-x-full dark:border-gray-600 dark:bg-gray-700 dark:peer-checked:bg-blue-600 dark:peer-focus:ring-blue-800"></div>
    </label>
  )
}

// OpenAI Settings Section
function OpenAISettings({ register }: { register: UseFormRegister<Settings> }): React.ReactElement {
  const { t } = useTranslation()
  const openAIModelIDs = ['gpt-5-nano', 'gpt-5-mini', 'gpt-4.1-nano', 'gpt-4.1-mini']

  return (
    <>
      <SettingsSubtitle>{t('Translator.OpenAI.name')}</SettingsSubtitle>
      <SettingsColumn>
        <label>{t('Translator.OpenAI.model')}</label>
        <input className="w-full rounded border px-1" list="openAI-model" {...register('translation.openAI.model')} />
        <datalist id="openAI-model">
          {openAIModelIDs.map((model) => (
            <option key={model} value={model}>
              {model}
            </option>
          ))}
        </datalist>
      </SettingsColumn>
      <SettingsColumn>
        <label>{t('Translator.OpenAI.apiKey')}</label>
        <input className="w-full rounded border px-1" {...register('translation.openAI.apiKey')} />
      </SettingsColumn>
    </>
  )
}

// Gemini Settings Section
function GeminiSettings({ register }: { register: UseFormRegister<Settings> }): React.ReactElement {
  const { t } = useTranslation()
  const geminiModelIDs = ['gemini-2.5-flash-lite']

  return (
    <>
      <SettingsSubtitle>{t('Translator.Gemini.name')}</SettingsSubtitle>
      <SettingsColumn>
        <label>{t('Translator.Gemini.model')}</label>
        <input className="w-full rounded border px-1" list="gemini-model" {...register('translation.gemini.model')} />
        <datalist id="gemini-model">
          {geminiModelIDs.map((model) => (
            <option key={model} value={model}>
              {model}
            </option>
          ))}
        </datalist>
      </SettingsColumn>
      <SettingsColumn>
        <label>{t('Translator.Gemini.apiKey')}</label>
        <input className="w-full rounded border px-1" {...register('translation.gemini.apiKey')} />
      </SettingsColumn>
    </>
  )
}

// OpenAI-compatible API settings section
function OpenAICompatibleAPISettings({ register, settings }: { register: UseFormRegister<Settings>; settings: Settings }): React.ReactElement {
  const { t } = useTranslation()

  return (
    <>
      <SettingsSubtitle>{t('Translator.LocalLLM.name')}</SettingsSubtitle>
      <SettingsColumn>
        <label>{t('Translator.LocalLLM.apiEndpoint')}</label>
        <input
          className="w-full rounded border px-1"
          placeholder="https://your-provider.example/v1"
          {...register('translation.localLLM.apiEndpoint')}
        />
      </SettingsColumn>
      <SettingsColumn>
        <label>{t('Translator.LocalLLM.model')}</label>
        <input className="w-full rounded border px-1" {...register('translation.localLLM.model')} />
      </SettingsColumn>
      <SettingsColumn>
        <label>{t('Translator.LocalLLM.apiKey')}</label>
        <input className="w-full rounded border px-1" {...register('translation.localLLM.apiKey')} />
      </SettingsColumn>
      <SettingsColumn>
        <Tooltip.Provider>
          <div className="flex items-center gap-1">
            <label>{t('Translator.LocalLLM.modelOptions')}</label>
            <Tooltip.Root>
              <Tooltip.Trigger asChild>
                <button
                  type="button"
                  aria-label={t('Translator.LocalLLM.modelOptionsHelp')}
                  className="inline-flex h-4 w-4 items-center justify-center rounded-full text-gray-300 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-400"
                >
                  <CircleHelp aria-hidden="true" size={16} />
                </button>
              </Tooltip.Trigger>
              <Tooltip.Portal>
                <Tooltip.Content
                  side="bottom"
                  align="start"
                  sideOffset={4}
                  collisionPadding={8}
                  avoidCollisions
                  className="z-50 w-80 overflow-y-auto rounded bg-gray-800 p-2 text-xs break-words whitespace-normal text-white shadow-lg"
                  style={{
                    maxWidth: 'var(--radix-popper-available-width)',
                    maxHeight: 'var(--radix-popper-available-height)'
                  }}
                >
                  <p>{t('Translator.LocalLLM.modelOptionsHelp')}</p>
                  <pre className="mt-1 overflow-x-auto rounded bg-gray-950 p-2 text-[11px]">
                    <code>{t('Translator.LocalLLM.modelOptionsExample')}</code>
                  </pre>
                  <p className="mt-1">
                    {t('Translator.LocalLLM.modelOptionsLanguagePlaceholder')} <code>{'{{{language}}}'}</code>
                  </p>
                  <Tooltip.Arrow className="fill-gray-800" />
                </Tooltip.Content>
              </Tooltip.Portal>
            </Tooltip.Root>
          </div>
        </Tooltip.Provider>
        <textarea
          className="w-full rounded border px-2 py-1 font-mono text-sm leading-5"
          rows={8}
          spellCheck={false}
          defaultValue={settings.translation.localLLM.modelOptions ?? ''}
          {...register('translation.localLLM.modelOptions', {
            setValueAs: (value: unknown) => (typeof value === 'string' && value.trim() ? value : undefined)
          })}
        />
      </SettingsColumn>
    </>
  )
}

// XAI Settings Section
function XAISettings({ register }: { register: UseFormRegister<Settings> }): React.ReactElement {
  const { t } = useTranslation()
  const xaiModelIDs = ['grok-4-1-fast-non-reasoning', 'grok-4-fast-non-reasoning']

  return (
    <>
      <SettingsSubtitle>{t('Translator.XAI.name')}</SettingsSubtitle>
      <SettingsColumn>
        <label>{t('Translator.XAI.model')}</label>
        <input className="w-full rounded border px-1" list="xai-model" {...register('translation.xai.model')} />
        <datalist id="xai-model">
          {xaiModelIDs.map((model) => (
            <option key={model} value={model}>
              {model}
            </option>
          ))}
        </datalist>
      </SettingsColumn>
      <SettingsColumn>
        <label>{t('Translator.XAI.apiKey')}</label>
        <input className="w-full rounded border px-1" {...register('translation.xai.apiKey')} />
      </SettingsColumn>
    </>
  )
}

// DeepL Settings Section
function DeepLSettings({ register }: { register: UseFormRegister<Settings> }): React.ReactElement {
  const { t } = useTranslation()

  return (
    <>
      <SettingsSubtitle>{t('Translator.DeepL.name')}</SettingsSubtitle>
      <SettingsColumn>
        <label>{t('Translator.DeepL.apiKey')}</label>
        <input className="w-full rounded border px-1" {...register('translation.deepl.apiKey')} />
      </SettingsColumn>
    </>
  )
}

export default function SettingsPage({ settings, setSettings }: SettingsPageProps): React.ReactElement {
  const {
    register,
    reset,
    watch,
    formState: { isDirty }
  } = useForm<Settings>({ defaultValues: settings })
  const { t } = useTranslation()

  // save settings for each change
  useEffect(() => {
    if (isDirty) {
      const settings = watch()
      setSettings(settings)
      reset(settings)
    }
  }, [setSettings, watch, isDirty, reset])

  return (
    <form className="w-full flex-grow justify-center overflow-y-auto bg-gray-950/50 p-1 text-white">
      <Tabs selectedTabClassName="border border-white rounded-md">
        <TabList className="m-1 cursor-pointer columns-2 border-b py-2 text-center">
          <Tab>{t('Settings.Tabs.general')}</Tab>
          <Tab>{t('Settings.Tabs.translation')}</Tab>
        </TabList>
        <TabPanel>
          <SettingsRow>
            <label>{t('Settings.General.language')}</label>
            <div className="flex-grow"></div>
            <select {...register('general.locale', { required: true })}>
              {(Object.keys(Locale) as Array<keyof typeof Locale>).map((key) => (
                <option key={key} value={Locale[key]}>
                  {t(`Languages.${key}`)}
                </option>
              ))}
            </select>
          </SettingsRow>
          <SettingsRow>
            <label>{t('Settings.General.gameVersion')}</label>
            <div className="flex-grow"></div>
            <select {...register('general.gameVersion', { required: true })}>
              {(Object.keys(GameVersion) as Array<keyof typeof GameVersion>).map((key) => (
                <option key={key} value={GameVersion[key]}>
                  {GameVersion[key]}
                </option>
              ))}
            </select>
          </SettingsRow>
          <SettingsRow>
            <label>{t('Settings.General.gamePlatform')}</label>
            <div className="flex-grow"></div>
            <select {...register('general.gamePlatform', { required: true })}>
              {(Object.keys(GamePlatform) as Array<keyof typeof GamePlatform>).map((key) => (
                <option key={key} value={GamePlatform[key]}>
                  {GamePlatform[key]}
                </option>
              ))}
            </select>
          </SettingsRow>
          <SettingsRow>
            <label>{t('Settings.General.fontSize')}</label>
            <div className="flex-grow"></div>
            <select {...register('general.fontSize', { required: true })}>
              {(Object.keys(fontSize) as Array<keyof typeof fontSize>).map((key) => (
                <option key={key} value={fontSize[key]}>
                  {t(`FontSize.${key}`)}
                </option>
              ))}
            </select>
          </SettingsRow>
          <SettingsRow>
            <label>{t('Settings.General.showChatWindowOnly')}</label>
            <div className="flex-grow"></div>
            <ToggleSwitch defaultChecked={settings.general.showChatWindowOnly} register={register('general.showChatWindowOnly')} />
          </SettingsRow>
          <SettingsRow>
            <label>{t('Settings.General.showTimestamp')}</label>
            <div className="flex-grow"></div>
            <ToggleSwitch defaultChecked={settings.general.showTimestamp} register={register('general.showTimestamp')} />
          </SettingsRow>
        </TabPanel>
        <TabPanel>
          <SettingsRow>
            <label>{t('Settings.Translation.translator')}</label>
            <div className="flex-grow"></div>
            <select {...register('translation.translator', { required: true })}>
              {(Object.keys(TranslatorType) as Array<keyof typeof TranslatorType>).map((key) => (
                <option key={key} value={TranslatorType[key]}>
                  {t(`Translator.${TranslatorType[key]}.name`)}
                </option>
              ))}
            </select>
          </SettingsRow>
          <SettingsRow>
            <label>{t('Settings.Translation.sourceLanguage')}</label>
            <div className="flex-grow"></div>
            <select {...register('translation.sourceLanguage', { required: true })}>
              {(Object.keys(Language) as Array<keyof typeof Language>).map((key) => (
                <option key={key} value={Language[key]}>
                  {t(`Languages.${key}`)}
                </option>
              ))}
            </select>
          </SettingsRow>
          <SettingsRow>
            <label>{t('Settings.Translation.destinationLanguage')}</label>
            <div className="flex-grow"></div>
            <select {...register('translation.destinationLanguage', { required: true })}>
              {(Object.keys(Language) as Array<keyof typeof Language>).map((key) => (
                <option key={key} value={Language[key]}>
                  {t(`Languages.${key}`)}
                </option>
              ))}
            </select>
          </SettingsRow>
          <SettingsRow>
            <label>{t('Settings.Translation.showTransliteration')}</label>
            <div className="flex-grow"></div>
            <ToggleSwitch defaultChecked={settings.translation.showTransliteration} register={register('translation.showTransliteration')} />
          </SettingsRow>
          {settings.translation.showTransliteration && (
            <SettingsRow>
              <label>{t('Settings.Translation.transliterationType')}</label>
              <div className="flex-grow"></div>
              <select {...register('translation.transliterationType', { required: true })}>
                {(Object.keys(TransliterationType) as Array<keyof typeof TransliterationType>).map((key) => (
                  <option key={key} value={TransliterationType[key]}>
                    {t(`TransliterationType.${key}`)}
                  </option>
                ))}
              </select>
            </SettingsRow>
          )}
          {settings.translation.translator === TranslatorType.OpenAI && <OpenAISettings register={register} />}
          {settings.translation.translator === TranslatorType.Gemini && <GeminiSettings register={register} />}
          {settings.translation.translator === TranslatorType.LocalLLM && <OpenAICompatibleAPISettings register={register} settings={settings} />}
          {settings.translation.translator === TranslatorType.XAI && <XAISettings register={register} />}
          {settings.translation.translator === TranslatorType.DeepL && <DeepLSettings register={register} />}
        </TabPanel>
      </Tabs>
    </form>
  )
}
