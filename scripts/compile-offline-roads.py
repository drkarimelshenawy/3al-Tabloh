#!/usr/bin/env python3
"""Compile a bounded OSM Overpass extract to a conservative, turn-expanded motorcar graph.
No network access. Unsupported/conditional restrictions exclude participating ways.
Input road data and the compiled database remain subject to ODbL-1.0.
"""
import argparse,collections,datetime,json,math,re

def meters(a,b):
    r=math.pi/180;x=(b[1]-a[1])*r;y=(b[0]-a[0])*r
    h=math.sin(x/2)**2+math.cos(a[1]*r)*math.cos(b[1]*r)*math.sin(y/2)**2
    return 12742000*math.atan2(math.sqrt(h),math.sqrt(max(0,1-h)))

def compile_roads(data,bounds,identifier,name):
    south,west,north,east=bounds
    elements=data['elements'];nodes={e['id']:e for e in elements if e['type']=='node'};ways={e['id']:e for e in elements if e['type']=='way'}
    excluded=set();restrictions=collections.defaultdict(list);restriction_count=0
    valid_restrictions={'no_left_turn','no_right_turn','no_straight_on','no_u_turn','only_left_turn','only_right_turn','only_straight_on','only_u_turn'}
    for rel in (e for e in elements if e['type']=='relation' and e.get('tags',{}).get('type')=='restriction'):
        tags=rel.get('tags',{});members=rel.get('members',[])
        if any(v in re.split(r'[;,\s]+',tags.get('except','')) for v in ['motorcar','motor_vehicle','vehicle']):continue
        rule=tags.get('restriction:motorcar',tags.get('restriction:motor_vehicle',tags.get('restriction','')))
        if not rule:continue
        source=[m['ref'] for m in members if m['role']=='from' and m['type']=='way'];target=[m['ref'] for m in members if m['role']=='to' and m['type']=='way'];via=[m for m in members if m['role']=='via']
        ambiguous=bool(source and target and source[0]==target[0] and rule not in {'no_u_turn','only_u_turn','no_straight_on','only_straight_on'})
        if any(':conditional' in k for k in tags) or rule not in valid_restrictions or len(source)!=1 or len(target)!=1 or len(via)!=1 or via[0]['type']!='node' or ambiguous:
            excluded.update(m['ref'] for m in members if m['type']=='way');continue
        restrictions[(via[0]['ref'],source[0])].append((rule,target[0]));restriction_count+=1
    speeds={'motorway':90,'motorway_link':40,'trunk':70,'trunk_link':35,'primary':50,'primary_link':30,'secondary':40,'secondary_link':25,'tertiary':35,'tertiary_link':25,'unclassified':30,'residential':25,'living_street':10,'service':15,'road':15}
    allowed={'yes','permissive','designated','official'}
    def access(tags):
        for key in ['motorcar','motor_vehicle','vehicle','access']:
            if key in tags:return tags[key] in allowed
        return True
    def point_ok(n):
        if n not in nodes:return False
        node=nodes[n];tags=node.get('tags',{})
        if not(south<=node['lat']<=north and west<=node['lon']<=east):return False
        if not access(tags):return False
        if tags.get('barrier') not in [None,'no','kerb','toll_booth','cattle_grid'] and not any(tags.get(k) in allowed for k in ['motorcar','motor_vehicle','vehicle']):return False
        return True
    directed=[];by_start=collections.defaultdict(list)
    for wid,way in ways.items():
        t=way.get('tags',{});kind=t.get('highway');oneway=t.get('oneway','yes' if t.get('junction')=='roundabout' else 'no')
        if wid in excluded or kind not in speeds or not access(t) or t.get('area')=='yes' or t.get('ford')=='yes' or oneway in ['reversible','alternating'] or any(':conditional' in k for k in t):continue
        unsafe=False
        for key,limit in [('maxheight',2.0),('maxwidth',2.1),('maxweight',3.5)]:
            if key in t and t[key] not in ['none','default']:
                try:unsafe=unsafe or float(t[key])<limit
                except ValueError:unsafe=True
        if unsafe:continue
        speed=speeds[kind];match=re.fullmatch(r'(\d+(?:\.\d+)?)\s*(mph|km/h|kph)?',t.get('maxspeed',''))
        if match:speed=min(130,max(5,float(match[1])*(1.609344 if match[2]=='mph' else 1)))
        seq=way.get('nodes',[])
        for u,v in zip(seq,seq[1:]):
            if not point_ok(u) or not point_ok(v) or u==v:continue
            a=[nodes[u]['lon'],nodes[u]['lat']];b=[nodes[v]['lon'],nodes[v]['lat']];length=meters(a,b)
            if length<0.1:continue
            directions=[(v,u)] if oneway=='-1' else [(u,v)] if oneway in ['yes','1','true'] else [(u,v),(v,u)]
            for start,end in directions:
                index=len(directed);directed.append((start,end,wid,length,length/(speed/3.6),t.get('name:ar',t.get('name',''))[:100]));by_start[start].append(index)
    coords=[[nodes[e[1]]['lon'],nodes[e[1]]['lat']] for e in directed];edges=[]
    for i,incoming in enumerate(directed):
        u,v,from_way,*_=incoming
        for j in by_start[v]:
            _,w,to_way,length,seconds,label=directed[j];legal=True
            for rule,target in restrictions[(v,from_way)]:
                sameway=from_way==target
                target_turn=to_way==target and (w==u if rule.endswith('u_turn') and sameway else w!=u if rule.endswith('straight_on') and sameway else True)
                if rule.startswith('only_') and not target_turn:legal=False
                if rule.startswith('no_') and target_turn:legal=False
            if legal:edges.append([i,j,round(length,2),round(max(.1,seconds+(30 if w==u else 0)),2),label,to_way])
    arrivals={edge[1] for edge in directed}
    for source,outgoing in by_start.items():
        if source in arrivals:continue
        index=len(coords);coords.append([nodes[source]['lon'],nodes[source]['lat']])
        for j in outgoing:
            _,_,way,length,seconds,label=directed[j];edges.append([index,j,round(length,2),round(max(.1,seconds),2),label,way])
    if len(coords)>50000 or len(edges)>200000:raise ValueError('region exceeds runtime bounds; select a smaller area')
    named={}
    for road in directed:
        u,v,wid,_,_,label=road
        if not label or wid in named:continue
        tags=ways[wid].get('tags',{});named[wid]={'name':label,'nameEn':tags.get('name:en','')[:100],'location':[nodes[v]['lon'],nodes[v]['lat']]}
    places=list(named.values())[:10000]
    timestamp=data.get('osm3s',{}).get('timestamp_osm_base','')
    if not timestamp:raise ValueError('OSM snapshot timestamp required')
    return {'schema':'tabloh-offline-roads/1','profile':'motorcar-directed-turn-aware','id':identifier,'name':name,'source':'https://overpass-api.de/api/interpreter','license':'ODbL-1.0 https://opendatacommons.org/licenses/odbl/1.0/','attribution':'© OpenStreetMap contributors — https://www.openstreetmap.org/copyright','updated':timestamp[:10],'osmTimestamp':timestamp,'bounds':[west,south,east,north],'coverage':'Bounded motorcar QA region. Not a governorate. Unknown/conditional restrictions and private access are conservatively excluded. No live traffic. Road signs take precedence.','limits':{'maxVehicleHeightM':2.0,'maxVehicleWidthM':2.1,'maxVehicleWeightT':3.5,'viaNodeRestrictions':restriction_count,'conservativelyExcludedWays':len(excluded)},'places':places,'nodes':coords,'edges':edges}

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('source');p.add_argument('target');p.add_argument('--bounds',type=float,nargs=4,required=True,metavar=('SOUTH','WEST','NORTH','EAST'));p.add_argument('--id',required=True);p.add_argument('--name',required=True);args=p.parse_args()
    with open(args.source) as f:data=json.load(f)
    result=compile_roads(data,args.bounds,args.id,args.name)
    with open(args.target,'w') as f:json.dump(result,f,ensure_ascii=False,separators=(',',':'))
    print(json.dumps({'nodes':len(result['nodes']),'edges':len(result['edges']),'limits':result['limits']}))
