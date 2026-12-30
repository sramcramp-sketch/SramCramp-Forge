"""Build the resource-only AMD64 COFF object used by the Go linker."""
from pathlib import Path
from struct import pack
def w(s):return (s+"\0").encode("utf-16le")
def pad(b):return b+bytes(-len(b)%4)
def block(name,data=b"",kids=(),text=True):
    part=pad(pack("<HHH",0,len(data)//(2 if text else 1),int(text))+w(name))
    part+=data
    for kid in kids:part=pad(part)+kid
    return pack("<H",len(part))+part[2:]
props={"CompanyName":"SramCramp","FileDescription":"SramCramp Forge · Студия автора","FileVersion":"2.1.1.0","InternalName":"SramCrampForge","OriginalFilename":"SramCramp-Forge.exe","ProductName":"SramCramp Forge","ProductVersion":"2.1.1"}
version=block("VS_VERSION_INFO",pack("<13I",0xfeef04bd,0x10000,0x20001,0x10000,0x20001,0x10000,63,0,0x40004,1,0,0,0),[
  block("StringFileInfo",kids=[block("041904B0",kids=[block(k,w(v)) for k,v in props.items()])]),
  block("VarFileInfo",kids=[block("Translation",pack("<HH",0x419,1200),text=False)])
],False)
manifest=b'''<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<assembly xmlns="urn:schemas-microsoft-com:asm.v1" manifestVersion="1.0">
<assemblyIdentity type="win32" name="SramCramp.Forge" version="2.1.1.0" processorArchitecture="amd64"/>
<trustInfo xmlns="urn:schemas-microsoft-com:asm.v3"><security><requestedPrivileges>
<requestedExecutionLevel level="asInvoker" uiAccess="false"/>
</requestedPrivileges></security></trustInfo>
<compatibility xmlns="urn:schemas-microsoft-com:compatibility.v1"><application>
<supportedOS Id="{8e0f7a12-bfb3-4fe8-b9a5-48fd50a15a9a}"/>
</application></compatibility></assembly>'''
icons={}
group=pack('<HHH',0,1,7)
for i,n in enumerate([16,24,32,48,64,128,256],1):
    icons[i]=Path('brand/icons/%d.png'%n).read_bytes()
    group+=pack('<BBBBHHIH',n%256,n%256,0,0,1,32,len(icons[i]),i)
items={3:icons,14:{1:group},16:{1:version},24:{1:manifest}}
raw=bytearray()
leaves=[]
def table(dictionary,level=0):
    base=len(raw)
    raw.extend(pack('<IIHHHH',0,0,0,0,0,len(dictionary))+bytes(8*len(dictionary)))
    for i,(ident,val) in enumerate(dictionary.items()):
        offset=base+16+i*8
        if level<2:
            dest=table(val if level==0 else {1049:val},level+1)|0x80000000
        else:
            dest=len(raw);raw.extend(bytes(16));leaves.append((dest,val))
        raw[offset:offset+8]=pack('<II',ident,dest)
    return base
table(items)
relocs=b''
for pos,val in leaves:
    raw[pos:pos+16]=pack('<IIII',len(raw),len(val),0,0)
    relocs+=pack('<IIH',pos,0,3)
    raw.extend(pad(val))
sym=pack('<8sIhHBB',b'.rsrc',0,1,0,3,0)
header=pack('<HHIIIHH',0x8664,1,0,60+len(raw)+len(relocs),1,0,0)
section=pack('<8sIIIIIIHHI',b'.rsrc',0,0,len(raw),60,60+len(raw),0,len(leaves),0,0x40300040)
Path('app_windows_amd64.syso').write_bytes(header+section+raw+relocs+sym+pack('<I',4))
