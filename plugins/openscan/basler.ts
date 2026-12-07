// SPDX-License-Identifier: AGPL-3.0-only
import { createElement as h, useEffect, useRef, useState } from 'react'
import type { PluginHost } from '../../src/plugins/api'

type Camera = { serial: string; model: string }
const prefix = '/api/basler/'
async function checked(path: string, data?: object) {
  if (!['127.0.0.1', 'localhost'].includes(location.hostname)) throw new Error('Start the local Basler server and open ScanInspect there.')
  const response = await fetch(prefix + path, {
    ...(data ? { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-ScanInspect': '1' }, body: JSON.stringify(data) } : {}),
    cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(20000),
  })
  if (!response.ok) {
    const result = await response.json().catch(() => ({}))
    throw new Error(result.error || 'Camera request failed: ' + response.status)
  }
  return response
}

export function BaslerCapture({ host }: { host: PluginHost }) {
  const [cameras, setCameras] = useState<Camera[]>([])
  const [serial, setSerial] = useState('')
  const [exposure, setExposure] = useState('')
  const [status, setStatus] = useState('Detect your camera to begin.')
  const [busy, setBusy] = useState(false)
  const [live, setLive] = useState(false)
  const [image, setImage] = useState('')
  const [captured, setCaptured] = useState<File | null>(null)
  const url = useRef('')
  const active = useRef(true)
  const inFlight = useRef(false)
  useEffect(() => {
    active.current = true
    return () => { active.current = false; URL.revokeObjectURL(url.current) }
  }, [])
  function show(blob: Blob) {
    URL.revokeObjectURL(url.current)
    url.current = URL.createObjectURL(blob)
    setImage(url.current)
  }
  function payload() {
    const value = exposure.trim() ? Number(exposure) : null
    if (value !== null && (!Number.isFinite(value) || value < 1 || value > 1000000)) throw new Error('Enter exposure between 1 and 1000000 microseconds.')
    return { serial, exposure: value }
  }
  useEffect(() => {
    if (!live || !serial) return
    let stopped = false
    let timer: ReturnType<typeof setTimeout>
    async function tick() {
      if (stopped) return
      if (inFlight.current) { timer = setTimeout(tick, 300); return }
      inFlight.current = true
      setBusy(true)
      try {
        const response = await checked('preview', payload())
        const blob = await response.blob()
        if (!stopped && active.current) { show(blob); setStatus('Preview active — reduced-size frames, not measurements.') }
      } catch (error) {
        if (!stopped && active.current) { setStatus(String(error)); setLive(false) }
      } finally {
        inFlight.current = false
        if (active.current) setBusy(false)
        if (!stopped) timer = setTimeout(tick, 500)
      }
    }
    void tick()
    return () => { stopped = true; clearTimeout(timer) }
  }, [live, serial, exposure])
  async function detect() {
    setBusy(true); inFlight.current = true
    setCameras([]); setSerial(''); setCaptured(null)
    try {
      const result = await (await checked('devices')).json() as Camera[]
      setCameras(result); setSerial(result[0]?.serial ?? '')
      setStatus(result.length ? result.length + ' camera(s) detected.' : 'No Basler cameras detected. Check USB and permissions.')
    } catch (error) { setStatus(String(error)) }
    finally { inFlight.current = false; setBusy(false) }
  }
  async function capture() {
    if (inFlight.current) return
    inFlight.current = true; setBusy(true); setCaptured(null)
    try {
      const response = await checked('capture', payload())
      const blob = await response.blob()
      const name = response.headers.get('X-Capture-Filename')
      if (!name || !/^[-0-9a-fTZ]+\.png$/.test(name) || blob.type !== 'image/png') throw new Error('Unexpected capture response.')
      const file = new File([blob], name, { type: 'image/png' })
      if (active.current) { show(file); setCaptured(file); setStatus('Saved locally: ' + name + '. Calibration required.') }
    } catch (error) { setStatus(String(error)) }
    finally { inFlight.current = false; setBusy(false) }
  }
  async function inspect() {
    if (!captured) return
    setBusy(true)
    try { await host.openImage(captured) }
    catch (error) { setStatus(String(error)) }
    finally { setBusy(false) }
  }
  return h('section', { style: { display: 'grid', gap: 8 } },
    h('h2', null, 'Basler camera — commissioning'),
    h('p', null, 'Local hardware test. Close pylon Viewer before connecting. No images are uploaded.'),
    h('button', { disabled: busy || live, onClick: () => void detect() }, 'Detect cameras'),
    h('label', null, 'Camera', h('select', { value: serial, disabled: busy || live,
      onChange: (e: React.ChangeEvent<HTMLSelectElement>) => { setSerial(e.target.value); setCaptured(null) } },
      h('option', { value: '' }, 'Select camera'), ...cameras.map(c => h('option', { key: c.serial, value: c.serial }, c.model + ' / ' + c.serial)))),
    h('label', null, 'Exposure (microseconds; blank = camera setting)', h('input', { type: 'number', min: 1, max: 1000000, value: exposure,
      disabled: busy || live, onChange: (e: React.ChangeEvent<HTMLInputElement>) => setExposure(e.target.value) })),
    h('button', { disabled: !serial || (busy && !live), onClick: () => { setCaptured(null); setLive(!live) } }, live ? 'Stop preview' : 'Start preview'),
    image && h('img', { src: image, alt: 'Basler camera preview or captured image', style: { width: '100%', maxHeight: 450, objectFit: 'contain' } }),
    h('button', { disabled: !serial || busy || live, onClick: () => void capture() }, 'Capture full-resolution PNG'),
    h('button', { disabled: !captured || busy || live, onClick: () => void inspect() }, 'Use image in 2D Measure'),
    h('p', { role: 'status' }, status),
    h('p', null, 'Preview uses repeated snapshots. Stop preview before capturing. Images are uncalibrated; do not use for production acceptance.'),
  )
}
