import { getObject, setObject } from './local-storage'

/**
 * Custom repository groups (fork feature).
 *
 * Kept in local storage rather than the repositories database so the patch
 * stays small and rebases cleanly onto upstream releases. Assignments are
 * keyed by the repository's database id, which is stable for as long as the
 * repository stays in the app.
 */
export interface IRepositoryGroupsState {
  /** Repository id -> custom group name. */
  readonly assignments: { readonly [repositoryId: string]: string }

  /** Group keys (see getGroupKey) of the groups the user has collapsed. */
  readonly collapsed: ReadonlyArray<string>
}

const StorageKey = 'fork-repository-groups'

const emptyState: IRepositoryGroupsState = { assignments: {}, collapsed: [] }

/** The list group key for a custom group; sorts after Recent, before owners. */
export const getCustomGroupKey = (name: string) =>
  `1:custom:${name.toLowerCase()}`

let current: IRepositoryGroupsState | null = null
const listeners = new Set<(state: IRepositoryGroupsState) => void>()

export function getRepositoryGroupsState(): IRepositoryGroupsState {
  if (current === null) {
    const stored = getObject<Partial<IRepositoryGroupsState>>(StorageKey)
    current = {
      assignments: stored?.assignments ?? {},
      collapsed: stored?.collapsed ?? [],
    }
  }
  return current ?? emptyState
}

function update(state: IRepositoryGroupsState) {
  current = state
  setObject(StorageKey, state)
  listeners.forEach(l => l(state))
}

/** Subscribe to changes; returns an unsubscribe function. */
export function onRepositoryGroupsChanged(
  listener: (state: IRepositoryGroupsState) => void
): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** The names of all groups that have at least one repository, sorted. */
export function getRepositoryGroupNames(
  state: IRepositoryGroupsState = getRepositoryGroupsState()
): ReadonlyArray<string> {
  const byKey = new Map<string, string>()
  for (const name of Object.values(state.assignments)) {
    const key = name.toLowerCase()
    if (!byKey.has(key)) {
      byKey.set(key, name)
    }
  }
  return [...byKey.values()].sort((a, b) =>
    a.localeCompare(b, undefined, { sensitivity: 'base' })
  )
}

/** Find the existing spelling of a group name, so "snc" joins "SNC". */
function canonicalName(state: IRepositoryGroupsState, name: string) {
  const lower = name.toLowerCase()
  return (
    Object.values(state.assignments).find(n => n.toLowerCase() === lower) ??
    name
  )
}

/** Put a repository in a group, or take it out of its group with null. */
export function setRepositoryGroup(repositoryId: number, name: string | null) {
  const state = getRepositoryGroupsState()
  const assignments = { ...state.assignments }
  const trimmed = name?.trim() ?? ''
  if (trimmed.length === 0) {
    delete assignments[repositoryId]
  } else {
    assignments[repositoryId] = canonicalName(state, trimmed)
  }
  update({ ...state, assignments })
}

/** Rename a group; merges into another group if that name is taken. */
export function renameRepositoryGroup(oldName: string, newName: string) {
  const trimmed = newName.trim()
  if (trimmed.length === 0) {
    return
  }
  const state = getRepositoryGroupsState()
  const oldLower = oldName.toLowerCase()
  const others = Object.values(state.assignments).filter(
    n => n.toLowerCase() !== oldLower
  )
  const target =
    others.find(n => n.toLowerCase() === trimmed.toLowerCase()) ?? trimmed
  const assignments: { [id: string]: string } = {}
  for (const [id, name] of Object.entries(state.assignments)) {
    assignments[id] = name.toLowerCase() === oldLower ? target : name
  }
  const oldKey = getCustomGroupKey(oldName)
  const collapsed = state.collapsed.includes(oldKey)
    ? [...state.collapsed.filter(k => k !== oldKey), getCustomGroupKey(target)]
    : state.collapsed
  update({ assignments, collapsed })
}

/** Remove a group; its repositories go back to their usual groups. */
export function deleteRepositoryGroup(name: string) {
  const state = getRepositoryGroupsState()
  const lower = name.toLowerCase()
  const assignments: { [id: string]: string } = {}
  for (const [id, n] of Object.entries(state.assignments)) {
    if (n.toLowerCase() !== lower) {
      assignments[id] = n
    }
  }
  update({ ...state, assignments })
}

export function toggleRepositoryGroupCollapsed(groupKey: string) {
  const state = getRepositoryGroupsState()
  const collapsed = state.collapsed.includes(groupKey)
    ? state.collapsed.filter(k => k !== groupKey)
    : [...state.collapsed, groupKey]
  update({ ...state, collapsed })
}
