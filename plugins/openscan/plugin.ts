// SPDX-License-Identifier: AGPL-3.0-only
import { createElement as h, useState, type ChangeEvent } from 'react'
import type { PluginHost, ScanRulerPlugin } from '../../src/plugins/api'
import { BaslerCapture } from './basler'
import { archiveUrl, listProjects, scannerBase } from './client'

function Acquisition({ host }: { host: PluginHost }) {
  const [base, setBase] = useState('http://openscan.local/api/v0.9')
  const [connected, setConnected] = useState('')
  const [projects, setProjects] = useState<string[]>([])
  const [selected, setSelected] = useState('')
  const [status, setStatus] = useState('Not connected')
  const [busy, setBusy] = useState(false)
  const [groups, setGroups] = useState<{ name: string; count: number }[]>([])
  const [groupName, setGroupName] = useState('cam01')
  const [photosError, setPhotosError] = useState('')
  async function connect() {
    setBusy(true)
    setConnected('')
    setProjects([])
    setSelected('')
    try {
      const checked = scannerBase(base)
      const names = await listProjects(checked, AbortSignal.timeout(10000))
      setConnected(checked)
      setProjects(names)
      setStatus('Connected — ' + names.length + ' projects')
    } catch (error) {
      setStatus('Connection failed: ' + (error instanceof Error ? error.message : String(error)))
    } finally { setBusy(false) }
  }
  async function importMesh(file: File) {
    if (!window.confirm('Open this mesh as the active scan? Save existing measurements first.')) return
    setBusy(true)
    try {
      await host.openScan(file)
      setStatus('Mesh import requested. Verify units, scale and coverage before inspection.')
    } catch (error) {
      setStatus('Import failed: ' + (error instanceof Error ? error.message : String(error)))
    } finally { setBusy(false) }
  }
  const archive = (kind: 'photos' | 'model') => {
    if (!connected || !selected) return null
    try { return archiveUrl(connected, selected, kind) } catch { return null }
  }
  const photos = archive('photos')
  const model = archive('model')
  return h('section', { style: { padding: 16, display: 'grid', gap: 12, maxWidth: 520 } },
    h(BaslerCapture, { host }),
    h('hr'),
    h('h2', null, 'OpenScan acquisition'),
    h('p', null, 'Read-only preview. Capture remains in the scanner interface. No cloud upload or motion commands.'),
    h('label', null, 'Local scanner API', h('input', {
      value: base, disabled: busy, style: { display: 'block', width: '100%' },
      onChange: (e: ChangeEvent<HTMLInputElement>) => {
        setBase(e.target.value); setConnected(''); setProjects([]); setSelected(''); setStatus('Not connected')
      },
    })),
    h('button', { disabled: busy, onClick: () => void connect() }, 'Connect / refresh'),
    h('p', { role: 'status' }, status),
    h('label', null, 'Scanner project', h('select', {
      value: selected, disabled: !connected || busy, style: { display: 'block', width: '100%' },
      onChange: (e: ChangeEvent<HTMLSelectElement>) => setSelected(e.target.value),
    }, h('option', { value: '' }, 'Select a project'), ...projects.map(p => h('option', { key: p, value: p }, p)))),
    photos && h('a', { href: photos, target: '_blank', rel: 'noopener noreferrer' }, 'Download photos ZIP'),
    model && h('a', { href: model, target: '_blank', rel: 'noopener noreferrer' }, 'Download existing model ZIP'),
    h('h3', null, 'Multi-camera photo preparation'),
    h('p', null, 'Select photographs from each camera or fixed lens setup. The local reconstruction runner reads original files from separate folders; this checklist does not upload, copy or reconstruct them.'),
    h('label', null, 'Camera group', h('input', { value: groupName, onChange: (e: ChangeEvent<HTMLInputElement>) => setGroupName(e.target.value) })),
    h('label', null, 'Select photos for this group', h('input', {
      type: 'file', multiple: true, accept: '.jpg,.jpeg,.png,.tif,.tiff,.bmp',
      onChange: (e: ChangeEvent<HTMLInputElement>) => {
        const files = Array.from(e.target.files ?? []); e.target.value = ''
        const name = groupName.trim()
        if (!/^[A-Za-z0-9_-]+$/.test(name)) { setPhotosError('Use letters, digits, underscores or hyphens for group names.'); return }
        if (!files.length) return
        if (files.some(f => !/\.(jpg|jpeg|png|tif|tiff|bmp)$/i.test(f.name))) { setPhotosError('Unsupported photograph type.'); return }
        setPhotosError('')
        setGroups(old => [...old.filter(g => g.name !== name), { name, count: files.length }])
      },
    })),
    h('p', { role: 'status' }, photosError || groups.reduce((sum, g) => sum + g.count, 0) + ' selected photographs (inventory only)'),
    ...groups.map(g => h('div', { key: g.name }, g.name + ': ' + g.count + ' photos ', h('button', { onClick: () => setGroups(old => old.filter(x => x.name !== g.name)) }, 'Remove'))),
    h('p', null, 'Use the offline Python runner in plugins/openscan/local/reconstruct.py. See the OpenScan plugin README for folder layout and commands. Rotating parts need masks that exclude stationary backgrounds.'),
    h('p', null, 'Import a reconstructed mesh below. All reconstruction results remain unvalidated; verify scale, coverage and measurement uncertainty independently.'),
    h('label', null, 'Import a reconstructed mesh', h('input', {
      type: 'file', accept: '.stl,.ply,.obj,.3mf,.glb', disabled: busy,
      onChange: (e: ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0]; e.target.value = ''; if (file) void importMesh(file)
      },
    })),
    h('p', null, 'Acquisition does not establish measurement accuracy. Photogrammetry requires a calibrated scale and validation before production acceptance.'),
  )
}

const plugin: ScanRulerPlugin = {
  id: 'openscan',
  name: 'OpenScan acquisition',
  beta: true,
  workspace: { id: 'openscan', label: 'Acquire', title: 'Capture Basler images or connect to an OpenScan scanner', icon: 'scan', order: 30 },
  usePlugin(host) {
    return {
      stage: h(Acquisition, { host }),
      hideViewport: true,
      hideModelKeys: true,
      startPane: null,
    }
  },
}
export default plugin
