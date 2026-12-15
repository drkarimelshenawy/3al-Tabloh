import gzip
import hashlib
import importlib.util
import json
import sqlite3
import tarfile
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace

ROOT = Path(__file__).resolve().parents[1]


def module(name):
    spec = importlib.util.spec_from_file_location(name, ROOT / 'scripts' / (name + '.py'))
    result = importlib.util.module_from_spec(spec); spec.loader.exec_module(result)
    return result


search = module('prepare-egypt-search')
routing = module('prepare-egypt-routing')


def polygon(code, w, s, e, n):
    return {'type': 'Feature', 'properties': {'shapeISO': code.upper(), 'shapeName': code},
            'geometry': {'type': 'Polygon', 'coordinates': [[[w,s],[e,s],[e,n],[w,n],[w,s]]]}}


def feature(x, y, tags):
    return {'type': 'Feature', 'properties': tags, 'geometry': {'type': 'Point', 'coordinates': [x, y]}}


class DataPrepTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory(); self.root = Path(self.tmp.name)
        self.addCleanup(self.tmp.cleanup)
        self.boundary = self.root / 'bounds.json'
        self.boundary.write_text(json.dumps({'features': [polygon('eg-c',31,29,32,31), polygon('eg-gz',30,29,31,31)]}))
        self.src = self.root / 'source.seq'
        self.records = [feature(31.2,30.1,{'name:ar':'الطَّيبي','name:en':'Taybi','amenity':'pharmacy','addr:suburb':'محطة الرمل'}),
                        feature(30.2,30.1,{'name':'Giza Road','highway':'primary'}),
                        feature(31.3,30.1,{'addr:street':'شارع النيل','addr:housenumber':'١٢'}),
                        feature(31,30.1,{'name':'Boundary','amenity':'fuel'}),
                        feature(34,30.1,{'name':'Outside','amenity':'fuel'}),
                        feature(31.1,30.1,{'name':'Irrelevant'})]
        self.write_records()

    def write_records(self):
        self.src.write_text('\n'.join('\x1e'+json.dumps(r,ensure_ascii=False) for r in self.records+[self.records[0]]))

    def build(self):
        return search.build(self.src,self.boundary,self.root/'out','https://example.invalid/source','2026-12-15',{'c','gz'})

    def database(self, key):
        pack=self.root/'out'/(key+'-search-20261215')
        m=json.loads((pack/'manifest.json').read_text())
        zipped=b''
        for c in m['chunks']:
            b=(pack/c['file']).read_bytes(); self.assertEqual(len(b),c['bytes']);self.assertEqual(hashlib.sha256(b).hexdigest(),c['sha256']);zipped+=b
        self.assertEqual(hashlib.sha256(zipped).hexdigest(),m['compressed']['sha256'])
        raw=gzip.decompress(zipped);self.assertEqual(hashlib.sha256(raw).hexdigest(),m['database']['sha256'])
        dest=self.root/(key+'.db');dest.write_bytes(raw)
        db=sqlite3.connect(dest);self.addCleanup(db.close);return db

    def test_partition_and_fts(self):
        self.assertEqual([r['records'] for r in self.build()],[3,2])
        db=self.database('eg-c')
        q=search.normalized('صيدلية الطيبي محطة الرمل')
        self.assertEqual(db.execute('SELECT p.name FROM search s JOIN places p ON p.id=s.docid WHERE search MATCH ?', (q,)).fetchall(), [('الطَّيبي',)])
        self.assertEqual(db.execute('SELECT count(*) FROM search WHERE search MATCH ?',('شارع النيل 12',)).fetchone()[0],1)
        self.assertEqual(db.execute('SELECT count(*) FROM search WHERE search MATCH ?',('شارع النيل 13',)).fetchone()[0],0)
        self.assertEqual(self.database('eg-gz').execute('SELECT count(*) FROM search WHERE search MATCH ?',('Boundary',)).fetchone()[0],1)
        self.assertEqual(db.execute('SELECT count(*) FROM search WHERE search MATCH ?',('Outside',)).fetchone()[0],0)

    def test_missing_region_atomic(self):
        self.records=[self.records[0]];self.write_records()
        with self.assertRaises(ValueError):self.build()
        self.assertFalse((self.root/'out').exists())

    def test_no_overwrite(self):
        self.build()
        with self.assertRaises(FileExistsError):self.build()

    def test_exact_governorates(self):
        with self.assertRaises(ValueError):search.regions_from(self.boundary)

    def test_probe_validation(self):
        p=self.root/'probes.json'
        p.write_text(json.dumps([{'name':'only auto','costing':'auto','points':[[31,30],[32,30]]}]))
        with self.assertRaises(ValueError):routing.probes_from(p)
        cases=[{'name':'auto','costing':'auto','points':[[31,30],[32,30]]},{'name':'motorcycle','costing':'motorcycle','points':[[31,30],[31.5,30],[32,30]]}]
        p.write_text(json.dumps(cases));self.assertEqual(routing.probes_from(p),cases)

    def test_graph_stage_with_mock_actor(self):
        tiles=self.root/'tiles';tiles.mkdir();tile=tiles/'tile.gph';tile.write_bytes(b'fixture, not actual Valhalla graph')
        # Mock only engine and tile selection; actual archive, compression, SHA and manifests are exercised.
        helper=SimpleNamespace(select_graph_files=lambda d,b:[tile],stable_info=lambda i:i,decode_polyline6=lambda s:json.loads(s),describe=search.describe,ATTRIBUTION=search.ATTRIBUTION)
        cases=[{'name':'auto','costing':'auto','points':[[31,30],[32,30]]},{'name':'motorcycle','costing':'motorcycle','points':[[31,30],[31.5,30],[32,30]]}]
        p=self.root/'probes.json';p.write_text(json.dumps(cases))
        def actor_factory(raw):
            with tarfile.open(raw) as t:self.assertEqual(t.getnames(),['tile.gph'])
            def route(req):
                points=[[p['lon'],p['lat']] for p in req['locations']]
                return {'trip':{'legs':[{'shape':json.dumps([a,b]),'maneuvers':[{}]} for a,b in zip(points,points[1:])],'summary':{'length':10,'time':120}}}
            return SimpleNamespace(route=route)
        from unittest.mock import patch
        dest=self.root/'routing-test'
        with patch.object(routing,'load_helper',return_value=helper),patch.object(routing,'boxes_from',return_value=[(30,29,32,31)]):
            m=routing.build(tiles,self.boundary,p,dest,'https://example.invalid/graph','a'*64,'2026-12-15',{'eg-c','eg-gz'},actor_factory)
        data=b''.join((dest/c['file']).read_bytes() for c in m['chunks'])
        self.assertEqual(hashlib.sha256(data).hexdigest(),m['graph']['sha256'])
        self.assertEqual(hashlib.sha256(gzip.decompress(data)).hexdigest(),m['graph']['installedSha256'])
        self.assertEqual([c['legs'] for c in m['hostProbes']],[1,2])
        self.assertEqual(m['schema'],'tabloh-routing-graph/1')

    def test_graph_wrong_endpoint_rejected(self):
        case={'name':'bad','costing':'auto','points':[[31,30],[32,30]]}
        actor=SimpleNamespace(route=lambda q:{'trip':{'legs':[{'shape':'x','maneuvers':[{}]}],'summary':{'length':10,'time':120}}})
        helper=SimpleNamespace(decode_polyline6=lambda _: [[30,30],[32,30]])
        with self.assertRaises(ValueError):routing.verify_routes(actor,[case],helper)


if __name__=='__main__':unittest.main()
