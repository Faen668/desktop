import { describe, it } from 'node:test'
import assert from 'node:assert'
import {
  getGroupKey,
  groupRepositories,
} from '../../src/ui/repositories-list/group-repositories'
import { Repository, ILocalRepositoryState } from '../../src/models/repository'
import { gitHubRepoFixture } from '../helpers/github-repo-builder'
import {
  getCustomGroupKey,
  IRepositoryGroupsState,
} from '../../src/lib/repository-groups'

// Fork: custom repository groups.
describe('repository list custom groups', () => {
  const cache = new Map<number, ILocalRepositoryState>()

  const repo = (id: number, owner: string, name: string) =>
    new Repository(
      `C:/repos/${owner}/${name}`,
      id,
      gitHubRepoFixture({ owner, name }),
      false
    )

  const repositories = [
    repo(1, 'me', 'SNC-Bombs'),
    repo(2, 'me', 'SNC-Oils'),
    repo(3, 'me', 'money-app'),
    repo(4, 'other', 'SNC-Oils'),
  ]

  const state = (
    assignments: { [id: string]: string },
    collapsed: ReadonlyArray<string> = []
  ): IRepositoryGroupsState => ({ assignments, collapsed })

  const summary = (
    groups: ReturnType<typeof groupRepositories>
  ): ReadonlyArray<[string, ReadonlyArray<number>]> =>
    groups.map(g => [
      getGroupKey(g.identifier),
      g.items.map(i => i.repository.id),
    ])

  it('leaves the list unchanged without custom groups', () => {
    const grouped = groupRepositories(repositories, cache, [], [], state({}))
    assert.deepStrictEqual(summary(grouped), [
      ['1:dotcom:me', [3, 1, 2]],
      ['1:dotcom:other', [4]],
    ])
  })

  it('moves grouped repositories out of their owner group, before owners', () => {
    const grouped = groupRepositories(
      repositories,
      cache,
      [],
      [],
      state({ 1: 'SNC', 2: 'SNC', 4: 'SNC' })
    )
    assert.deepStrictEqual(summary(grouped), [
      [getCustomGroupKey('SNC'), [1, 2, 4]],
      ['1:dotcom:me', [3]],
    ])
  })

  it('disambiguates same-named repositories inside a custom group', () => {
    const grouped = groupRepositories(
      repositories,
      cache,
      [],
      [],
      state({ 2: 'SNC', 4: 'SNC' })
    )
    const custom = grouped[0]
    assert.strictEqual(custom.identifier.kind, 'custom')
    assert.deepStrictEqual(
      custom.items.map(i => i.needsDisambiguation),
      [true, true]
    )
  })

  it('keeps a collapsed group header without its items, with a count', () => {
    const key = getCustomGroupKey('SNC')
    const grouped = groupRepositories(
      repositories,
      cache,
      [],
      [],
      state({ 1: 'SNC', 2: 'SNC' }, [key])
    )
    const custom = grouped[0]
    assert.strictEqual(getGroupKey(custom.identifier), key)
    assert.deepStrictEqual(custom.items, [])
    assert.strictEqual(custom.keepWhenEmpty, true)
    assert.strictEqual(custom.identifier.collapsed, true)
    assert.strictEqual(custom.identifier.count, 2)
  })

  it('shows a collapsed group while filtering', () => {
    const key = getCustomGroupKey('SNC')
    const grouped = groupRepositories(
      repositories,
      cache,
      [],
      [],
      state({ 1: 'SNC', 2: 'SNC' }, [key]),
      'bombs'
    )
    assert.deepStrictEqual(
      grouped[0].items.map(i => i.repository.id),
      [1, 2]
    )
    assert.strictEqual(grouped[0].identifier.collapsed, false)
  })

  it('can collapse owner groups too', () => {
    const grouped = groupRepositories(
      repositories,
      cache,
      [],
      [],
      state({}, ['1:dotcom:other'])
    )
    assert.deepStrictEqual(summary(grouped), [
      ['1:dotcom:me', [3, 1, 2]],
      ['1:dotcom:other', []],
    ])
  })
})
