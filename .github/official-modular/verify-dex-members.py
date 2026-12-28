#!/usr/bin/env python3
import zipfile,struct,re,sys,json,pathlib,collections
NO=0xffffffff
class Dex:
 def __init__(self,b):
  self.b=b
  u=self.u; h=self.h
  self.s=[]
  for i in range(u(56)):
   p=u(u(60)+4*i);_,p=self.leb(p)
   self.s.append(b[p:b.index(0,p)].decode('utf-8','replace'))
  self.t=[self.s[u(u(68)+4*i)] for i in range(u(64))]
  self.p=[]
  for i in range(u(72)):
   p=u(76)+12*i; self.p.append((self.t[u(p+4)],self.typelist(u(p+8))))
  self.f=[]
  for i in range(u(80)):
   p=u(84)+8*i;self.f.append((self.t[h(p)],self.s[u(p+4)],self.t[h(p+2)]))
  self.m=[]
  for i in range(u(88)):
   p=u(92)+8*i;self.m.append((self.t[h(p)],self.s[u(p+4)],self.p[h(p+2)]))
 def u(self,p):return struct.unpack_from('<I',self.b,p)[0]
 def h(self,p):return struct.unpack_from('<H',self.b,p)[0]
 def leb(self,p):
  v=0
  for s in range(0,35,7):
   c=self.b[p];p+=1;v|=(c&127)<<s
   if not c&128:return v,p
  raise ValueError('uleb overflow')
 def typelist(self,p):
  return tuple(self.t[self.h(p+4+2*i)] for i in range(self.u(p))) if p else ()
 def defs(self):
  u=self.u; out={}
  for i in range(u(96)):
   p=u(100)+32*i
   cls=self.t[u(p)]
   sup=self.t[u(p+8)] if u(p+8)!=NO else None
   parents=tuple(x for x in (sup,)+self.typelist(u(p+12)) if x)
   data=u(p+24);fields=set();methods=set()
   if data:
    counts=[]
    for _ in range(4):
     n,data=self.leb(data);counts.append(n)
    for n in counts[:2]:
     idx=0
     for _ in range(n):
      delta,data=self.leb(data);idx+=delta;_,data=self.leb(data);fields.add(self.f[idx][1:])
    for n in counts[2:]:
     idx=0
     for _ in range(n):
      delta,data=self.leb(data);idx+=delta;_,data=self.leb(data);_,data=self.leb(data);methods.add(self.m[idx][1:])
   out[cls]=(parents,fields,methods)
  return out
def read(apk):
 defs={};fields=set();methods=set()
 with zipfile.ZipFile(apk) as z:
  for n in z.namelist():
   if re.fullmatch(r'classes\d*\.dex',n):
    d=Dex(z.read(n));defs.update(d.defs());fields.update(d.f);methods.update(d.m)
 return defs,fields,methods
def audit(apks):
 defs={};fields=set();methods=set()
 for apk in apks:
  d,f,m=read(apk);defs.update(d);fields.update(f);methods.update(m)
 def resolves(cls,member,kind,visited=None):
  if visited is None:visited=set()
  if cls in visited:return False
  visited.add(cls)
  if cls not in defs:
   # Object contains only these methods; anything else is not an inherited match.
   if cls=='Ljava/lang/Object;':
    return kind==2 and member[0] in {'<init>','getClass','hashCode','equals','clone','toString','notify','notifyAll','wait','finalize'}
   return None
  parents,fs,ms=defs[cls]
  if member in (fs if kind==1 else ms):return True
  if kind==2 and member[0] in ('<init>','<clinit>'):return False
  values=[resolves(p,member,kind,visited.copy()) for p in parents]
  if True in values:return True
  if None in values:return None
  return False
 report={'missing_class_references':[],'definite_missing_members':[],'unresolved_external_inheritance':[]}
 for kind,refs in [(1,fields),(2,methods)]:
  for cls,name,signature in sorted(refs,key=str):
   if not cls.startswith(('Lcom/altabloh/app/','Lch/deletescape/lawnchair/','Lch/deletescape/wallpaperpicker/')):continue
   if cls not in defs:
    report['missing_class_references'].append(cls);continue
   result=resolves(cls,(name,signature),kind)
   if result is False:report['definite_missing_members'].append((cls,name,signature))
   if result is None:report['unresolved_external_inheritance'].append((cls,name,signature))
 report['missing_class_references']=sorted(set(report['missing_class_references']))
 return report
if __name__=='__main__': print(json.dumps(audit(sys.argv[1:]),indent=2))
