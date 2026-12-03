import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Textarea } from './ui/textarea'

export default function InputWindow(): React.ReactElement {
  const [inputValue, setInputValue] = useState<string>('')
  const requestIdRef = useRef(0)
  const { t } = useTranslation()

  const onInputKeyDown = async (event: React.KeyboardEvent<HTMLTextAreaElement>): Promise<void> => {
    if (event.key === 'Enter' && (event.altKey || event.shiftKey)) {
      event.preventDefault()
      const textarea = event.currentTarget
      const cursorPosition = textarea.selectionStart
      const textBefore = textarea.value.substring(0, cursorPosition)
      const textAfter = textarea.value.substring(cursorPosition)
      const newValue = textBefore + '\n' + textAfter
      textarea.value = newValue
      setInputValue(newValue)
      // Set cursor position after the inserted newline
      textarea.selectionStart = textarea.selectionEnd = cursorPosition + 1
      return
    }
    if (event.key === 'Enter') {
      event.preventDefault()
      const message = event.currentTarget.value
      if (!message.trim()) {
        return
      }
      const requestId = ++requestIdRef.current
      event.currentTarget.value = ''
      setInputValue('')
      try {
        const translated = await window.api.translateInputMessage(message)
        if (requestIdRef.current === requestId) {
          setInputValue(translated.trimEnd())
        }
      } catch (error) {
        console.error('Failed to translate input message:', error)
        if (requestIdRef.current === requestId) {
          setInputValue(message)
        }
      }
    }
  }

  return (
    <div className="mt-1.5 h-20 w-full shrink-0 rounded-lg border border-blue-300/15 bg-slate-950/60 px-2.5 py-2 transition-colors focus-within:border-blue-400/50 focus-within:bg-slate-950/75">
      <Textarea
        className="h-full w-full resize-none border-0 bg-transparent p-0 text-[length:inherit] text-white [word-spacing:0.15rem] placeholder:text-slate-400/80 focus-visible:ring-0 focus-visible:outline-none"
        placeholder={t('Messages.inputPlaceholder')}
        spellCheck={false}
        value={inputValue}
        onChange={(event: React.ChangeEvent<HTMLTextAreaElement>): void => {
          setInputValue(event.currentTarget.value)
        }}
        onKeyDown={onInputKeyDown}
      />
    </div>
  )
}
