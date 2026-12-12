import {useEffect,useRef,type RefObject} from 'react';
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import type {ModelId} from './model-stage';
import mapping from './visual-data/assembly.json';

type Props={model:ModelId;active:boolean;status:(state:string)=>void;progress?:RefObject<number>;interactive:boolean;turn:number;zoom:number};

function dispose(object:THREE.Object3D){
 const geometries=new Set<THREE.BufferGeometry>();
 const materials=new Set<THREE.Material>();
 const textures=new Set<THREE.Texture>();
 object.traverse(node=>{
  if(!(node instanceof THREE.Mesh))return;
  geometries.add(node.geometry);
  for(const material of Array.isArray(node.material)?node.material:[node.material])materials.add(material);
 });
 for(const material of materials){
  for(const value of Object.values(material))if(value instanceof THREE.Texture)textures.add(value);
  material.dispose();
 }
 for(const geometry of geometries)geometry.dispose();
 const images=new Set<ImageBitmap>();
 for(const texture of textures){
  if(typeof ImageBitmap!=='undefined'&&texture.image instanceof ImageBitmap)images.add(texture.image);
  texture.dispose();
 }
 for(const image of images)image.close();
}

export default function Scene(props:Props){
 const surface=useRef<HTMLCanvasElement>(null);
 const current=useRef(props);
 const refresh=useRef<()=>void>(()=>{});
 current.current=props;
 useEffect(()=>{
  const canvas=surface.current!;
  let renderer:THREE.WebGLRenderer;
  try{renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'})}
  catch{current.current.status('unavailable');return}
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.36;
  const scene=new THREE.Scene();
  const camera=new THREE.PerspectiveCamera(34,1,.01,30);
  const controls=new OrbitControls(camera,canvas);
  canvas.style.touchAction='pan-y';
  controls.enablePan=false;
  controls.enableZoom=false;
  controls.rotateSpeed=.65;
  controls.minPolarAngle=.15;controls.maxPolarAngle=Math.PI*.75;
  const light=new THREE.DirectionalLight('#ffe8c9',3.35);
  light.position.set(-2,4,3);
  const rim=new THREE.DirectionalLight('#ff673d',2.2);
  rim.position.set(2,2,-2);
  scene.add(light,rim,new THREE.HemisphereLight('#fff4e3','#8e4630',2.05));
  let object:THREE.Group|undefined;
  let assembly:{node:THREE.Object3D;original:THREE.Vector3;offset:THREE.Vector3}[]=[];
  let target=new THREE.Vector3(),dimensions=new THREE.Vector3(1,1,1);
  let loadedModel:ModelId|undefined;
  let requested:ModelId|undefined;
  let request:AbortController|undefined;
  let dead=false,lost=false,dirty=true,raf=0,previousProgress=-1,previousTurn=0,previousZoom=1;
  function fit(){
   const width=canvas.clientWidth,height=canvas.clientHeight;
   if(!width||!height)return;
   camera.aspect=width/height;
   const half=Math.tan(THREE.MathUtils.degToRad(camera.fov/2));
   const distance=1.06*Math.max(dimensions.y*.55/half,Math.hypot(dimensions.x,dimensions.z)*.50/(half*camera.aspect),1.1);
   const direction=loadedModel?.startsWith('pizza')?new THREE.Vector3(.35,1.55,1):new THREE.Vector3(.53,.36,1);
   camera.position.copy(target).addScaledVector(direction.normalize(),distance);
   controls.target.copy(target);
   controls.update();
   camera.updateProjectionMatrix();
   renderer.setSize(width,height,false);
   dirty=true;
  }
  const resized=new ResizeObserver(fit);resized.observe(canvas);
  controls.addEventListener('change',()=>{dirty=true});
  const lose=(event:Event)=>{event.preventDefault();lost=true;current.current.status('lost');refresh.current()};
  const restore=()=>{lost=false;dirty=true;current.current.status(object&&requested===loadedModel?'ready':'loading');refresh.current()};
  canvas.addEventListener('webglcontextlost',lose);
  canvas.addEventListener('webglcontextrestored',restore);

  async function load(id:ModelId){
   requested=id;
   if(object){scene.remove(object);dispose(object);object=undefined}
   current.current.status('loading');
   request?.abort();const controller=new AbortController();request=controller;
   try{
    const response=await fetch('/assets/3d/models/'+id+'.glb',{signal:controller.signal});
    if(!response.ok)throw new Error('GLB '+response.status);
    const gltf=await new GLTFLoader().parseAsync(await response.arrayBuffer(),'');
    if(dead||controller.signal.aborted){dispose(gltf.scene);return}
    object=gltf.scene;scene.add(object);
    loadedModel=id;
    object.updateMatrixWorld(true);
    assembly=[];
    const bounds=new THREE.Box3().setFromObject(object);
    if(id==='burger-layered'){
     for(const group of mapping.groups){
      for(const name of group.nodes){
       const node=object.getObjectByName(name);
       if(!node?.parent)throw new Error('Missing ingredient group '+name);
       const parent=node.parent;
       const offset=parent.worldToLocal(new THREE.Vector3(0,(group.rank-2.5)*.21,0))
        .sub(parent.worldToLocal(new THREE.Vector3()));
       assembly.push({node,original:node.position.clone(),offset});
       node.position.add(offset);
      }
     }
     object.updateMatrixWorld(true);
     bounds.union(new THREE.Box3().setFromObject(object));
     for(const ingredient of assembly)ingredient.node.position.copy(ingredient.original);
    }
    target=bounds.getCenter(new THREE.Vector3());
    dimensions=bounds.getSize(new THREE.Vector3());
    previousProgress=-1;previousTurn=current.current.turn;previousZoom=1;
    fit();
    current.current.status(lost?'lost':'ready');
   }catch(error){
    if(!dead&&!controller.signal.aborted){
     console.warn('BiteFlow model unavailable',error);
     if(object){scene.remove(object);dispose(object);object=undefined}
     current.current.status('unavailable');
    }
   }
  }
  const render=()=>{
   raf=requestAnimationFrame(render);
   const view=current.current;
   if(!view.active||document.hidden||lost)return;
   if(requested!==view.model){void load(view.model);return}
   if(!object)return;
   controls.enabled=view.interactive;
   const progress=view.progress?.current??0;
   if(progress!==previousProgress){
    for(const ingredient of assembly)ingredient.node.position.copy(ingredient.original).addScaledVector(ingredient.offset,progress);
    previousProgress=progress;
    canvas.dataset.assembly=progress.toFixed(3);
    dirty=true;
   }
   if(view.turn!==previousTurn){
    const delta=view.turn-previousTurn;
    camera.position.sub(controls.target).applyAxisAngle(THREE.Object3D.DEFAULT_UP,delta).add(controls.target);
    controls.update();previousTurn=view.turn;
    canvas.dataset.turn=String(view.turn);dirty=true;
   }
   if(view.zoom!==previousZoom){camera.zoom=view.zoom;camera.updateProjectionMatrix();previousZoom=view.zoom;dirty=true}
   if(dirty){renderer.render(scene,camera);dirty=false}
  };
  const sync=()=>{
   cancelAnimationFrame(raf);
   if(current.current.active&&!document.hidden&&!lost)raf=requestAnimationFrame(render);
  };
  refresh.current=sync;
  document.addEventListener('visibilitychange',sync);
  sync();
  return()=>{
   dead=true;request?.abort();cancelAnimationFrame(raf);
   resized.disconnect();controls.dispose();
   document.removeEventListener('visibilitychange',sync);
   refresh.current=()=>{};
   canvas.removeEventListener('webglcontextlost',lose);canvas.removeEventListener('webglcontextrestored',restore);
   if(object)dispose(object);
   renderer.dispose();
  };
 },[]);
 useEffect(()=>refresh.current(),[props.active]);
 return <canvas ref={surface} aria-hidden="true" />;
}
