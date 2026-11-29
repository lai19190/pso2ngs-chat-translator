import * as React from 'react'
import { Check, ChevronsUpDown } from 'lucide-react'

import { cn } from '../../lib/utils'
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from './command'
import { Popover, PopoverContent, PopoverTrigger } from './popover'

export type ComboboxProps = {
  options: readonly string[]
  value?: string
  onChange: (value: string) => void
  placeholder?: string
  searchPlaceholder?: string
  emptyText?: string
  className?: string
}

export function Combobox({
  options,
  value = '',
  onChange,
  placeholder = 'Select...',
  searchPlaceholder = 'Search or enter custom...',
  emptyText = 'No results found.',
  className
}: ComboboxProps): React.ReactElement {
  const [open, setOpen] = React.useState(false)
  const [search, setSearch] = React.useState('')

  const trimmedSearch = search.trim()
  const showCustomOption = trimmedSearch.length > 0 && !options.includes(trimmedSearch)

  const handleSelect = (selectedValue: string): void => {
    onChange(selectedValue)
    setOpen(false)
    setSearch('')
  }

  return (
    <Popover
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen)
        if (!nextOpen) {
          setSearch('')
        }
      }}
    >
      <PopoverTrigger asChild>
        <button
          type="button"
          role="combobox"
          aria-expanded={open}
          className={cn(
            'flex h-7 w-full items-center justify-between rounded border border-gray-600/80 bg-transparent px-2 py-0.5 text-left text-sm text-white hover:bg-gray-900/60 focus-visible:border-blue-400 focus-visible:outline-none',
            !value && 'text-gray-400',
            className
          )}
        >
          <span className="truncate">{value || placeholder}</span>
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-60" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[var(--radix-popover-trigger-width)] p-0">
        <Command>
          <CommandInput placeholder={searchPlaceholder} value={search} onValueChange={setSearch} />
          <CommandList>
            <CommandEmpty>{emptyText}</CommandEmpty>
            <CommandGroup>
              {options.map((option) => (
                <CommandItem key={option} value={option} onSelect={() => handleSelect(option)}>
                  <Check className={cn('h-4 w-4 shrink-0', value === option ? 'opacity-100' : 'opacity-0')} />
                  <span className="truncate">{option}</span>
                </CommandItem>
              ))}
              {showCustomOption && (
                <CommandItem value={trimmedSearch} onSelect={() => handleSelect(trimmedSearch)}>
                  <Check className={cn('h-4 w-4 shrink-0', value === trimmedSearch ? 'opacity-100' : 'opacity-0')} />
                  <span className="truncate">{trimmedSearch}</span>
                </CommandItem>
              )}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}
