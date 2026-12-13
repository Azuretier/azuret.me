// Offline-only asset kit. Nothing here (including the glTF tools) ships in the game.
import * as T from 'three'
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {crc32,deflateSync} from 'node:zlib'
import {mkdirSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {itemGeometry} from './src/equipment.js'
import {relics,itemPixels} from './src/relics.js'
import {heart,ether,crest} from './src/hud.js'
import {Avatar} from './src/avatar.js'
import {Wyrm} from './src/wyrm.js'
import {Spirits} from './src/spirits.js'
import {jobs,ores,perks,gearId} from './src/catalog.js'
import {tomes,spells} from './src/spells.js'
import {vialGeometry,sipDuration,advanceSip} from './src/vials.js'
import {bottle} from './src/tonics.js'
import {tonics,drinkTime} from './src/elixirs.js'
import {hits,specials,finales,skillTimes} from './src/hero.js'
import {flex,tension} from './src/grip.js'
import {Reliquary} from './src/reliquary.js'

const dir=process.argv[2]||'asset-kit'
mkdirSync(dir,{recursive:true})
const out=(file,data)=>writeFileSync(dir+'/'+file,data)

// Node has Blob but not the browser FileReader facade expected by GLTFExporter.
globalThis.FileReader??=class{
  async readAsArrayBuffer(blob){this.result=await blob.arrayBuffer();this.onloadend?.()}
}

const u32=n=>{const b=Buffer.alloc(4);b.writeUInt32BE(n);return b}
function png(pixels,scale=1){
  const w=64*scale
  const scan=Buffer.alloc(w*(w*4+1))
  for(let y=0;y<w;y++)for(let x=0;x<w;x++){
    const i=4*(Math.floor(y/scale)*64+Math.floor(x/scale))
    scan.set(pixels.subarray(i,i+4),y*(w*4+1)+1+x*4)
  }
  const chunk=(id,body)=>{
    const d=Buffer.concat([Buffer.from(id),body])
    return Buffer.concat([u32(body.length),d,u32(crc32(d))])
  }
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),
    chunk('IHDR',Buffer.concat([u32(w),u32(w),Buffer.from([8,6,0,0,0])])),
    chunk('IDAT',deflateSync(scan,{level:9})),chunk('IEND',Buffer.alloc(0))])
}

const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.76,metalness:.06,side:T.DoubleSide})
mat.name='AERIS | carved enamel'
function linear(attr){
  const colors=[],rgb=new T.Color()
  for(let i=0;i<attr.count;i++){
    rgb.fromBufferAttribute(attr,i).convertSRGBToLinear()
    colors.push(rgb.r,rgb.g,rgb.b)
  }
  return new T.Float32BufferAttribute(colors,3)
}
function paintBox(hex,matrix){
  const g=new T.BoxGeometry()
  g.deleteAttribute('uv')
  if(matrix)g.applyMatrix4(matrix)
  const c=new T.Color(hex)
  const a=new Float32Array(g.attributes.position.count*3)
  for(let k=0;k<a.length;k+=3)c.toArray(a,k)
  g.setAttribute('color',new T.Float32BufferAttribute(a,3))
  return g
}
function tool(kind,unit){
  const g=itemGeometry(kind)
  if(relics[kind].job===5){
    const p=g.attributes.position
    const delta=new T.Float32BufferAttribute(new Float32Array(p.count*3),3)
    for(let i=0;i<p.count;i++)delta.setX(i,-unit*flex(p.getX(i),p.getY(i)))
    delta.name='Starlight'
    g.morphAttributes.position=[delta]
    g.morphTargetsRelative=true
  }
  g.setAttribute('color',linear(g.attributes.tint))
  g.deleteAttribute('facet');g.deleteAttribute('tint')
  g.scale(unit,unit,unit)
  const model=new T.Mesh(g,mat)
  model.name=relics[kind].id
  model.userData={displayName:relics[kind].name}
  return model
}
async function writeModel(filename,model,animations=[]){
  model.updateMatrixWorld(true)
  model.traverse(node=>assert.ok(node.matrixWorld.elements.every(Number.isFinite),filename+' '+node.name+' pose'))
  const glb=await new GLTFExporter().parseAsync(model,{binary:true,trs:true,animations})
  const result=await new GLTFLoader().parseAsync(glb,'')
  const root=result.scene
  let faces=0
  root.traverse(o=>{
    if(!o.isMesh)return
    const a=o.geometry.attributes
    assert.ok(a.color&&a.normal&&a.position)
    for(const v of Object.values(a))assert.ok(v.array.every(Number.isFinite))
    faces+=(o.geometry.index||a.position).count/3
  })
  assert.ok(faces>100)
  assert.equal(result.animations.length,animations.length)
  for(const clip of result.animations){
    assert.ok(clip.validate())
    const mixer=new T.AnimationMixer(root)
    mixer.clipAction(clip).play()
    for(const k of [0,.16,.44,.95]){
      mixer.setTime(k*clip.duration)
      root.updateMatrixWorld(true)
      root.traverse(o=>assert.ok(o.matrixWorld.elements.every(Number.isFinite)))
      const extent=new T.Box3().setFromObject(root).getSize(new T.Vector3())
      assert.ok(extent.length()>0&&extent.length()<40)
    }
    mixer.stopAllAction()
  }
  out(filename+'.glb',Buffer.from(glb))
  console.log(filename,Math.round(glb.byteLength/1024)+' KiB',faces+' triangles',result.animations.map(c=>c.name).join(' / '))
}

function sample(name,duration,joints,pose){
  const n=Math.ceil(48*duration)
  const nodes=joints.map(o=>({o,positions:[],rotations:[],scales:[]}))
  const frames=[]
  for(let i=0;i<=n;i++){
    const u=i/n
    pose(u,duration*u)
    frames.push(duration*u)
    for(const data of nodes){
      const {o,positions,rotations,scales}=data
      assert.ok([...o.position.toArray(),...o.quaternion.toArray(),...o.scale.toArray()].every(Number.isFinite),name+' '+o.name+' frame '+i)
      if(!i)data.initial={position:o.position.clone(),quaternion:o.quaternion.clone(),scale:o.scale.clone()}
      // Blend periodic secondary movement back to its initial phase at the seam.
      const k=T.MathUtils.smoothstep(u,.88,1)
      if(k>0){
        o.position.lerp(data.initial.position,k)
        o.quaternion.slerp(data.initial.quaternion,k)
        o.scale.lerp(data.initial.scale,k)
      }
      positions.push(...o.position.toArray())
      rotations.push(...o.quaternion.toArray())
      scales.push(...o.scale.toArray())
    }
  }
  const tracks=[]
  for(const {o,positions,rotations,scales} of nodes){
    const track=(prop,values,size,Track)=>{
      if(values.some((v,i)=>Math.abs(v-values[i%size])>1e-5))tracks.push(new Track(o.name+'.'+prop,frames,values).optimize())
    }
    track('position',positions,3,T.VectorKeyframeTrack)
    track('quaternion',rotations,4,T.QuaternionKeyframeTrack)
    track('scale',scales,3,T.VectorKeyframeTrack)
  }
  return new T.AnimationClip(name,duration,tracks)
}

async function hero(job){
  const a=new Avatar(new T.Group())
  a.dress(job)
  const role=jobs[job],kind=gearId(job,[0,1,23,15,16,10][job])
  const root=new T.Group()
  root.name='Cove_Ranger';root.scale.setScalar(1/32)
  root.rotation.y=Math.PI
  const parts=new Map(),bones=[]
  root.add(a.hips)
  a.hips.traverse(o=>{o.name='Node_'+bones.length;bones.push(o)})
  for(const key of ['hips','chest','head','eyes','grip','palm','crown'])a[key].name=key
  for(const limb of a.limbs)for(const key of ['arm','elbow','thigh','knee','ankle']){
    limb[key].name=key+(limb.s===1?'_R':'_L')
  }
  for(const [i,{parent,local}] of a.parts.entries()){
    const color=new T.Color();a.mesh.getColorAt(i,color)
    if(parent===a.spark)continue
    if(!parts.has(parent))parts.set(parent,[])
    parts.get(parent).push(paintBox(color.getHex(T.LinearSRGBColorSpace),local))
  }
  for(const [parent,boxes] of parts){
    const m=new T.Mesh(mergeGeometries(boxes),mat)
    m.name=parent.name+'_relief';parent.add(m)
  }
  const weapon=tool(kind,[.95,1.06,1.04,.93,1,.84][job])
  a.grip.add(weapon)
  const p={x:0,y:0,z:0,yaw:0,world:{get:()=>0,sea:0},grounded:true,flying:false,speed:0,pitch:0,equipment:kind,actionTime:0,slashTime:0}
  function pose(u,t,walk,cut,vx=0,vz=-4.7){
    p.motion=null
    p.vx=walk?vx:0;p.vz=walk?vz:0;p.vy=0
    p.speed=Math.hypot(p.vx,p.vz)
    p.grounded=p.airJump=true
    a.air=0
    p.slashTime=cut?.4*Math.max(0,1-u*1.8):0
    a.step=walk?2*u*Math.PI:0
    a.run=Math.min(1,p.speed/6)
    a.update(p,0,t,true,job===0)
    a.crown.rotation.y=u*Math.PI*.5
  }
  const clips=[
    sample('Idle',3,bones,(u,t)=>pose(u,t,false,false)),
    sample('Walk',2/(1.22+.525*4.7),bones,(u,t)=>pose(u,t,true,false)),
    sample('Arc',.72,bones,(u,t)=>pose(u,t,false,true))
  ]
  for(const part of ['hips.position','thigh_L.quaternion','ankle_R.quaternion']){
    assert.ok(clips[1].tracks.some(track=>track.name===part),'missing walk joint '+part)
  }
  for(const [name,vx,vz] of [['Run',0,-8],['Strafe_L',-5,0],['Strafe_R',5,0],['Backpedal',0,5]]){
    const duration=2/(1.22+.525*Math.hypot(vx,vz))
    clips.push(sample(name,duration,bones,(u,t)=>pose(u,t,true,false,vx,vz)))
  }
  for(const extra of [false,true]){
    const t0=8.8/28,top=8.8*t0*.5
    const duration=extra?t0+(8.55+Math.sqrt(8.55**2+56*top))/28:2*t0
    clips.push(sample(extra?'AirStep':'Jump',duration,bones,(u,t)=>{
      const second=extra&&t>t0,age=second?t-t0:t,vy=second?8.55:8.8
      p.speed=p.vx=p.vz=a.run=a.step=0
      p.grounded=false;p.airJump=!second;p.vy=vy-28*age
      a.air=T.MathUtils.smoothstep(u,0,.12)*(1-T.MathUtils.smoothstep(u,.86,1))
      a.update(p,0,t,true,job===0)
      a.hips.position.y+=32*Math.max(0,(second?top:0)+age*(vy-14*age))
    }))
  }
  pose(0,0,false,false)
  function motion(name,type,duration,step,frames){
    const clip=sample(name,duration,bones,(u,t)=>{
      p.motion={type,t:u,job,step,frames,duration,dir:type==='dodge'?Math.PI*.5:0}
      p.slashTime=p.speed=a.run=a.step=0
      a.update(p,0,t,true,job===0)
    })
    if(job===5&&frames.length){
      const n=Math.ceil(duration*96)
      const times=Array.from({length:n+1},(_,i)=>duration*i/n)
      const values=times.map(t=>tension({t:t/duration,frames,job}))
      clip.tracks.push(new T.NumberKeyframeTrack(weapon.name+'.morphTargetInfluences',times,values))
    }
    clips.push(clip)
  }
  for(let j=0;j<4;j++)motion('Combo_'+(j+1),'attack',role.tempo*[1,.95,1.11,1.41][j],j,hits[job][j])
  motion('Evade','dodge',.42,0,[])
  motion('Counter','counter',.62,3,[.25,.47])
  motion('Relay','relay',.68,3,[.26,.49])
  motion('Skill','skill',skillTimes[job],2,specials[job])
  motion('Spell','spell',tomes[job].time,2,tomes[job].frames)
  motion('Finale','burst',1.43,3,finales[job])
  if(job!==1&&job!==5)motion('Plunge','plunge',.59,3,[.52])
  clips.push(sample('Drink',sipDuration,bones,(u,t)=>{
    p.sip={index:0,t:0}
    advanceSip(p,u*sipDuration)
    pose(u,t,false,false)
  }))
  p.sip=null
  pose(0,0,false,false)
  await writeModel(job===0?'cove-ranger':'hero-'+role.id,root,clips)
}

async function aster(){
  const a=new Wyrm(new T.Group())
  const root=new T.Group()
  root.name='Aster';root.rotation.y=Math.PI
  const attrs=a.root.geometry.attributes
  const nodes=a.pose.map((_,j)=>{
    const pos=[],colors=[]
    for(let i=0;i<attrs.position.count;i++){
      if(attrs.joint.getX(i)!==j)continue
      for(let c=0;c<3;c++){
        pos.push(attrs.position.array[i*3+c])
        colors.push(attrs.tint.array[i*3+c])
      }
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    g.setAttribute('color',linear(new T.Uint8BufferAttribute(colors,3,true)))
    g.computeVertexNormals()
    const node=new T.Mesh(g,mat)
    node.name=['body','head','jaw','core','wing_R','tip_R','wing_L','tip_L'][j]||'tail_'+(j-8)
    root.add(node)
    return node
  })
  function pose(t,charge,down=null,hurt=0){
    a.update(0,0,0,0,t,charge,hurt,1,0,down??0,down!==null?-1.78:-Infinity)
    nodes.forEach((o,j)=>a.pose[j].decompose(o.position,o.quaternion,o.scale))
  }
  const duration=2*Math.PI/3.68
  const clips=[
    sample('Flight',duration,nodes,(_,t)=>pose(t,0)),
    sample('Call',duration,nodes,(u,t)=>pose(t,Math.sin(Math.PI*u)**2)),
    sample('Stagger',3.25,nodes,(u,t)=>pose(t,0,3.25-t,Math.max(0,1-t*5)))
  ]
  pose(0,0)
  await writeModel('aster',root,clips)
}

async function spirit(){
  const field=new Spirits({actors:new T.Group()})
  field.reset(true);field.list.length=1
  field.list[0].pos.set(0,0,0)
  field.draw(0)
  const source=field.paint.mesh
  const root=new T.Group()
  root.name='Lantern_Spirit'
  const nodes=Array.from({length:source.count},(_,i)=>{
    const c=new T.Color()
    source.getColorAt(i,c)
    const node=new T.Mesh(paintBox(c.getHex(T.LinearSRGBColorSpace)),mat)
    node.name='Inlay_'+i
    root.add(node)
    return node
  })
  const temp=new T.Matrix4()
  function pose(t){
    field.draw(t)
    nodes.forEach((o,i)=>{
      source.getMatrixAt(i,temp)
      temp.decompose(o.position,o.quaternion,o.scale)
    })
  }
  const clips=[sample('Hover',2*Math.PI/(2.1*4.2),nodes,(_,t)=>pose(t))]
  pose(0)
  await writeModel('lantern-spirit',root,clips)
}

async function denizen(king=-1){
  const art=new Reliquary({actors:new T.Group()})
  const root=new T.Group()
  const name=king===-1?'mina':king?'colossus':'sentinel'
  const draw=t=>{
    art.b.reset()
    if(king===-1)art.archivist(new T.Vector3(0,1,0),t,{x:0,z:3},1)
    else art.warden({pos:new T.Vector3(0,king?1.75:1.19,0),king,i:king?3:1,life:100,max:100,yaw:0,hit:0,wind:0,down:0},t)
    art.b.finish()
  }
  draw(0)
  const mesh=art.b.mesh,nodes=[]
  for(let i=0;i<mesh.count;i++){
    const col=new T.Color();mesh.getColorAt(i,col)
    const node=new T.Mesh(paintBox(col.getHex(T.LinearSRGBColorSpace)),mat)
    node.name=name+'_'+i
    root.add(node);nodes.push(node)
  }
  const matrix=new T.Matrix4()
  const pose=t=>{
    draw(t)
    nodes.forEach((o,i)=>{mesh.getMatrixAt(i,matrix);matrix.decompose(o.position,o.quaternion,o.scale)})
  }
  const clips=[sample('Idle',2*Math.PI/(king===-1?3:2.25),nodes,(_,t)=>pose(t))]
  pose(0)
  await writeModel(name,root,clips)
}

for(const [kind,item] of relics.entries()){
  const bytes=itemPixels(kind)
  out(item.id+'.png',png(bytes))
  out(item.id+'-256.png',png(bytes,4))
  await writeModel(item.id,tool(kind,1/32))
}
for(const [id,svg] of Object.entries({heart,ether,crest}))out(id+'.svg',svg+'\n')
for(let j=0;j<jobs.length;j++)await hero(j)
for(const n of [-1,0,1])await denizen(n)
await aster()
await spirit()
const vials=['ruby','tide','jade','dawn'].map(id=>'potion-'+id)
for(const [i,id] of vials.entries()){
  const g=vialGeometry(i)
  g.setAttribute('color',linear(g.attributes.tint))
  g.deleteAttribute('tint');g.deleteAttribute('facet')
  g.scale(.68/32,.68/32,.68/32)
  const model=new T.Mesh(g,mat)
  model.name=id
  model.userData={displayName:tonics[i].name}
  await writeModel(id,model)
}
out('potions.json',JSON.stringify(tonics.map(({name,effect,cost},i)=>{
  const icon=vials[i]+'.svg'
  out(icon,bottle(i).replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" ')+'\n')
  return {name,icon,file:vials[i]+'.glb',effect,dew:cost,cooldown:drinkTime}
}),null,2))
out('catalog.json',JSON.stringify(relics.map((r,i)=>({
  file:r.id+'.glb',icon:r.id+'.png',name:r.name,type:jobs[r.job].id,occupation:jobs[r.job].name,
  material:ores[r.ore].name,perk:perks[r.perk][0],power:r.damage,
  spell:{name:spells[i].name,description:spells[i].text,mp:spells[i].cost,cooldown:spells[i].cd,contactTimes:spells[i].frames}
})),null,2))
out('README.md',`# AERIS – 星環の遺跡 / Art kit

AERIS 用のオリジナルデータです。GLB は glTF 2.0、Y 軸が上、1 単位がゲーム内の 1 ブロックです。頂点カラーを有効にして表示してください。

| ファイル | 内容 |
| --- | --- |
| catalog.json | 6 職 × 24 素材、全 144 装備、スペルの効果、消費、再使用時間と発生時刻（秒） |
| potions.json / potion-*.svg / potion-*.glb | ポーション 4 種の効果、調合費用、再使用時間、ゲーム内アイコン、3D モデル |
| wood.glb | 木の剣 |
| staff.glb | 星晶の杖 |
| ember.glb | 熔星の剣 |
| cove-ranger.glb | 星冠付きの剣士。装備は grip の下で交換可能 |
| hero-*.glb | 星術師・影使い・竜騎士・重戦士・弓使い |
| mina.glb / sentinel.glb / colossus.glb | 記録官ミナ、祭壇の番人、崩星の巨像 |
| aster.glb | 星竜アステル。Flight / Call / Stagger |
| lantern-spirit.glb | 灯霊。Hover |
| *.png | 64×64 の透過アイコンと 256×256 の拡大版 |
| heart.svg / ether.svg / crest.svg | 体力、星力、レベル章のベクター素材 |

各職のアニメーションは Idle、Walk、Run、Strafe_L、Strafe_R、Backpedal、Jump、AirStep、Arc、Combo_1 から Combo_4、Evade、Counter、Relay、Skill、Spell、Finale、Drink の20本です。近接職には Plunge も含みます。歩行と走行はその場で再生され、Jump と AirStep は腰の上昇・下降も含みます。

GLB はゲームの形状と動きを一般的なビューア向けに変換したものです。独自シェーダーによる発光、軌跡、環境光はゲームの HTML で確認できます。Drink の場合は左手の palm に瓶を取り付け、単体の GLB を32倍にして再生できます。各装備の原点は持ち手です。主人公の grip に入れ替えるときは既存のメッシュを外し、単体の GLB の縮尺を職ごとに合わせてください。剣 30.4、杖 33.92、短剣 33.28、槍 29.76、ハンマー 32、弓 26.88 です。主人公の親ノードが 1/32 の縮尺です。
`)
