// SPDX-License-Identifier: AGPL-3.0-only
import { createElement as h, useState, type ChangeEvent } from 'react'
import type { PluginHost, ScanRulerPlugin } from '../../src/plugins/api'
import { archiveUrl, listProjects, scannerBase } from './client'

function Acquisition({ host }: { host: PluginHost }) {
  const [base, setBase] = useState('http://openscan.local/api/v0.9')
  const [connected, setConnected] = useState('')
  const [projects, setProjects] = useState<string[]>([])
  const [selected, setSelected] = useState('')
  const [status, setStatus] = useState('Not connected')
  const [busy, setBusy] = useState(false)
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
    h('p', null, 'Extract the photos for offline reconstruction, or extract an existing model. Reconstruction is not yet integrated.'),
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
  workspace: { id: 'openscan', label: 'Acquire', title: 'Connect to an OpenScan scanner and import a locally reconstructed mesh', icon: 'scan', order: 30 },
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
