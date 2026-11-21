#!/usr/bin/env python3
"""Produce separate standalone and CrazyGames HTML5 bundles without a JS build system."""
from pathlib import Path
import argparse
import re
import shutil
import tempfile
import urllib.request
import zipfile

ROOT = Path(__file__).resolve().parents[1]
PHASER_URL = 'https://cdn.jsdelivr.net/npm/phaser@4.2.1/dist/phaser.js'


def build(target, phaser):
    destination = ROOT / 'dist' / target
    destination.mkdir(parents=True, exist_ok=True)
    # Replace only these generated outputs, never project source files.
    for name in ['src', 'styles', 'assets', 'vendor']:
        path = destination / name
        if path.exists():
            shutil.rmtree(path)
    for name in ['src', 'styles', 'assets']:
        shutil.copytree(ROOT / name, destination / name)
    if target == 'crazygames':
        (destination / 'vendor').mkdir()
        shutil.copyfile(phaser, destination / 'vendor' / 'phaser-4.2.1.js')
    shutil.copyfile(ROOT / 'favicon.ico', destination / 'favicon.ico')
    html = (ROOT / 'index.html').read_text()
    if target == 'crazygames':
        html = html.replace(PHASER_URL, 'vendor/phaser-4.2.1.js')
    config = '    <script>window.MARS_STANDALONE=true;</script>\n'
    if target == 'crazygames':
        config = ('    <script>window.MARS_CRAZYGAMES=true;</script>\n'
                  '    <script src="https://sdk.crazygames.com/crazygames-sdk-v3.js" defer></script>\n')
    html = html.replace('    <script src="src/platform.js"', config + '    <script src="src/platform.js"')
    (destination / 'index.html').write_text(html)
    archive = ROOT / 'dist' / f'destination-mars-{target}.zip'
    with zipfile.ZipFile(archive, 'w', zipfile.ZIP_DEFLATED) as output:
        for file in sorted(destination.rglob('*')):
            if file.is_file():
                output.write(file, file.relative_to(destination))
    print(f'{target}: {destination}\nZIP: {archive}')


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--phaser', type=Path, help='Existing Phaser 4.2.1 JS file for offline packaging')
    parser.add_argument('--target', choices=['standalone', 'crazygames', 'all'], default='all')
    args = parser.parse_args()
    with tempfile.TemporaryDirectory(prefix='destination-mars-build-') as tmp:
        phaser = args.phaser
        if phaser is None and args.target != 'standalone':
            phaser = Path(tmp) / 'phaser.js'
            urllib.request.urlretrieve(PHASER_URL, phaser)
        if phaser is not None and not re.search(rb"VERSION:\s*['\"]4\.2\.1['\"]", phaser.read_bytes()):
            raise ValueError('Expected Phaser 4.2.1; refusing to package a different version')
        for target in (['standalone', 'crazygames'] if args.target == 'all' else [args.target]):
            build(target, phaser)


if __name__ == '__main__':
    main()
