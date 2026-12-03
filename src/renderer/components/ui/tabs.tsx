import * as React from 'react'
import * as TabsPrimitive from '@radix-ui/react-tabs'

import { cn } from '../../lib/utils'

const Tabs = TabsPrimitive.Root

function TabsList({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.List>): React.ReactElement {
  return (
    <TabsPrimitive.List
      className={cn('mb-2 grid grid-cols-2 gap-1 rounded-lg border border-blue-300/15 bg-slate-900/50 p-1 text-center', className)}
      {...props}
    />
  )
}

function TabsTrigger({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.Trigger>): React.ReactElement {
  return (
    <TabsPrimitive.Trigger
      className={cn(
        'inline-flex cursor-pointer items-center justify-center rounded-md border border-transparent px-3 py-1.5 text-sm font-medium text-slate-300 transition-all select-none hover:text-white focus-visible:ring-2 focus-visible:ring-blue-400 focus-visible:outline-none data-[state=active]:border-blue-400/40 data-[state=active]:bg-blue-500/25 data-[state=active]:text-white data-[state=active]:shadow-sm',
        className
      )}
      {...props}
    />
  )
}

function TabsContent({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.Content>): React.ReactElement {
  return <TabsPrimitive.Content className={cn('mt-1 outline-none', className)} {...props} />
}

export { Tabs, TabsList, TabsTrigger, TabsContent }
