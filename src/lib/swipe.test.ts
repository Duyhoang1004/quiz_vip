import { describe, expect, it } from 'vitest'
import { lockAxis, nearEdge, swipeDirection } from './swipe'

describe('lockAxis', () => {
  it('waits until the finger has moved a little', () => {
    expect(lockAxis(4, -6)).toBeNull()
  })
  it('is sideways only when clearly sideways', () => {
    expect(lockAxis(40, 5)).toBe('x')
    expect(lockAxis(-40, 10)).toBe('x')
  })
  it('treats diagonal and vertical moves as scrolling', () => {
    expect(lockAxis(30, 25)).toBe('y')
    expect(lockAxis(2, 40)).toBe('y')
  })
})

describe('swipeDirection', () => {
  it('left is the next question, right the previous one', () => {
    expect(swipeDirection(-80, 400)).toBe('next')
    expect(swipeDirection(80, 400)).toBe('prev')
  })
  it('ignores short slow moves', () => {
    expect(swipeDirection(-40, 400)).toBeNull()
  })
  it('accepts a short quick flick', () => {
    expect(swipeDirection(-40, 150)).toBe('next')
    expect(swipeDirection(20, 100)).toBeNull()
  })
})

describe('nearEdge', () => {
  it('leaves the screen edges to the phone back gesture', () => {
    expect(nearEdge(10, 375)).toBe(true)
    expect(nearEdge(365, 375)).toBe(true)
    expect(nearEdge(180, 375)).toBe(false)
  })
})
