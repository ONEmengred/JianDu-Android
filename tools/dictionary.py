"""Build local lookup shards from the verified ECDICT CSV, without running npm hooks."""
from pathlib import Path
import sys,hashlib,tarfile,io,csv,re,base64,json,string
base=Path(__file__).resolve().parent.parent
archive=Path(sys.argv[1]) if len(sys.argv)>1 else base/'.dsh/ecdict.tgz'
digest=base64.b64encode(hashlib.sha512(archive.read_bytes()).digest()).decode()
if digest!='nFlK3dCARkW9/RbJSqFGVbXwKMX88dqBNf7C3GXpWsGX0omsHkfrYm2L+aNyD+ocK/3J85xrZaplh3oA6uG0Zg==': raise ValueError('ECDICT hash mismatch')
out=base/'web/lex'; out.mkdir(exist_ok=True,parents=True)
words={}; forms={}; priority={}
with tarfile.open(archive) as tar:
    (out/'LICENSE-npm.txt').write_bytes(tar.extractfile('package/LICENSE').read())
    reader=csv.DictReader(io.TextIOWrapper(tar.extractfile('package/assets/ecdict.csv'), encoding='utf-8-sig',newline=''))
    print('fields',reader.fieldnames)
    for row in reader:
        key=row['word'].lower().strip()
        if not re.fullmatch(r"[a-z][a-z'-]{0,29}",key): continue
        rank=min([int(x) for x in [row.get('frq'),row.get('bnc')] if x and x.isdigit() and int(x)>0] or [999999])
        # Use headwords with frequency data, tagged course vocabulary or common stars.
        if rank>65000 and not row.get('tag') and not int(row.get('collins') or '0') and not int(row.get('oxford') or '0'): continue
        gloss=(row.get('translation') or '').replace('\\n','\n').strip()
        gloss='\n'.join(s.strip() for s in gloss.splitlines() if s.strip())
        if not gloss: continue
        score=(row['word']!=key,rank)
        if key in priority and priority[key]<=score: continue
        priority[key]=score
        words[key]=[(row.get('phonetic') or '')[:90],gloss[:440],row.get('pos') or '']
        for item in (row.get('exchange') or '').split('/'):
            tag,_,val=item.partition(':'); val=val.lower()
            if tag in ('p','d','i','3','r','t','s') and val!=key and re.fullmatch(r'[a-z]{2,30}',val):
                if val not in forms or priority[key]<priority[forms[val]]: forms[val]=key
    print('headwords',len(words),'forms',len(forms))
    if len(words)<15000: raise ValueError('Unexpected vocabulary size')
    for letter in string.ascii_lowercase:
        data={k:v for k,v in words.items() if k.startswith(letter)}
        for k,v in forms.items():
            if k.startswith(letter) and k not in data: data[k]=v
        (out/(letter+'.js')).write_text('window.LEX.'+letter+'='+json.dumps(data,ensure_ascii=False,separators=(',',':'))+';\n', encoding='utf-8')
    (out/'info.js').write_text('window.lexCount='+str(len(words))+';\n',encoding='utf-8')
    print('check', {k:words.get(k) or forms.get(k) for k in ('measure','river','banks','address','went','the','reading')})
license_json=base/'.dsh/ecdict-license.json'
if license_json.is_file(): (out/'LICENSE-ECDICT.txt').write_bytes(base64.b64decode(json.loads(license_json.read_text(encoding='utf-8'))['content']))
