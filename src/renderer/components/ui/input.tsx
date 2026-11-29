import * as React from 'react'

import { cn } from '../../lib/utils'

function Input({ className, type, ...props }: React.ComponentProps<'input'>): React.ReactElement {
  return (
    <input
      type={type}
      className={cn(
        'flex h-8 w-full rounded-md border border-blue-300/20 bg-slate-900/50 px-2.5 py-1 text-sm text-white transition-colors placeholder:text-slate-400 hover:border-blue-300/35 focus-visible:border-blue-400 focus-visible:ring-1 focus-visible:ring-blue-400/40 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50',
        className
      )}
      {...props}
    />
  )
}

export { Input }
