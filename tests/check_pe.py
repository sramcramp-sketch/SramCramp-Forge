"""Check a Windows x64 GUI build structurally, without running it."""
import pathlib, struct, sys

def check(data):
    def require(ok,message):
        if not ok:
            raise ValueError(message)
    require(data[:2]==b'MZ','DOS signature')
    off=struct.unpack_from('<I',data,60)[0]
    sig,arch,count,_,_,_,size,flags=struct.unpack_from('<4sHHIIIHH',data,off)
    require(sig==b'PE\0\0' and arch==0x8664 and flags&2 and not flags&8192,'expected x64 executable')
    head=off+24
    require(0<count<=96 and size>=112 and struct.unpack_from('<H',data,head)[0]==523,'PE32+')
    require(struct.unpack_from('<H',data,head+68)[0]==2,'expected Windows GUI')
    entry=struct.unpack_from('<I',data,head+16)[0]
    executable=False
    names=[]
    for i in range(count):
        pos=head+size+40*i
        name,vsize,va,n,raw=struct.unpack_from('<8sIIII',data,pos)
        names.append(name.rstrip(b'\0').decode('ascii','replace'))
        require(raw+n<=len(data),'truncated section '+names[-1])
        if va<=entry<va+min(vsize,n) and struct.unpack_from('<I',data,pos+36)[0]&0x20000000:
            executable=True
    require(executable,'entry point')
    return names

if __name__=='__main__':
    try:
        p=pathlib.Path(sys.argv[1])
        names=check(p.read_bytes())
        print('PE32+ GUI x64',p.stat().st_size,'bytes',', '.join(names))
    except (OSError,ValueError,struct.error,IndexError) as err:
        sys.exit('Invalid file or missing path: '+str(err))
