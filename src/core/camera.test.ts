import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { ellipsoidExit, followGuide, isFlying, takeControl, useCameraControl } from './camera'

describe('who holds the camera', () => {
  it('starts guided, becomes the user\'s on a gesture, and returns to the guide on request', () => {
    expect(useCameraControl.getState().control).toBe('guided')
    takeControl()
    expect(useCameraControl.getState().control).toBe('free')
    expect(isFlying()).toBe(false)
    followGuide()
    expect(useCameraControl.getState().control).toBe('guided')
  })
})

describe('ellipsoidExit', () => {
  const center = new THREE.Vector3(0, 0, 0)
  const radii = new THREE.Vector3(1, 2, 0.5)

  it('measures from a target inside the body to its surface along a direction', () => {
    const origin = new THREE.Vector3(0, 0, 0)
    expect(ellipsoidExit(origin, new THREE.Vector3(0, 0, 1), center, radii)).toBeCloseTo(0.5)
    expect(ellipsoidExit(origin, new THREE.Vector3(0, 0, -1), center, radii)).toBeCloseTo(0.5)
    expect(ellipsoidExit(origin, new THREE.Vector3(1, 0, 0), center, radii)).toBeCloseTo(1)
    expect(ellipsoidExit(origin, new THREE.Vector3(0, 1, 0), center, radii)).toBeCloseTo(2)
  })

  it('is farther behind an off-centre target than in front of it', () => {
    const front = new THREE.Vector3(0, 0, 0.3)
    expect(ellipsoidExit(front, new THREE.Vector3(0, 0, 1), center, radii)).toBeCloseTo(0.2)
    expect(ellipsoidExit(front, new THREE.Vector3(0, 0, -1), center, radii)).toBeCloseTo(0.8)
  })

  it('is 0 once the target is outside the body', () => {
    expect(ellipsoidExit(new THREE.Vector3(0, 0, 3), new THREE.Vector3(0, 0, 1), center, radii)).toBe(0)
  })
})
