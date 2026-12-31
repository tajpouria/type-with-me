import re,sys,base64,array
root,out=sys.argv[1:3]
s=open(root+'/packs.blood').read()
clips=[tuple(map(int,m)) for m in re.findall(r'\[(\d+), (\d+), (\d+)\]',s)]
raw=b''.join(open(root+'/'+f,'rb').read()[44:] for f in re.findall(r'"(sounds/[^"]+)"',open(root+'/sounds.c').read()))
want=[12]
cap={0:8,1:2,2:1,3:1}
res={};at=0
for p,k,n in clips:
    if p in want:
        l=res.setdefault(p,[])
        if sum(1 for c in l if c[0]==k)<cap.get(k,0):
            a=array.array('h',raw[at:at+n*2]);m=n*2//3
            b=array.array('h',(int(a[i*3//2]+(a[min(i*3//2+1,n-1)]-a[i*3//2])*(0.5 if i%2 else 0)) for i in range(m)))
            l.append((k,base64.b64encode(b.tobytes()).decode()))
    at+=n*2
assert at==len(raw)
open(out,'w',newline='\n').write('SOUNDS({'+','.join('%d:[%s]'%(p,','.join('[%d,"%s"]'%c for c in l)) for p,l in res.items())+'})\n')
