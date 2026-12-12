from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

root = Path(__file__).resolve().parent
output = root / 'dist' / 'cardroom-github.zip'
with ZipFile(output, 'w', ZIP_DEFLATED) as archive:
    for name in ['dist', '.github', 'README.md', 'package_source.py']:
        entry = root / name
        for item in sorted(entry.rglob('*')) if entry.is_dir() else [entry]:
            if item.is_file() and item != output:
                archive.write(item, item.relative_to(root))
