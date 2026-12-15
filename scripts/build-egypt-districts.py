"""python scripts/build-egypt-districts.py egypt-261214.osm.pbf (requires osmium).
Geofabrik Egypt OSM extract. ODbL 1.0. No network or user data.
"""
import gzip, hashlib, json, pathlib, runpy, sys
import osmium

source = 'https://download.geofabrik.de/africa/egypt/egypt-261214.osm.pbf'
districts = {
    'raml': ('محطة الرمل · الإسكندرية', 'Raml Station · Alexandria', 29.900, 31.201),
    'smouha': ('سموحة · الإسكندرية', 'Smouha · Alexandria', 29.947, 31.215),
    'tahrir': ('التحرير · القاهرة', 'Tahrir · Cairo', 31.236, 30.045),
    'mansoura': ('وسط المنصورة', 'Central Mansoura', 31.378, 31.041),
    'aswan': ('وسط أسوان', 'Central Aswan', 32.899, 24.092),
}
compile_roads = runpy.run_path(str(pathlib.Path(__file__).with_name('compile-offline-roads.py')))['compile_roads']
target = pathlib.Path('assets/offline-regions')
target.mkdir(exist_ok=True)
catalog = []

def output(data, kind, en):
    raw = json.dumps(data, ensure_ascii=False, separators=(',', ':')).encode()
    buf = gzip.compress(raw, compresslevel=9, mtime=0)
    path = target / (data['id']+'.roads')
    path.write_bytes(buf)
    catalog.append(dict(id=data['id'], name=data['name'], en=en, kind=kind, bounds=data['bounds'],
                        updated=data['updated'], url='/'+str(path), compression='gzip', bytes=len(buf),
                        expandedBytes=len(raw), sha256=hashlib.sha256(buf).hexdigest(),
                        count=len(data['places'] if kind=='search' else data['edges'])))
    print(path, len(buf), catalog[-1]['count'])

def place(tags, x, y):
    name = tags.get('name:ar') or tags.get('name') or tags.get('name:en') or tags.get('addr:street')
    kind = next((tags[k] for k in ('amenity','shop','tourism','healthcare','historic','railway','leisure','office','place','highway') if k in tags), '')
    number = tags.get('addr:housenumber', '')
    if not name or not (kind or number) or tags.get('access')=='private':
        return
    aliases = dict.fromkeys(tags.get(k) for k in ('name','name:en','alt_name','short_name','brand','addr:street','addr:suburb','addr:city'))
    return [name[:150], ' '.join(a for a in aliases if a and a!=name)[:350], kind[:50], number[:24], x, y]

def main(path):
    with open(path,'rb') as f:
        if hashlib.file_digest(f,'md5').hexdigest()!='bc3dfb3e739e15a3b0aef2c9c19329a6':
            raise ValueError('Unexpected Geofabrik snapshot')
    processor = osmium.FileProcessor(path)
    stamp = processor.header.get('osmosis_replication_timestamp') or '2026-12-14'
    nodes, ways, restrictions = {}, {}, []
    places = {key:[] for key in districts}
    for obj in processor:
        if obj.is_node():
            x,y = obj.location.lon, obj.location.lat
            if not (29.88<x<32.92 and 24.07<y<31.24):
                continue
            for key,(_,_,cx,cy) in districts.items():
                if abs(cx-x)<=.012 and abs(cy-y)<=.010:
                    tags = dict(obj.tags)
                    nodes[obj.id] = dict(type='node', id=obj.id, lon=x, lat=y, tags=tags)
                    row = place(tags,x,y)
                    if row:
                        places[key].append(row)
        elif obj.is_way():
            if 'highway' not in obj.tags and not any(k in obj.tags for k in ('name','name:ar','name:en','addr:housenumber')):
                continue
            refs = [n.ref for n in obj.nodes]
            if not refs or not any(n in nodes for n in refs):
                continue
            tags = dict(obj.tags)
            if 'highway' in tags:
                ways[obj.id] = dict(type='way',id=obj.id,nodes=refs,tags=tags)
            if not all(i in nodes for i in refs):
                continue
            mid = nodes[refs[len(refs)//2]]
            x,y = mid['lon'],mid['lat']
            row = place(tags,x,y)
            if row:
                for key,(_,_,cx,cy) in districts.items():
                    if abs(cx-x)<=.012 and abs(cy-y)<=.010:
                        places[key].append(row)
        elif obj.is_relation() and obj.tags.get('type')=='restriction' and any(m.type=='w' and m.ref in ways for m in obj.members):
            restrictions.append(dict(type='relation', id=obj.id, tags=dict(obj.tags), members=[
                dict(type={'w':'way','n':'node','r':'relation'}[m.type], ref=m.ref, role=m.role) for m in obj.members]))
    for key,(name,en,x,y) in districts.items():
        local = {i:n for i,n in nodes.items() if abs(n['lon']-x)<=.008 and abs(n['lat']-y)<=.007}
        # Keep the original sequence. The compiler checks BOTH endpoints for
        # each pair. Filtering the sequence itself would bridge missing nodes.
        roads = [w for w in ways.values() if any(i in local for i in w['nodes'])]
        ids = {w['id'] for w in roads}
        relevant = [r for r in restrictions if any(m['type']=='way' and m['ref'] in ids for m in r['members'])]
        data = dict(elements=list(local.values())+roads+relevant, osm3s=dict(timestamp_osm_base=stamp))
        graph = compile_roads(data,[y-.007,x-.008,y+.007,x+.008], 'eg-'+key, name)
        graph['source'] = source
        search = {k:graph[k] for k in ('source','attribution','license','updated','name')}
        search.update(schema='tabloh-search/1', id='poi-'+key, bounds=[x-.012,y-.010,x+.012,y+.010], places=places[key])
        output(search,'search',en)
        output(graph,'roads',en)
    (target.parent/'egypt-districts.js').write_text('globalThis.TablohDistricts = '+json.dumps(catalog,ensure_ascii=False,indent=2)+';\n')

if __name__ == '__main__':
    main(sys.argv[1])
