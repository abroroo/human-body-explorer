// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import { applyDesignTokens, tokenVariables } from './css'

describe('applyDesignTokens', () => {
  it('sets every variable on the root and adds the runtime stylesheet once', () => {
    applyDesignTokens()
    applyDesignTokens() // StrictMode calls boot effects twice
    const root = document.documentElement
    for (const [k, v] of Object.entries(tokenVariables())) expect(root.style.getPropertyValue(k), k).toBe(v)
    const sheets = document.head.querySelectorAll('style#inside-nine-design-tokens')
    expect(sheets).toHaveLength(1)
    expect(sheets[0].textContent).toMatch(/--motion-scale/)
  })
})
