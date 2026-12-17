import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { injectShader, patchMaterial } from './index'

describe('shader utilities', () => {
  it('appends code after its anchor and fails loudly when the anchor is missing', () => {
    expect(injectShader('a\n#include <common>\nb', [['#include <common>', 'uniform float uX;']])).toBe('a\n#include <common>\nuniform float uX;\nb')
    expect(() => injectShader('void main() {}', [['#include <common>', 'x']])).toThrow(/anchor/)
    expect(injectShader('same', [['#include <common>', undefined]])).toBe('same')
  })

  it('patches a standard material with uniforms and a program key', () => {
    const uTime = { value: 0 }
    const mat = patchMaterial(new THREE.MeshStandardMaterial(), { key: 'test-glow', uniforms: { uTime }, fragmentHead: 'uniform float uTime;' })
    const shader = {
      uniforms: {} as Record<string, THREE.IUniform>,
      vertexShader: '#include <common>\n#include <begin_vertex>',
      fragmentShader: '#include <common>\n#include <color_fragment>\n#include <emissivemap_fragment>',
    }
    mat.onBeforeCompile(shader as unknown as THREE.WebGLProgramParametersWithUniforms, undefined as never)
    expect(shader.uniforms.uTime).toBe(uTime)
    expect(shader.fragmentShader).toContain('uniform float uTime;')
    expect(mat.customProgramCacheKey()).toBe('test-glow')
  })
})
