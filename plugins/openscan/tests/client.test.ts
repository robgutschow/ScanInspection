// SPDX-License-Identifier: AGPL-3.0-only
import { describe, expect, it, vi } from 'vitest'
import { archiveUrl, listProjects, scannerBase } from '../client'

describe('OpenScan read-only client', () => {
  const base = 'http://openscan.local/api/v0.9'
  it('accepts local versioned URLs', () => {
    expect(scannerBase(base + '/')).toBe(base)
    expect(scannerBase('http://192.168.1.2:8000/v0.9')).toBe('http://192.168.1.2:8000/v0.9')
  })
  it('rejects remote origins, credentials and unsupported versions', () => {
    for (const url of ['https://example.com/api/v0.9', 'http://user:pass@openscan.local/api/v0.9',
      base + '?x=1', 'http://localhost/api/latest', 'http://172.32.1.1/v0.9']) {
      expect(() => scannerBase(url)).toThrow()
    }
  })
  it('encodes project names and uses the verified archive routes', () => {
    expect(archiveUrl(base, 'part A', 'photos')).toBe(base + '/projects/part%20A/zip?photos_only=true')
    expect(archiveUrl(base, 'part A', 'model')).toBe(base + '/projects/part%20A/model/zip')
    expect(() => archiveUrl(base, '../x', 'photos')).toThrow()
  })
  it('lists projects with a GET and no credentials or redirects', async () => {
    const mock = vi.fn(async () => new Response(JSON.stringify({ z: {}, a: {} })))
    expect(await listProjects(base, undefined, mock)).toEqual(['a', 'z'])
    expect(mock).toHaveBeenCalledWith(base + '/projects/', expect.objectContaining({
      method: 'GET', credentials: 'omit', redirect: 'error',
    }))
  })
  it('rejects failed requests and invalid project lists', async () => {
    await expect(listProjects(base, undefined, async () => new Response('', { status: 503 }))).rejects.toThrow('503')
    await expect(listProjects(base, undefined, async () => new Response('[]'))).rejects.toThrow()
  })
})
