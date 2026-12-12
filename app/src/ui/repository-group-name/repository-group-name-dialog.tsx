import * as React from 'react'

import { nameOf, Repository } from '../../models/repository'
import { Dialog, DialogContent, DialogFooter } from '../dialog'
import { OkCancelButtonGroup } from '../dialog/ok-cancel-button-group'
import { TextBox } from '../lib/text-box'
import {
  getRepositoryGroupNames,
  renameRepositoryGroup,
  setRepositoryGroup,
} from '../../lib/repository-groups'

interface IRepositoryGroupNameProps {
  readonly onDismissed: () => void
  /** When set, the dialog makes a new group and moves this repository in. */
  readonly repository?: Repository
  /** When set, the dialog renames this group. */
  readonly groupName?: string
}

interface IRepositoryGroupNameState {
  readonly name: string
}

/** Fork: name a new repository group, or rename an existing one. */
export class RepositoryGroupName extends React.Component<
  IRepositoryGroupNameProps,
  IRepositoryGroupNameState
> {
  public constructor(props: IRepositoryGroupNameProps) {
    super(props)
    this.state = { name: props.groupName ?? '' }
  }

  public render() {
    const { repository, groupName } = this.props
    const renaming = groupName !== undefined
    const title = renaming
      ? __DARWIN__
        ? 'Rename Group'
        : 'Rename group'
      : __DARWIN__
      ? 'New Group'
      : 'New group'
    const trimmed = this.state.name.trim()
    const merges =
      renaming &&
      trimmed.toLowerCase() !== groupName.toLowerCase() &&
      getRepositoryGroupNames().some(
        n => n.toLowerCase() === trimmed.toLowerCase()
      )

    return (
      <Dialog
        id="repository-group-name"
        title={title}
        ariaDescribedBy="repository-group-name-description"
        onDismissed={this.props.onDismissed}
        onSubmit={this.onSubmit}
      >
        <DialogContent>
          <p id="repository-group-name-description">
            {renaming
              ? `Choose a new name for the group "${groupName}".`
              : repository !== undefined
              ? `Name the group to move "${nameOf(repository)}" into.`
              : 'Name the group.'}
          </p>
          <p>
            <TextBox
              ariaLabel="Group name"
              value={this.state.name}
              onValueChanged={this.onNameChanged}
            />
          </p>
          {merges && (
            <p className="description">
              A group with this name already exists; the two will be merged.
            </p>
          )}
          <p className="description">
            Groups are only shown in this app and don't change anything on
            GitHub.
          </p>
        </DialogContent>

        <DialogFooter>
          <OkCancelButtonGroup
            okButtonText={title}
            okButtonDisabled={trimmed.length === 0}
          />
        </DialogFooter>
      </Dialog>
    )
  }

  private onNameChanged = (name: string) => {
    this.setState({ name })
  }

  private onSubmit = () => {
    const { repository, groupName } = this.props
    const name = this.state.name.trim()
    if (groupName !== undefined) {
      renameRepositoryGroup(groupName, name)
    } else if (repository !== undefined) {
      setRepositoryGroup(repository.id, name)
    }
    this.props.onDismissed()
  }
}
