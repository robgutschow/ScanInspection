# SPDX-License-Identifier: AGPL-3.0-only
"""Offline, experimental multi-camera COLMAP runner. Never qualifies a scan."""
import argparse
import json
import math
import re
import shutil
import struct
import subprocess
from pathlib import Path

IMAGE_EXTS = {".jpg", ".jpeg", ".png", ".tif", ".tiff", ".bmp"}
MODELS = {"SIMPLE_PINHOLE": 3, "PINHOLE": 4, "SIMPLE_RADIAL": 4,
          "RADIAL": 5, "OPENCV": 8}


def inventory(source, masks=None):
    source = Path(source).resolve(strict=True)
    mask_root = Path(masks).resolve(strict=True) if masks else None
    groups = {}
    for group in sorted(source.iterdir()):
        if not group.is_dir() or group.is_symlink():
            continue
        if not re.fullmatch(r"[A-Za-z0-9_-]+", group.name):
            raise ValueError("Camera folder names must use letters, digits, _ or -")
        files = [p for p in sorted(group.iterdir())
                 if p.is_file() and p.suffix.lower() in IMAGE_EXTS]
        if not files:
            continue
        if any(p.is_symlink() for p in files):
            raise ValueError("Symbolic links are not supported")
        entries = []
        for i, image in enumerate(files):
            mask = mask_root / group.name / (image.name + ".png") if mask_root else None
            if mask is not None and not mask.is_file():
                raise ValueError(f"Missing mask for {group.name}/{image.name}")
            entries.append((image, mask, f"{group.name}/{i:06d}.png"))
        groups[group.name] = entries
    if sum(map(len, groups.values())) < 3:
        raise ValueError("At least three overlapping photos in camera folders are required")
    return groups


def load_profiles(path, groups):
    profiles = json.loads(Path(path).read_text(encoding="utf-8")) if path else {}
    if not isinstance(profiles, dict) or set(profiles) - set(groups):
        raise ValueError("Profiles must be an object keyed by existing camera folder")
    for name, profile in profiles.items():
        if not isinstance(profile, dict):
            raise ValueError(f"Invalid profile for {name}")
        model, params = profile.get("model"), profile.get("params")
        if (model not in MODELS or not isinstance(params, list) or
            len(params) != MODELS[model] or
            any(type(x) not in (int, float) or not math.isfinite(x) for x in params)):
            raise ValueError(f"Invalid camera model or parameters for {name}")
        if params[0] <= 0 or (model in {"PINHOLE", "OPENCV"} and params[1] <= 0):
            raise ValueError(f"Nonpositive focal length for {name}")
    return profiles


def stage(groups, work):
    # OpenCV is installed separately in the local Python environment.
    import cv2
    for name, entries in groups.items():
        size = None
        for original, mask, relative in entries:
            image = cv2.imread(str(original), cv2.IMREAD_COLOR | cv2.IMREAD_IGNORE_ORIENTATION)
            if image is None:
                raise ValueError(f"Cannot decode {original.name}")
            if size is None:
                size = image.shape[:2]
            if image.shape[:2] != size:
                raise ValueError(f"Mixed image sizes in {name}; separate camera profiles")
            if mask is not None:
                binary = cv2.imread(str(mask), cv2.IMREAD_GRAYSCALE | cv2.IMREAD_IGNORE_ORIENTATION)
                if binary is None or binary.shape != size or not binary.any():
                    raise ValueError(f"Invalid mask for {original.name}")
                binary = (binary > 127).astype("uint8") * 255
                if not binary.any() or binary.all():
                    raise ValueError(f"Mask must contain foreground and background: {original.name}")
                image = cv2.bitwise_and(image, image, mask=binary)
                target = work / "masks" / (relative + ".png")
                target.parent.mkdir(parents=True, exist_ok=True)
                if not cv2.imwrite(str(target), binary):
                    raise OSError("Cannot write staged mask")
            target = work / "images" / relative
            target.parent.mkdir(parents=True, exist_ok=True)
            if not cv2.imwrite(str(target), image):
                raise OSError("Cannot write staged image")


def feature_args(work, name, profile=None, masked=False):
    args = ["feature_extractor", "--database_path", str(work / "database.db"),
            "--image_path", str(work / "images"), "--image_list_path",
            str(work / (name + ".txt")), "--ImageReader.single_camera", "1"]
    if masked:
        args += ["--ImageReader.mask_path", str(work / "masks")]
    if profile:
        args += ["--ImageReader.camera_model", profile["model"],
                 "--ImageReader.camera_params", ",".join(map(str, profile["params"]))]
    return args


def complete_model(sparse, expected):
    models = sorted(p for p in sparse.iterdir() if (p / "images.bin").is_file())
    if len(models) != 1:
        raise RuntimeError(f"Expected one connected reconstruction, found {len(models)}")
    model = models[0]
    with (model / "images.bin").open("rb") as f:
        count = struct.unpack("<Q", f.read(8))[0]
    if count != expected:
        raise RuntimeError(f"Only {count}/{expected} images registered; review overlap and masks")
    return model


def reconstruct(source, work, masks=None, profiles_path=None, dense=False, mesh=False,
                executable="colmap", run=subprocess.run):
    groups = inventory(source, masks)
    profiles = load_profiles(profiles_path, groups)
    if mesh and not dense:
        raise ValueError("Mesh generation requires dense reconstruction")
    exe = shutil.which(executable)
    if not exe:
        raise RuntimeError("Install COLMAP locally and provide its executable path")
    if Path(exe).suffix.lower() in {".bat", ".cmd"}:
        raise ValueError("Use the COLMAP executable, not a batch wrapper")
    work = Path(work).resolve()
    work.mkdir(parents=True, exist_ok=False)
    manifest = {"status": "REVIEW", "qualification": "UNVALIDATED",
                "scale": "ARBITRARY", "coverage": "UNVERIFIED",
                "camera_groups": {k: len(v) for k, v in groups.items()},
                "intrinsic_profiles": profiles, "masked": masks is not None,
                "registered_images": None, "stage": "staging"}
    def save():
        (work / "run.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    def command(args):
        manifest["stage"] = args[0]
        save()
        with (work / "colmap.log").open("a", encoding="utf-8") as log:
            log.write("\n" + json.dumps([exe, *args]) + "\n")
            log.flush()
            run([exe, *args], check=True, stdout=log, stderr=subprocess.STDOUT,
                cwd=str(work), shell=False)
    save()
    try:
        stage(groups, work)
        for name, entries in groups.items():
            (work / (name + ".txt")).write_text(
                "".join(relative + "\n" for _, _, relative in entries), encoding="utf-8")
            command(feature_args(work, name, profiles.get(name), masks is not None))
        db, images, sparse = work / "database.db", work / "images", work / "sparse"
        sparse.mkdir()
        command(["exhaustive_matcher", "--database_path", str(db)])
        command(["mapper", "--database_path", str(db), "--image_path", str(images),
                 "--output_path", str(sparse)])
        expected = sum(map(len, groups.values()))
        model = complete_model(sparse, expected)
        manifest["registered_images"] = expected
        manifest["sparse_model"] = str(model.relative_to(work))
        if dense:
            output = work / "dense"
            output.mkdir()
            command(["image_undistorter", "--image_path", str(images), "--input_path",
                     str(model), "--output_path", str(output), "--output_type", "COLMAP"])
            command(["patch_match_stereo", "--workspace_path", str(output),
                     "--workspace_format", "COLMAP", "--PatchMatchStereo.geom_consistency", "true"])
            cloud = output / "fused.ply"
            command(["stereo_fusion", "--workspace_path", str(output), "--workspace_format",
                     "COLMAP", "--input_type", "geometric", "--output_path", str(cloud)])
            if not cloud.is_file() or not cloud.stat().st_size:
                raise RuntimeError("No dense cloud produced")
            manifest["point_cloud"] = str(cloud.relative_to(work))
            if mesh:
                target = output / "mesh.ply"
                command(["poisson_mesher", "--input_path", str(cloud), "--output_path", str(target)])
                if not target.is_file() or not target.stat().st_size:
                    raise RuntimeError("No mesh produced")
                manifest["mesh"] = str(target.relative_to(work))
        manifest["stage"] = "complete"
    except BaseException as error:
        manifest["stage"] = "failed"
        manifest["error"] = str(error)
        raise
    finally:
        save()
    return manifest


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path, help="Directory of camera-group folders")
    parser.add_argument("work", type=Path, help="New output directory (must not exist)")
    parser.add_argument("--masks", type=Path, help="Mirrored mask folders; image.ext.png")
    parser.add_argument("--stationary", action="store_true", help="Nonrotating scene; allow no masks")
    parser.add_argument("--profiles", type=Path, help="JSON with optional intrinsic starting values")
    parser.add_argument("--colmap", default="colmap")
    parser.add_argument("--dense", action="store_true")
    parser.add_argument("--mesh", action="store_true")
    parser.add_argument("--check", action="store_true", help="Inventory only; no execution")
    args = parser.parse_args()
    if not args.masks and not args.stationary:
        parser.error("Rotating parts require masks; use --stationary only for a static scene")
    try:
        if args.check:
            groups = inventory(args.source, args.masks)
            load_profiles(args.profiles, groups)
            print(json.dumps({k: len(v) for k, v in groups.items()}, indent=2))
        else:
            print(json.dumps(reconstruct(args.source, args.work, args.masks, args.profiles,
                                         args.dense, args.mesh, args.colmap), indent=2))
    except (ValueError, OSError, RuntimeError, ImportError, subprocess.CalledProcessError) as error:
        parser.exit(1, f"Reconstruction incomplete: {error}\n")


if __name__ == "__main__":
    main()
