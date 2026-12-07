# SPDX-License-Identifier: AGPL-3.0-only
"""Local-only ScanInspect static UI and Basler commissioning API."""
import argparse
import io
import json
import math
import threading
from datetime import datetime, timezone
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from uuid import uuid4

PREFIX = "/api/basler/"
MAX_BODY = 4096
LOCK = threading.Lock()


def devices():
    from pypylon import pylon
    return [{"serial": d.GetSerialNumber(), "model": d.GetModelName()}
            for d in pylon.TlFactory.GetInstance().EnumerateDevices()]


def validate(data):
    if not isinstance(data, dict) or not isinstance(data.get("serial"), str) or not data["serial"]:
        raise ValueError("Select a camera first")
    exposure = data.get("exposure")
    if exposure is not None and (type(exposure) not in (int, float) or
                                 not math.isfinite(exposure) or not 1 <= exposure <= 1000000):
        raise ValueError("Exposure must be 1 to 1000000 microseconds")
    return data["serial"], exposure


def grab(serial, exposure, preview):
    from pypylon import pylon
    from PIL import Image
    factory = pylon.TlFactory.GetInstance()
    matches = [d for d in factory.EnumerateDevices() if d.GetSerialNumber() == serial]
    if len(matches) != 1:
        raise RuntimeError("Selected camera is not available")
    camera = pylon.InstantCamera(factory.CreateDevice(matches[0]))
    camera.Open()
    try:
        if pylon.IsWritable(camera.TriggerMode):
            camera.TriggerMode.SetValue("Off")
        if pylon.IsWritable(camera.AcquisitionMode):
            camera.AcquisitionMode.SetValue("Continuous")
        for name in ("OffsetX", "OffsetY"):
            node = getattr(camera, name, None)
            if node is not None and pylon.IsWritable(node):
                node.SetValue(node.GetMin())
        for name in ("Width", "Height"):
            node = getattr(camera, name, None)
            if node is not None and pylon.IsWritable(node):
                node.SetValue(node.GetMax())
        if exposure is not None:
            auto = getattr(camera, "ExposureAuto", None)
            if auto is not None and pylon.IsWritable(auto):
                auto.SetValue("Off")
            node = getattr(camera, "ExposureTime", None)
            if node is None or not pylon.IsWritable(node):
                node = getattr(camera, "ExposureTimeAbs", None)
            if node is None or not pylon.IsWritable(node):
                raise RuntimeError("Manual exposure is not available on this camera")
            if not node.GetMin() <= exposure <= node.GetMax():
                raise ValueError(f"Camera exposure range: {node.GetMin()} to {node.GetMax()} us")
            node.SetValue(float(exposure))
        camera.StartGrabbingMax(1)
        result = camera.RetrieveResult(5000, pylon.TimeoutHandling_ThrowException)
        try:
            if not result.GrabSucceeded():
                raise RuntimeError(result.GetErrorDescription())
            converter = pylon.ImageFormatConverter()
            converter.OutputPixelFormat = pylon.PixelType_RGB8packed
            frame = Image.fromarray(converter.Convert(result).GetArray()).copy()
        finally:
            result.Release()
        meta = {"serial": serial, "model": matches[0].GetModelName(),
                "width": frame.width, "height": frame.height,
                "captured_utc": datetime.now(timezone.utc).isoformat(),
                "requested_exposure_us": exposure, "calibration": "UNVALIDATED"}
        if preview:
            frame.thumbnail((960, 720))
        out = io.BytesIO()
        frame.save(out, format="JPEG" if preview else "PNG", quality=85)
        return out.getvalue(), meta
    finally:
        try:
            if camera.IsGrabbing():
                camera.StopGrabbing()
        finally:
            camera.Close()


def handler(root, captures, port, enumerate_fn=devices, grab_fn=grab):
    allowed = {f"127.0.0.1:{port}", f"localhost:{port}"}

    class Handler(SimpleHTTPRequestHandler):
        def __init__(self, *args, **kwargs):
            super().__init__(*args, directory=str(root), **kwargs)

        def send_data(self, status, body, mime, filename=None):
            self.send_response(status)
            self.send_header("Content-Type", mime)
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", "no-store")
            self.send_header("X-Content-Type-Options", "nosniff")
            if filename:
                self.send_header("X-Capture-Filename", filename)
            self.end_headers()
            self.wfile.write(body)

        def error(self, status, message):
            self.send_data(status, json.dumps({"error": str(message)}).encode(),
                           "application/json")

        def local(self, post=False):
            host = self.headers.get("Host")
            return host in allowed and (not post or (
                self.headers.get("Origin") == "http://" + host and
                self.headers.get("X-ScanInspect") == "1"))

        def do_HEAD(self):
            if not self.local() or self.path.startswith(PREFIX):
                self.send_error(403)
                return
            super().do_HEAD()

        def do_GET(self):
            if not self.local():
                self.error(403, "Local access only")
                return
            if self.path == PREFIX + "devices":
                try:
                    with LOCK:
                        data = enumerate_fn()
                    self.send_data(200, json.dumps(data).encode(), "application/json")
                except Exception as exc:
                    self.error(503, exc)
            elif self.path.startswith(PREFIX):
                self.error(404, "Unknown camera endpoint")
            else:
                super().do_GET()

        def do_POST(self):
            if not self.local(post=True):
                self.error(403, "Local ScanInspect request required")
                return
            if self.path not in (PREFIX + "preview", PREFIX + "capture"):
                self.error(404, "Unknown camera endpoint")
                return
            try:
                size = int(self.headers.get("Content-Length", "0"))
                if not 0 < size <= MAX_BODY:
                    raise ValueError("Invalid request size")
                serial, exposure = validate(json.loads(self.rfile.read(size)))
                preview = self.path.endswith("/preview")
                with LOCK:
                    image, meta = grab_fn(serial, exposure, preview)
                    filename = None
                    if not preview:
                        captures.mkdir(mode=0o700, parents=True, exist_ok=True)
                        stem = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%S") + "-" + uuid4().hex
                        filename = stem + ".png"
                        # Publish metadata last; its presence marks a completed capture.
                        (captures / filename).write_bytes(image)
                        (captures / (stem + ".json")).write_text(
                            json.dumps(meta, indent=2), encoding="utf-8")
                self.send_data(200, image, "image/jpeg" if preview else "image/png", filename)
            except (ValueError, json.JSONDecodeError) as exc:
                self.error(400, exc)
            except Exception as exc:
                self.error(503, exc)

    return Handler


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--dist", type=Path, default=Path("dist"))
    parser.add_argument("--captures", type=Path, default=Path.home() / "ScanInspect" / "captures")
    parser.add_argument("--port", type=int, default=8765)
    args = parser.parse_args()
    root, captures = args.dist.resolve(), args.captures.resolve()
    if not (root / "index.html").is_file():
        parser.error("Build ScanInspect with npm run build first")
    if captures == root or root in captures.parents:
        parser.error("Captures must be outside the served UI directory")
    server = ThreadingHTTPServer(("127.0.0.1", args.port), handler(root, captures, args.port))
    print(f"ScanInspect: http://127.0.0.1:{args.port}", flush=True)
    print(f"Captures: {captures}", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
