import React, { createContext, useContext, useEffect, useMemo } from 'react'
import { closestCenter, DndContext, PointerSensor, useSensor, useSensors } from '@dnd-kit/core'
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { ArrowDown, ArrowUp, Pin, PinOff } from 'lucide-react'
import { DropdownMenuItem, DropdownMenuSeparator } from '@/components/ui/dropdown-menu'
import { cn } from '@/lib/class-names'
import { movePinnedRoot, NO_PINS, useAgentRowPins } from './agent-row-pins'

type PinnedRoots = { worktreeId: string; pinnedRoots: readonly string[] }

const PinnedRootsContext = createContext<PinnedRoots | null>(null)

// The agent row menu renders above the card's list, so it reads each card's roots from here.
const cardRoots = new Map<string, PinnedRoots & { roots: readonly string[] }>()

function moveRoot({ worktreeId, pinnedRoots }: PinnedRoots, from: string, to: string): void {
  const { byWorktree, setPinnedOrder } = useAgentRowPins.getState()
  setPinnedOrder(
    worktreeId,
    movePinnedRoot(byWorktree[worktreeId] ?? NO_PINS, pinnedRoots, from, to)
  )
}

/** Whether a root row sits in its card's pinned group. */
export function useIsPinnedRoot(paneKey: string): boolean {
  return useContext(PinnedRootsContext)?.pinnedRoots.includes(paneKey) ?? false
}

/**
 * A card's root rows: pinned ones first, reordered by dragging, then the rest in sort order.
 * `roots` already has the pinned rows first (see useSortedAgentRoots).
 */
export function PinnedFirstRoots({
  worktreeId,
  roots,
  render
}: {
  worktreeId: string
  roots: readonly string[]
  render: (paneKey: string) => React.ReactNode
}): React.JSX.Element {
  const pinned = useAgentRowPins((s) => s.byWorktree[worktreeId] ?? NO_PINS)
  const value = useMemo(() => {
    const pinnedSet = new Set(pinned)
    const count = roots.findIndex((key) => !pinnedSet.has(key))
    return { worktreeId, pinnedRoots: count === -1 ? roots : roots.slice(0, count) }
  }, [worktreeId, roots, pinned])
  // The distance keeps a plain click on a row opening its session.
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }))
  const { pinnedRoots } = value
  useEffect(() => {
    const entry = { ...value, roots }
    cardRoots.set(worktreeId, entry)
    return () => {
      if (cardRoots.get(worktreeId) === entry) {
        cardRoots.delete(worktreeId)
      }
    }
  }, [worktreeId, value, roots])
  return (
    <PinnedRootsContext.Provider value={value}>
      {pinnedRoots.length > 0 ? (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={({ active, over }) => {
            if (over) {
              moveRoot(value, String(active.id), String(over.id))
            }
          }}
        >
          <SortableContext items={[...pinnedRoots]} strategy={verticalListSortingStrategy}>
            {pinnedRoots.map((paneKey) => (
              <SortablePinnedRoot key={paneKey} paneKey={paneKey}>
                {render(paneKey)}
              </SortablePinnedRoot>
            ))}
          </SortableContext>
        </DndContext>
      ) : null}
      {roots.slice(pinnedRoots.length).map(render)}
    </PinnedRootsContext.Provider>
  )
}

function SortablePinnedRoot({
  paneKey,
  children
}: {
  paneKey: string
  children: React.ReactNode
}): React.JSX.Element {
  const { setNodeRef, listeners, transform, transition, isDragging } = useSortable({
    id: paneKey
  })
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn(isDragging && 'relative z-10 opacity-80')}
      // Capture phase: agent rows stop pointerdown from bubbling to keep the card from reacting.
      onPointerDownCapture={(event) => listeners?.onPointerDown?.(event)}
      draggable={false}
      // The workspace card is natively draggable; keep a row drag from dragging the whole card.
      onDragStart={(event) => {
        event.preventDefault()
        event.stopPropagation()
      }}
    >
      {children}
    </div>
  )
}

/** Pin items for the agent row menu: pin or unpin a root row, or move it among the pins. */
export function AgentRowPinMenuItems({
  worktreeId,
  paneKey
}: {
  worktreeId: string
  paneKey: string
}): React.ReactNode {
  const pins = cardRoots.get(worktreeId)
  if (!pins?.roots.includes(paneKey)) {
    return null
  }
  const index = pins.pinnedRoots.indexOf(paneKey)
  const previous = pins.pinnedRoots[index - 1]
  const next = pins.pinnedRoots[index + 1]
  return (
    <>
      <DropdownMenuSeparator />
      <DropdownMenuItem onSelect={() => useAgentRowPins.getState().togglePin(worktreeId, paneKey)}>
        {index === -1 ? <Pin className="size-3.5" /> : <PinOff className="size-3.5" />}
        {index === -1 ? 'Pin to top' : 'Unpin'}
      </DropdownMenuItem>
      {index !== -1 && previous ? (
        <DropdownMenuItem onSelect={() => moveRoot(pins, paneKey, previous)}>
          <ArrowUp className="size-3.5" />
          Move up
        </DropdownMenuItem>
      ) : null}
      {index !== -1 && next ? (
        <DropdownMenuItem onSelect={() => moveRoot(pins, paneKey, next)}>
          <ArrowDown className="size-3.5" />
          Move down
        </DropdownMenuItem>
      ) : null}
    </>
  )
}

/** Marks a pinned row beside its title. */
export function PinnedRowIcon(): React.JSX.Element {
  return (
    <Pin
      aria-label="Pinned"
      className="size-3 shrink-0 -rotate-45 fill-current text-muted-foreground/70"
    />
  )
}
