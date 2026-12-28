# Builds docs/sites/ from the Common Crawl host graph edges (cc/): one row per site: which dead kinds it still links to, split into 512 small files by a hash of the name
import csv,collections,os
g={}; 
for l in open('cc/ids.tsv'): 
    i,k,h=l.rstrip('\n').split('\t')
    # z-* hosts served scripts, mostly the old country redirect, so they say nothing about boxes.
    if not h.split('.')[-1].startswith('z-') and '.z-' not in h: g[i]=k
order=['amz_widget','amz_pixel','astore','indiebound','bookdepository','shareasale','shrsl','zanox','gan','wordery']
bit={k:1<<i for i,k in enumerate(order)}
name={}
for l in open('cc/names.tsv'): i,h=l.rstrip('\n').split('\t'); name[i]='.'.join(reversed(h.split('.')))
m=collections.defaultdict(int)
for l in open('cc/all_edges.tsv'):
    s,d=l.split(); 
    if d in g and s in name:
        h=name[s]; h=h[4:] if h.startswith('www.') else h
        m[h]|=bit[g[d]]
def fnv(s):
    x=2166136261
    for c in s.encode(): x=((x^c)*16777619)&0xffffffff
    return x%512
sh=collections.defaultdict(list)
for h,b in m.items(): sh[fnv(h)].append(f'{h} {b}')
os.makedirs('docs/sites',exist_ok=True)
for i in range(512): open(f'docs/sites/{i}.txt','w').write('\n'.join(sorted(sh[i]))+'\n')
c=collections.Counter()
for b in m.values():
    for k in order: c[k]+=bool(b&bit[k])
print(len(m),c)
