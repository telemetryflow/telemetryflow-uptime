import { describe, it, expect } from 'vitest'
import { sqlBeautify } from './sqlBeautify'

describe('sqlBeautify', () => {
  it('passes short one-liners through untouched', () => {
    expect(sqlBeautify('SELECT 1')).toBe('SELECT 1')
  })

  it('passes empty input through', () => {
    expect(sqlBeautify('')).toBe('')
  })

  it('puts major clauses on their own lines', () => {
    const out = sqlBeautify(
      'select id, name from users where active = true order by created_at desc limit 10',
    )
    const lines = out.split('\n').map((l) => l.trim())
    expect(lines[0].startsWith('SELECT')).toBe(true)
    expect(lines.some((l) => l.startsWith('FROM'))).toBe(true)
    expect(lines.some((l) => l.startsWith('WHERE'))).toBe(true)
    expect(lines.some((l) => l.startsWith('ORDER BY'))).toBe(true)
    expect(lines.some((l) => l.startsWith('LIMIT'))).toBe(true)
  })

  it('indents JOIN blocks under FROM', () => {
    const out = sqlBeautify(
      'SELECT o.id, u.name FROM orders o JOIN users u ON o.user_id = u.id WHERE o.total > $1',
    )
    const lines = out.split('\n')
    const joinIdx = lines.findIndex((l) => l.trim().startsWith('JOIN'))
    const fromIdx = lines.findIndex((l) => l.trim().startsWith('FROM'))
    expect(joinIdx).toBeGreaterThan(fromIdx)
    // JOIN and ON indented one level deeper than FROM
    expect(lines[joinIdx].startsWith('  ')).toBe(true)
    const onIdx = lines.findIndex((l) => l.trim().startsWith('ON '))
    expect(lines[onIdx].startsWith('  ')).toBe(true)
  })

  it('wraps top-level AND/OR in WHERE', () => {
    const out = sqlBeautify(
      'SELECT * FROM events WHERE kind = $1 AND status = $2 OR retries > $3',
    )
    const lines = out.split('\n').map((l) => l.trim())
    expect(lines.filter((l) => l.startsWith('AND ')).length).toBe(1)
    expect(lines.filter((l) => l.startsWith('OR ')).length).toBe(1)
  })

  it('indents one level inside a subquery', () => {
    const out = sqlBeautify(
      'SELECT * FROM (SELECT id FROM users WHERE active = true) t WHERE t.id > 5',
    )
    const lines = out.split('\n')
    // Inner SELECT + FROM render on separate lines, both indented one level
    const innerSelect = lines.findIndex((l) => l.trim() === 'SELECT id')
    const innerFrom = lines.findIndex((l) => l.trim() === 'FROM users')
    expect(innerSelect).toBeGreaterThan(-1)
    expect(innerFrom).toBeGreaterThan(innerSelect)
    expect(lines[innerSelect].startsWith('  ')).toBe(true)
    expect(lines[innerFrom].startsWith('  ')).toBe(true)
  })

  it("preserves single-quoted strings verbatim (escaped quote)", () => {
    const out = sqlBeautify("SELECT * FROM t WHERE name = 'O''Brien' AND x = 1")
    expect(out).toContain("'O''Brien'")
  })

  it('preserves line comments', () => {
    const out = sqlBeautify('SELECT id -- primary key\nFROM users WHERE x = 1 AND y = 2')
    expect(out).toContain('-- primary key')
  })

  it('handles INSERT … VALUES shape', () => {
    const out = sqlBeautify(
      "INSERT INTO audit_log (action, user_id) VALUES ($1, $2) RETURNING id",
    )
    const lines = out.split('\n').map((l) => l.trim())
    expect(lines.some((l) => l.startsWith('INSERT INTO'))).toBe(true)
    expect(lines.some((l) => l.startsWith('VALUES'))).toBe(true)
    expect(lines.some((l) => l.startsWith('RETURNING'))).toBe(true)
  })

  it('is deterministic', () => {
    const sql = 'SELECT a, b FROM t JOIN s ON t.id = s.id WHERE a > 1 AND b < 2 ORDER BY a'
    expect(sqlBeautify(sql)).toEqual(sqlBeautify(sql))
  })
})
