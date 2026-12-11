import type { ComponentType } from 'react'

/**
 * Registry of interactive diagram components that lessons reference by id.
 * Data-driven diagrams (SteppedFlow etc.) are configured purely with props in
 * lesson data, so new lessons rarely need new components.
 */
export const diagramRegistry: Record<string, ComponentType<any>> = {}

export function registerDiagram(id: string, c: ComponentType<any>) {
  diagramRegistry[id] = c
}

/** Playground components (kata blocks) are registered the same way. */
export const playgroundRegistry: Record<string, ComponentType> = {}

export function registerPlayground(id: string, c: ComponentType) {
  playgroundRegistry[id] = c
}
