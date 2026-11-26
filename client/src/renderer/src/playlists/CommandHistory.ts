/**
 * Two stacks of executed commands. `popUndo` moves a command to the redo stack and `popRedo` back; if the
 * server then refuses the change, `cancelUndo`/`cancelRedo` put it where it was. A new command clears redo.
 */
export class CommandHistory<C> {
  private undoStack: C[] = []
  private redoStack: C[] = []
  private readonly listeners = new Set<() => void>()

  get canUndo(): boolean {
    return this.undoStack.length > 0
  }

  get canRedo(): boolean {
    return this.redoStack.length > 0
  }

  push(command: C): void {
    this.undoStack.push(command)
    this.redoStack = []
    this.emit()
  }

  popUndo(): C | null {
    const command = this.undoStack.pop()
    if (command === undefined) return null
    this.redoStack.push(command)
    this.emit()
    return command
  }

  popRedo(): C | null {
    const command = this.redoStack.pop()
    if (command === undefined) return null
    this.undoStack.push(command)
    this.emit()
    return command
  }

  cancelUndo(): void {
    const command = this.redoStack.pop()
    if (command !== undefined) {
      this.undoStack.push(command)
      this.emit()
    }
  }

  cancelRedo(): void {
    const command = this.undoStack.pop()
    if (command !== undefined) {
      this.redoStack.push(command)
      this.emit()
    }
  }

  clear(): void {
    this.undoStack = []
    this.redoStack = []
    this.emit()
  }

  onChange(cb: () => void): () => void {
    this.listeners.add(cb)
    return () => this.listeners.delete(cb)
  }

  private emit(): void {
    this.listeners.forEach((cb) => cb())
  }
}
