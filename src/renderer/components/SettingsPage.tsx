import { Control, Controller, FieldPath, useForm, UseFormRegister } from 'react-hook-form'
import { fontSize, GamePlatform, GameVersion, Language, Locale, Settings, TranslatorType, TransliterationType } from '../../typings/types'
import { useEffect, useState, ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { CircleHelp, Eye, EyeOff } from 'lucide-react'
import { Combobox } from './ui/combobox'
import { Input } from './ui/input'
import { Label } from './ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select'
import { Switch } from './ui/switch'
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs'
import { Textarea } from './ui/textarea'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from './ui/tooltip'

export type SettingsPageProps = {
  settings: Settings
  setSettings: React.Dispatch<React.SetStateAction<Settings | undefined>>
}

type SelectOption = {
  value: string
  label: string
}

type ProviderConfig = {
  titleKey: string
  modelLabelKey: string
  apiKeyLabelKey: string
  modelField: 'translation.openAI.model' | 'translation.gemini.model' | 'translation.xai.model'
  apiKeyField: 'translation.openAI.apiKey' | 'translation.gemini.apiKey' | 'translation.xai.apiKey'
  modelIDs: readonly string[]
}

const PROVIDER_CONFIGS: Partial<Record<TranslatorType, ProviderConfig>> = {
  [TranslatorType.OpenAI]: {
    titleKey: 'Translator.OpenAI.name',
    modelLabelKey: 'Translator.OpenAI.model',
    apiKeyLabelKey: 'Translator.OpenAI.apiKey',
    modelField: 'translation.openAI.model',
    apiKeyField: 'translation.openAI.apiKey',
    modelIDs: ['gpt-6-luna', 'gpt-5.6-luna']
  },
  [TranslatorType.Gemini]: {
    titleKey: 'Translator.Gemini.name',
    modelLabelKey: 'Translator.Gemini.model',
    apiKeyLabelKey: 'Translator.Gemini.apiKey',
    modelField: 'translation.gemini.model',
    apiKeyField: 'translation.gemini.apiKey',
    modelIDs: ['gemini-3.5-flash-lite', 'gemini-3.8-flash', 'gemini-4-hydrogen']
  },
  [TranslatorType.XAI]: {
    titleKey: 'Translator.XAI.name',
    modelLabelKey: 'Translator.XAI.model',
    apiKeyLabelKey: 'Translator.XAI.apiKey',
    modelField: 'translation.xai.model',
    apiKeyField: 'translation.xai.apiKey',
    modelIDs: ['grok-4.20-0309-non-reasoning']
  }
}

function SettingsRow({ children }: { children: ReactNode }): React.ReactElement {
  return <div className="flex items-center justify-between gap-2 rounded-md px-2 py-1.5 transition-colors hover:bg-blue-400/5">{children}</div>
}

function SettingsColumn({ children }: { children: ReactNode }): React.ReactElement {
  return <div className="flex flex-col gap-1.5 px-2 py-1.5">{children}</div>
}

function SettingsSubtitle({ children }: { children: ReactNode }): React.ReactElement {
  return (
    <div className="mt-3 mb-1 border-b border-blue-400/20 px-2 pb-1 text-xs font-semibold tracking-wider text-blue-300 uppercase">{children}</div>
  )
}

function PasswordInput(props: React.ComponentProps<typeof Input>): React.ReactElement {
  const [visible, setVisible] = useState(false)

  return (
    <div className="relative flex items-center">
      <Input type={visible ? 'text' : 'password'} className="pr-8" {...props} />
      <button
        type="button"
        onClick={() => setVisible((prev) => !prev)}
        aria-label={visible ? 'Hide value' : 'Show value'}
        className="absolute right-2 inline-flex h-5 w-5 items-center justify-center rounded text-slate-400 transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-blue-400"
      >
        {visible ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
      </button>
    </div>
  )
}

function SettingsSelectRow({
  label,
  control,
  name,
  options
}: {
  label: string
  control: Control<Settings>
  name: FieldPath<Settings>
  options: SelectOption[]
}): React.ReactElement {
  return (
    <SettingsRow>
      <Label>{label}</Label>
      <Controller
        control={control}
        name={name}
        rules={{ required: true }}
        render={({ field }) => (
          <Select value={String(field.value ?? '')} onValueChange={field.onChange}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent align="end">
              {options.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      />
    </SettingsRow>
  )
}

function SettingsSwitchRow({ label, control, name }: { label: string; control: Control<Settings>; name: FieldPath<Settings> }): React.ReactElement {
  return (
    <SettingsRow>
      <Label>{label}</Label>
      <Controller control={control} name={name} render={({ field }) => <Switch checked={Boolean(field.value)} onCheckedChange={field.onChange} />} />
    </SettingsRow>
  )
}

function CloudProviderSettings({
  config,
  control,
  register
}: {
  config: ProviderConfig
  control: Control<Settings>
  register: UseFormRegister<Settings>
}): React.ReactElement {
  const { t } = useTranslation()

  return (
    <>
      <SettingsSubtitle>{t(config.titleKey)}</SettingsSubtitle>
      <SettingsColumn>
        <Label>{t(config.modelLabelKey)}</Label>
        <Controller
          control={control}
          name={config.modelField}
          render={({ field }) => <Combobox options={config.modelIDs} value={field.value} onChange={field.onChange} />}
        />
      </SettingsColumn>
      <SettingsColumn>
        <Label>{t(config.apiKeyLabelKey)}</Label>
        <PasswordInput {...register(config.apiKeyField)} />
      </SettingsColumn>
    </>
  )
}

function OpenAICompatibleAPISettings({ register, settings }: { register: UseFormRegister<Settings>; settings: Settings }): React.ReactElement {
  const { t } = useTranslation()

  return (
    <>
      <SettingsSubtitle>{t('Translator.LocalLLM.name')}</SettingsSubtitle>
      <SettingsColumn>
        <Label>{t('Translator.LocalLLM.apiEndpoint')}</Label>
        <Input placeholder="https://your-provider.example/v1" {...register('translation.localLLM.apiEndpoint')} />
      </SettingsColumn>
      <SettingsColumn>
        <Label>{t('Translator.LocalLLM.model')}</Label>
        <Input {...register('translation.localLLM.model')} />
      </SettingsColumn>
      <SettingsColumn>
        <Label>{t('Translator.LocalLLM.apiKey')}</Label>
        <PasswordInput {...register('translation.localLLM.apiKey')} />
      </SettingsColumn>
      <SettingsColumn>
        <TooltipProvider>
          <div className="flex items-center gap-1">
            <Label>{t('Translator.LocalLLM.modelOptions')}</Label>
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  aria-label={t('Translator.LocalLLM.modelOptionsHelp')}
                  className="inline-flex h-4 w-4 items-center justify-center rounded-full text-gray-300 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-400"
                >
                  <CircleHelp aria-hidden="true" size={16} />
                </button>
              </TooltipTrigger>
              <TooltipContent
                side="bottom"
                align="start"
                sideOffset={4}
                collisionPadding={8}
                avoidCollisions
                className="w-80 overflow-y-auto p-2 break-words whitespace-normal"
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
              </TooltipContent>
            </Tooltip>
          </div>
        </TooltipProvider>
        <Textarea
          className="font-mono text-sm leading-5"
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

function DeepLSettings({ register }: { register: UseFormRegister<Settings> }): React.ReactElement {
  const { t } = useTranslation()

  return (
    <>
      <SettingsSubtitle>{t('Translator.DeepL.name')}</SettingsSubtitle>
      <SettingsColumn>
        <Label>{t('Translator.DeepL.apiKey')}</Label>
        <PasswordInput {...register('translation.deepl.apiKey')} />
      </SettingsColumn>
    </>
  )
}

export default function SettingsPage({ settings, setSettings }: SettingsPageProps): React.ReactElement {
  const {
    control,
    register,
    reset,
    watch,
    formState: { isDirty }
  } = useForm<Settings>({ defaultValues: settings })
  const { t } = useTranslation()

  // save settings for each change
  useEffect(() => {
    if (isDirty) {
      const updated = watch()
      setSettings(updated)
      reset(updated)
    }
  }, [setSettings, watch, isDirty, reset])

  const localeOptions: SelectOption[] = (Object.keys(Locale) as Array<keyof typeof Locale>).map((key) => ({
    value: Locale[key],
    label: t(`Languages.${key}`)
  }))
  const gameVersionOptions: SelectOption[] = (Object.keys(GameVersion) as Array<keyof typeof GameVersion>).map((key) => ({
    value: GameVersion[key],
    label: GameVersion[key]
  }))
  const gamePlatformOptions: SelectOption[] = (Object.keys(GamePlatform) as Array<keyof typeof GamePlatform>).map((key) => ({
    value: GamePlatform[key],
    label: GamePlatform[key]
  }))
  const fontSizeOptions: SelectOption[] = (Object.keys(fontSize) as Array<keyof typeof fontSize>).map((key) => ({
    value: fontSize[key],
    label: t(`FontSize.${key}`)
  }))
  const translatorOptions: SelectOption[] = (Object.keys(TranslatorType) as Array<keyof typeof TranslatorType>).map((key) => ({
    value: TranslatorType[key],
    label: t(`Translator.${TranslatorType[key]}.name`)
  }))
  const languageOptions: SelectOption[] = (Object.keys(Language) as Array<keyof typeof Language>).map((key) => ({
    value: Language[key],
    label: t(`Languages.${key}`)
  }))
  const transliterationTypeOptions: SelectOption[] = (Object.keys(TransliterationType) as Array<keyof typeof TransliterationType>).map((key) => ({
    value: TransliterationType[key],
    label: t(`TransliterationType.${key}`)
  }))

  const cloudProviderConfig = PROVIDER_CONFIGS[settings.translation.translator]

  return (
    <form className="w-full flex-grow justify-center overflow-y-auto rounded-lg border border-blue-300/15 bg-slate-950/60 p-2.5 text-white">
      <Tabs defaultValue="general">
        <TabsList>
          <TabsTrigger value="general">{t('Settings.Tabs.general')}</TabsTrigger>
          <TabsTrigger value="translation">{t('Settings.Tabs.translation')}</TabsTrigger>
        </TabsList>
        <TabsContent value="general">
          <SettingsSelectRow label={t('Settings.General.language')} control={control} name="general.locale" options={localeOptions} />
          <SettingsSelectRow label={t('Settings.General.gameVersion')} control={control} name="general.gameVersion" options={gameVersionOptions} />
          <SettingsSelectRow label={t('Settings.General.gamePlatform')} control={control} name="general.gamePlatform" options={gamePlatformOptions} />
          <SettingsSelectRow label={t('Settings.General.fontSize')} control={control} name="general.fontSize" options={fontSizeOptions} />
          <SettingsSwitchRow label={t('Settings.General.showChatWindowOnly')} control={control} name="general.showChatWindowOnly" />
          <SettingsSwitchRow label={t('Settings.General.showTimestamp')} control={control} name="general.showTimestamp" />
        </TabsContent>
        <TabsContent value="translation">
          <SettingsSelectRow
            label={t('Settings.Translation.translator')}
            control={control}
            name="translation.translator"
            options={translatorOptions}
          />
          <SettingsSelectRow
            label={t('Settings.Translation.sourceLanguage')}
            control={control}
            name="translation.sourceLanguage"
            options={languageOptions}
          />
          <SettingsSelectRow
            label={t('Settings.Translation.destinationLanguage')}
            control={control}
            name="translation.destinationLanguage"
            options={languageOptions}
          />
          <SettingsSwitchRow label={t('Settings.Translation.showTransliteration')} control={control} name="translation.showTransliteration" />
          {settings.translation.showTransliteration && (
            <SettingsSelectRow
              label={t('Settings.Translation.transliterationType')}
              control={control}
              name="translation.transliterationType"
              options={transliterationTypeOptions}
            />
          )}
          {cloudProviderConfig && <CloudProviderSettings config={cloudProviderConfig} control={control} register={register} />}
          {settings.translation.translator === TranslatorType.LocalLLM && <OpenAICompatibleAPISettings register={register} settings={settings} />}
          {settings.translation.translator === TranslatorType.DeepL && <DeepLSettings register={register} />}
        </TabsContent>
      </Tabs>
    </form>
  )
}
