from pathlib import Path
import subprocess, json
revision=subprocess.check_output(['git','rev-parse','FETCH_HEAD'],text=True).strip()
files=subprocess.check_output(['git','ls-tree','--name-only',revision],text=True).splitlines()
routes={}
count=0
for name in files:
    extension=Path(name).suffix.lower()
    if extension=='.glb':
        target=Path('web/public/models/fighters')/name
    elif extension=='.fbx':
        target=Path('web/public/models/animations')/name
    elif extension in ['.jpg','.jpeg']:
        target=Path('web/public/images/fighters')/name
    elif extension=='.mp4':
        target=Path('web/public/video/introvideo.mp4')
    else:
        continue
    target.parent.mkdir(parents=True,exist_ok=True)
    with target.open('wb') as output:
        subprocess.run(['git','show',revision+':'+name],stdout=output,check=True)
    routes['/'+str(target.relative_to('web/public'))]=name
    count+=1
Path('scripts/root-asset-source.json').write_text(json.dumps({'revision':revision,'routes':routes},indent=2)+'\n')
print('Imported',count,'root assets from',revision)
