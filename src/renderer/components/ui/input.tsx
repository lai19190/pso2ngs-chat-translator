import * as React from 'react'

import { cn } from '../../lib/utils'

function Input({ className, type, ...props }: React.ComponentProps<'input'>): React.ReactElement {
  return (
    <input
      type={type}
      className={cn(
        'flex h-7 w-full rounded border border-gray-600/80 bg-transparent px-2 py-0.5 text-sm text-white placeholder:text-gray-400 focus-visible:border-blue-400 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50',
        className
      )}
      {...props}
    />
  )
}

export { Input }
