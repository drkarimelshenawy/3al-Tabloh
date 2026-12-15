import importlib.util,pathlib,unittest
spec=importlib.util.spec_from_file_location('compiler',pathlib.Path(__file__).resolve().parents[1]/'scripts/compile-offline-roads.py');compiler=importlib.util.module_from_spec(spec);spec.loader.exec_module(compiler)
class CompilerTest(unittest.TestCase):
 def data(self):
  return {'osm3s':{'timestamp_osm_base':'2026-11-30T00:00:00Z'},'elements':[
   {'type':'node','id':1,'lat':30,'lon':31}, {'type':'node','id':2,'lat':30,'lon':31.001}, {'type':'node','id':3,'lat':30.001,'lon':31.001}, {'type':'node','id':4,'lat':30,'lon':31.002},
   {'type':'way','id':10,'nodes':[1,2],'tags':{'highway':'residential','oneway':'yes'}}, {'type':'way','id':20,'nodes':[2,3],'tags':{'highway':'residential','oneway':'yes'}}, {'type':'way','id':30,'nodes':[2,4],'tags':{'highway':'residential','oneway':'yes'}},
   {'type':'relation','id':50,'tags':{'type':'restriction','restriction':'no_left_turn'},'members':[{'role':'from','type':'way','ref':10},{'role':'via','type':'node','ref':2},{'role':'to','type':'way','ref':20}]}
  ]}
 def compile(self,data):return compiler.compile_roads(data,[29.9,30.9,30.1,31.1],'fixture','Synthetic tests only')
 def test_restricted_turn_is_not_an_edge_but_straight_is(self):
  graph=self.compile(self.data());pairs={(e[0],e[1]) for e in graph['edges']};self.assertNotIn((0,1),pairs);self.assertIn((0,2),pairs)
  self.assertIn([31,30],graph['nodes'],'A one-way source needs a start vertex')
 def test_conditional_restrictions_exclude_participating_ways(self):
  data=self.data();data['elements'][-1]['tags']['restriction:conditional']='no_left_turn @ (Mo-Fr)';graph=self.compile(data);self.assertEqual(graph['limits']['conservativelyExcludedWays'],2)
  self.assertFalse(any(e[5] in [10,20] for e in graph['edges']))
 def test_private_road_is_not_routable(self):
  data=self.data();data['elements'][6]['tags']['access']='private';graph=self.compile(data);self.assertFalse(any(e[5]==30 for e in graph['edges']))
 def test_clipped_way_keeps_inside_segments_without_bridging_a_gap(self):
  data=self.data()
  data['elements']=data['elements'][:4]+[{'type':'way','id':70,'nodes':[90,1,2,91,3,4,92],'tags':{'highway':'residential'}}]
  graph=self.compile(data)
  pairs={(tuple(graph['nodes'][a]),tuple(graph['nodes'][b])) for a,b,*_ in graph['edges']}
  self.assertIn(((31,30),(31.001,30)),pairs)
  self.assertIn(((31.001,30.001),(31.002,30)),pairs)
  self.assertNotIn(((31.001,30),(31.001,30.001)),pairs)
if __name__=='__main__':unittest.main()
