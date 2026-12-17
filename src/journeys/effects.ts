import type { ComponentType } from 'react'
import type { EffectProps } from '../tours/effects'

/**
 * Workstream C's tour effects, spread into tours/effects/index.ts. Types start with 'journey:'.
 * Import effect components from their own files, never runtime values from tours/effects/index.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const JOURNEY_EFFECTS: Record<string, ComponentType<EffectProps<any>>> = {}
