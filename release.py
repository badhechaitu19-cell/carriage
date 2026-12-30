"""Build clean archives in a fresh version directory. Never replace an archive."""
import hashlib
from pathlib import Path
import re
import shutil
import subprocess
import sys
import zipfile

root = Path(__file__).resolve().parent
version = (root / 'VERSION').read_text().strip()
if not re.fullmatch(r'\d+\.\d+\.\d+(?:-[a-z0-9.]+)?', version):
    raise ValueError('Invalid VERSION')
dest = (Path(sys.argv[1]) if len(sys.argv)>1 else root/'releases')/version
dest.mkdir(parents=True,exist_ok=True)
subprocess.run(['node','build.mjs'],cwd=root,check=True)
if version not in (root/'public/sw.js').read_text(encoding='utf8'):
    raise ValueError('Update service worker version first')
shared = ['public','functions','relay','wrangler.toml','LICENSE','VERSION']
source = ['.github','README.md','CHANGELOG.md','CONTRIBUTING.md','SECURITY.md','screenshots','src','tests','build.mjs','release.py','.gitignore']
for kind, names in [('web',shared),('github',shared+source)]:
    target = dest / f'carriage-{kind}-{version}.zip'
    if target.exists():
        raise FileExistsError(target)
    files = []
    for name in names:
        base = root/name
        for file in sorted(base.rglob('*')) if base.is_dir() else [base]:
            rel = file.relative_to(root)
            if any(p in {'.wrangler','.git','node_modules','__pycache__'} or p.startswith(('.env','.dev.vars')) for p in rel.parts):
                continue
            if not file.is_dir():
                files.append(file)
    if kind=='web':
        folder=dest/'carriage-web'
        for path in files:
            out=folder/path.relative_to(root)
            out.parent.mkdir(parents=True,exist_ok=True)
            shutil.copyfile(path,out)
    with zipfile.ZipFile(target,'x',compression=zipfile.ZIP_DEFLATED,compresslevel=9) as z:
        for path in files:
            z.write(path,path.relative_to(root).as_posix())
    with zipfile.ZipFile(target) as z:
        assert z.testzip() is None
        for path in files:
            assert path.read_bytes()==z.read(path.relative_to(root).as_posix())
    print(target, len(files), hashlib.sha256(target.read_bytes()).hexdigest())
