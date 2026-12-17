import { create } from 'zustand'

export interface LabelPos {
  /** label box: left edge x, centre y (px) */
  x: number
  y: number
  /** anchor on screen (px) */
  ax: number
  ay: number
  side: 'l' | 'r'
  visible: boolean
}

/** Shared between the in-canvas layout pass and the DOM overlay. */
export const labelLayout = {
  pos: new Map<string, LabelPos>(),
  widths: new Map<string, number>(),
  margins: { left: 16, right: 16, top: 64, bottom: 120 },
  height: 24,
  gap: 5,
}

export const useLabelIds = create<{ ids: string[]; set: (ids: string[]) => void }>((set) => ({
  ids: [],
  set: (ids) => set({ ids }),
}))
