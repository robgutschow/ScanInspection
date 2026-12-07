<!-- SPDX-License-Identifier: AGPL-3.0-only -->
# Basler camera commissioning (experimental)

Use Raspberry Pi OS 64-bit with Node.js 22+ and a supported Basler pylon ARM64 runtime/USB permissions. Close pylon Viewer before testing.

From the repository root:

```bash
npm ci
npm run build
python3 -m venv .venv-basler
. .venv-basler/bin/activate
python -m pip install pypylon Pillow
python plugins/openscan/local/basler_server.py
```

Open http://127.0.0.1:8765 on the Pi itself. Enable the beta Acquire workspace in Settings if hidden. In Acquire, select Detect cameras, select the camera, Start preview, adjust the physical lens, Stop preview, Capture full-resolution PNG, then Use image in 2D Measure. Exposure is optional; blank leaves the camera setting unchanged. Preview is repeated snapshots, not continuous video.

Images and JSON metadata are saved to ~/ScanInspect/captures, outside the served directory. The server binds loopback only and requires a same-origin custom header for camera actions. No cloud service is required. The current UI runs locally in a browser; native desktop packaging is not part of this change.

Check detection, preview, image dimensions, focus, repeat captures, local files, and 2D image transfer. Unplug the camera and verify errors are reported; reconnect and detect again. Hardware calibration and distortion validation are required before dimensional acceptance. Full-resolution capture requests maximum available width and height at minimum offsets; check actual resolution against the camera specification. PNG is lossless RGB8 after conversion, not raw sensor data. Automatic DXF comparison and camera gain controls are not included.

The repository is public at the time of this change. Do not commit proprietary images, CAD, or inspection results. Installation may require internet access; operation after dependencies and the UI build are installed does not.
