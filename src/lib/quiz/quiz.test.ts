import { describe, expect, it } from 'vitest'
import { isCorrect, scoreOutOf10 } from './grading'
import { sample, seededRandom, shuffle } from './random'
import {
  elapsedMs,
  formatClock,
  formatDuration,
  newStopwatch,
  pause,
  remainingMs,
  resume,
} from './stopwatch'

describe('isCorrect', () => {
  it('single answer', () => {
    expect(isCorrect(['A'], ['A'])).toBe(true)
    expect(isCorrect(['A'], ['B'])).toBe(false)
    expect(isCorrect(['A'], [])).toBe(false)
  })
  it('multiple answers need exactly the right set, in any order', () => {
    expect(isCorrect(['A', 'C'], ['C', 'A'])).toBe(true)
    expect(isCorrect(['A', 'C'], ['A'])).toBe(false)
    expect(isCorrect(['A', 'C'], ['A', 'B', 'C'])).toBe(false)
  })
  it('a question without a known answer is never right', () => {
    expect(isCorrect([], [])).toBe(false)
  })
})

describe('scoreOutOf10', () => {
  it('scales and rounds', () => {
    expect(scoreOutOf10(50, 50)).toBe(10)
    expect(scoreOutOf10(33, 40)).toBe(8.25)
    expect(scoreOutOf10(1, 3)).toBe(3.33)
    expect(scoreOutOf10(0, 0)).toBe(0)
  })
})

describe('shuffle / sample', () => {
  const items = Array.from({ length: 100 }, (_, i) => i)
  it('keeps every item exactly once', () => {
    expect(shuffle(items, seededRandom(1)).sort((a, b) => a - b)).toEqual(items)
  })
  it('is repeatable with the same seed', () => {
    expect(shuffle(items, seededRandom(42))).toEqual(shuffle(items, seededRandom(42)))
    expect(shuffle(items, seededRandom(42))).not.toEqual(items)
  })
  it('samples distinct items and caps at the list size', () => {
    const picked = sample(items, 50, seededRandom(7))
    expect(new Set(picked).size).toBe(50)
    expect(sample([1, 2, 3], 50)).toHaveLength(3)
  })
})

describe('stopwatch', () => {
  it('counts only while running', () => {
    let sw = newStopwatch(0)
    expect(elapsedMs(sw, 10_000)).toBe(10_000)
    sw = pause(sw, 10_000)
    expect(elapsedMs(sw, 60_000)).toBe(10_000) // tab hidden for 50 s: not counted
    sw = resume(sw, 60_000)
    expect(elapsedMs(sw, 65_000)).toBe(15_000)
  })
  it('pause and resume are idempotent', () => {
    const sw = pause(pause(newStopwatch(0), 5_000), 9_000)
    expect(elapsedMs(sw, 20_000)).toBe(5_000)
    expect(resume(resume(sw, 20_000), 30_000).runningSince).toBe(20_000)
  })
  it('countdown never goes below zero', () => {
    expect(remainingMs(0, 60 * 60_000, 15 * 60_000)).toBe(45 * 60_000)
    expect(remainingMs(0, 60 * 60_000, 99 * 60_000)).toBe(0)
  })
  it('formats', () => {
    expect(formatClock(754_000)).toBe('00:12:34')
    expect(formatClock(3_725_000)).toBe('01:02:05')
    expect(formatDuration(2_100)).toBe('35 phút')
    expect(formatDuration(7_260)).toBe('2 giờ 1 phút')
    expect(formatDuration(7_200)).toBe('2 giờ')
  })
})
