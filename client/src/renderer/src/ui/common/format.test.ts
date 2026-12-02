import { describe, expect, it } from 'vitest'
import { formatDuration, tracksWord } from './format'

describe('format', () => {
  it('Ukrainian plural of "трек"', () => {
    expect([1, 2, 4, 5, 9, 11, 12, 14, 21, 22, 25, 101, 111].map((n) => `${n} ${tracksWord(n)}`)).toEqual([
      '1 трек',
      '2 треки',
      '4 треки',
      '5 треків',
      '9 треків',
      '11 треків',
      '12 треків',
      '14 треків',
      '21 трек',
      '22 треки',
      '25 треків',
      '101 трек',
      '111 треків'
    ])
  })

  it('durations', () => {
    expect(formatDuration(125)).toBe('2:05')
    expect(formatDuration(3725)).toBe('1:02:05')
  })
})
