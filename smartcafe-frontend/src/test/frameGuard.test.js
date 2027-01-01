import { expect, test } from 'vitest'
import { isFramed } from '../utils/frameGuard.js'

test('is not framed when the window is its own top', () => {
  const win = {}
  win.self = win
  win.top = win
  expect(isFramed(win)).toBe(false)
})

test('is framed when the top window is a different one', () => {
  const win = { top: {} }
  win.self = win
  expect(isFramed(win)).toBe(true)
})

test('is framed when reading the top window throws', () => {
  const win = {
    get top() {
      throw new Error('cross-origin')
    },
  }
  win.self = win
  expect(isFramed(win)).toBe(true)
})
