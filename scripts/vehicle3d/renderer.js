// Build with three 0.180.0 and esbuild --bundle --minify --format=esm.
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';

// Mint is a fused scan. Rotate only the wheel faces inside the tyre walls.
function rig(mesh){
 const g=mesh.geometry, pos=g.attributes.position, groups=[[],[],[],[],[]];
 const hubs=[[-1,-.534],[1,-.534],[-1,.582],[1,.582]];
 for(let i=0;i<g.index.count;i+=3){
  const ids=[0,1,2].map(k=>g.index.getX(i+k));
  const center=new T.Vector3();
  ids.forEach(j=>center.add(new T.Vector3().fromBufferAttribute(pos,j)));
  const {x,y,z}=center.divideScalar(3);
  const wheel=hubs.findIndex(([sign,axle])=>sign*x>.306&&Math.hypot(y+.174,z-axle)<.119);
  groups[wheel+1].push(...ids);
 }
 g.setIndex(groups[0]);
 return hubs.map(([,z],i)=>{
  const geo=new T.BufferGeometry();
  for(const [name,attr] of Object.entries(g.attributes))geo.setAttribute(name,attr);
  geo.setIndex(groups[i+1]);
  const hub=new T.Group(),rim=new T.Mesh(geo,mesh.material);
  hub.position.set(0,-.174,z);rim.position.copy(hub.position).negate();
  mesh.add(hub);hub.add(rim);return hub
 })
}
export async function create(bytes,mint){
 const loader=new GLTFLoader();
 loader.register(parser=>{parser.textureLoader=new T.TextureLoader(parser.options.manager);return {name:'TablohImageLoader'}});
 const {scene:model}=await loader.parseAsync(bytes,'');
 if(mint&&!model.children[0]?.material?.map)throw Error('model texture unavailable');
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(29,1,.01,50);
 const renderer=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.02;
 const pmrem=new T.PMREMGenerator(renderer),room=new RoomEnvironment();
 const env=pmrem.fromScene(room,.035);room.dispose();pmrem.dispose();scene.environment=env.texture;
 const wheels=[],paint=new T.Color();
 const parts=[];model.traverse(o=>{if(o.isMesh)parts.push(o)});
 for(const part of parts){
  if(mint)wheels.push(...rig(part));
  else if(/^wheel/i.test(part.name))wheels.push(part);
  const m=part.material;
  if(!mint&&!/^paint/i.test(m.name))continue;
  m.onBeforeCompile=shader=>{
   shader.uniforms.bodyTint={value:paint};
   shader.fragmentShader='uniform vec3 bodyTint;\n'+shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
    float hi=max(diffuseColor.r,max(diffuseColor.b,diffuseColor.g));
    float lo=min(diffuseColor.r,min(diffuseColor.b,diffuseColor.g));
    float mask=smoothstep(.22,.6,lo)*(1.-smoothstep(.1,.32,hi-lo));
    diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*bodyTint,mask);`);
  };
 }
 const bounds=new T.Box3().setFromObject(model);
 model.position.sub(bounds.getCenter(new T.Vector3()));
 const pivot=new T.Group();pivot.add(model);scene.add(pivot);
 const size=bounds.getSize(new T.Vector3());pivot.scale.setScalar(2/Math.max(size.x,size.z));
 const key=new T.DirectionalLight(0xfff4df,2.2);key.position.set(3,5,4);scene.add(key);
 const rim=new T.DirectionalLight(0x96ccff,2);rim.position.set(-3,2,-3);scene.add(rim);
 let width,height;
 return {
  draw(ctx,w,h,a,z,color,spin,light,accent){
   if(width!==w||height!==h){renderer.setSize(w,h,false);width=w;height=h;camera.aspect=w/h;camera.updateProjectionMatrix()}
   paint.set(color);scene.environmentIntensity=light?1.2:.85;
   if(/^#[a-f0-9]{6}$/i.test(accent))rim.color.set(accent);
   wheels.forEach(hub=>hub.rotation.x=spin);
   const d=Math.max(2.68,4.6/camera.aspect)/z;
   camera.position.set(Math.sin(a)*d,d*.28,Math.cos(a)*d);camera.lookAt(0,-.05,0);
   renderer.render(scene,camera);
   ctx.clearRect(0,0,w,h);
   ctx.save();ctx.translate(w/2,h*.71);ctx.scale(w*.46,h*.19);
   const g=ctx.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,'#000b');g.addColorStop(1,'#0000');
   ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore();
   ctx.save();ctx.globalAlpha=.12;ctx.translate(0,h*1.15);ctx.scale(1,-.5);ctx.drawImage(renderer.domElement,0,0);ctx.restore();
   ctx.drawImage(renderer.domElement,0,0)
  },
  dispose(){
   model.traverse(o=>{if(o.isMesh){o.geometry.dispose();const m=o.material;Object.values(m).forEach(t=>{if(t?.isTexture){t.image?.close?.();t.dispose()}});m.dispose()}});
   env.dispose();renderer.dispose();renderer.forceContextLoss()
  }
 }
}
