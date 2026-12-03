// SPDX-License-Identifier: AGPL-3.0-only
// Read-only OpenScan v0.9 HTTP integration. No firmware code or cloud calls.
export function scannerBase(input: string): string {
  const u = new URL(input.trim())
  const host = u.hostname.toLowerCase()
  const octets = host.split('.').map(Number)
  const privateIp = octets.length === 4 && octets.every(n => Number.isInteger(n) && n >= 0 && n <= 255) &&
    (octets[0] === 10 || octets[0] === 127 ||
      (octets[0] === 192 && octets[1] === 168) ||
      (octets[0] === 172 && octets[1] >= 16 && octets[1] <= 31))
  const local = privateIp || host === 'localhost' || host === '[::1]' || host === 'openscan' || host.endsWith('.local')
  const path = u.pathname.replace(/\/+$/, '')
  if (!local || !['http:', 'https:'].includes(u.protocol) || u.username || u.password || u.search || u.hash ||
      !['/api/v0.9', '/v0.9'].includes(path)) {
    throw new Error('Enter a local scanner URL ending in /api/v0.9 or /v0.9.')
  }
  return u.origin + path
}
export async function listProjects(base: string, signal?: AbortSignal, request = fetch): Promise<string[]> {
  const response = await request(scannerBase(base) + '/projects/', {
    method: 'GET', credentials: 'omit', redirect: 'error', cache: 'no-store', signal,
  })
  if (!response.ok) throw new Error('Scanner returned HTTP ' + response.status)
  const data: unknown = await response.json()
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('Unexpected project list.')
  return Object.keys(data).sort()
}
export function archiveUrl(base: string, project: string, kind: 'photos' | 'model'): string {
  if (!project || project === '.' || project === '..' || /[/\\]/.test(project)) throw new Error('Invalid project name.')
  return scannerBase(base) + '/projects/' + encodeURIComponent(project) +
    (kind === 'photos' ? '/zip?photos_only=true' : '/model/zip')
}
