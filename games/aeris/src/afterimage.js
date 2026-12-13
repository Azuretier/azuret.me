import * as T from 'three'
import {jobs} from './catalog.js'

// Five short pose samples. Model-space joint matrices are frozen in world
// space before the next animation sample. No extra skin or framebuffer.
const copies=5,parts=108
const vs=`
  attribute float opacity;
  varying vec3 radiance;
  varying float alpha;
  void main(){
    vec4 p=instanceMatrix*vec4(position,1.);
    vec3 n=normalize(mat3(instanceMatrix)*normal);
    float rim=1.-abs(dot(n,normalize(cameraPosition-p.xyz)));
    radiance=instanceColor+vec3(.27,.38,.42)*pow(rim,4.);
    alpha=opacity*(.21+.79*rim*rim)*smoothstep(.65,1.9,distance(cameraPosition,p.xyz));
    gl_Position=projectionMatrix*viewMatrix*p;
  }`
export class Afterimage{
  constructor(parent){
    const g=new T.BoxGeometry()
    const mat=new T.ShaderMaterial({vertexShader:vs,
      fragmentShader:`varying vec3 radiance;varying float alpha;
        void main(){gl_FragColor=vec4(radiance,alpha);}`,
      transparent:true,depthWrite:false,blending:T.AdditiveBlending})
    const max=copies*parts
    this.alpha=new T.InstancedBufferAttribute(new Float32Array(max),1).setUsage(T.DynamicDrawUsage)
    g.setAttribute('opacity',this.alpha)
    const mesh=this.mesh=new T.InstancedMesh(g,mat,max)
    mesh.frustumCulled=false;mesh.renderOrder=3;mesh.visible=false;mesh.count=0
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(max*3),3).setUsage(T.DynamicDrawUsage)
    this.samples=Array.from({length:copies},()=>({life:0,count:0,color:new T.Color(),poses:new Float32Array(parts*16)}))
    this.object=new T.Matrix4();this.matrix=new T.Matrix4()
    this.stamp=0;this.index=0
    parent.add(mesh)
  }
  reset(){
    for(const s of this.samples)s.life=0
    this.mesh.visible=false;this.stamp=0
  }
  update(avatar,p,dt,visible,low){
    const {mesh,object,matrix,samples}=this
    if(!visible){if(mesh.visible)this.reset();return}
    this.stamp-=dt
    const clip=p.motion
    const active=clip&&(clip.type==='dodge'||clip.type==='relay'||clip.type==='counter'||clip.type==='burst'||clip.type==='skill'&&[0,2,3,5].includes(clip.job))
    if(active&&this.stamp<=0&&clip.t<.76){
      const s=samples[this.index++%copies],source=avatar.mesh
      this.stamp=low?.105:.053
      s.life=low?.17:.255;s.count=0
      s.color.setHex(jobs[clip.job].glint)
      source.updateMatrix()
      // Omit tiny decoration, blinking eyelids and invisible joints.
      for(let i=0;i<source.count&&s.count<parts;i++){
        source.getMatrixAt(i,object)
        if(Math.abs(object.determinant())<30)continue
        matrix.multiplyMatrices(source.matrix,object).toArray(s.poses,s.count++*16)
      }
    }
    if(!active&&!mesh.visible)return
    let n=0
    for(const s of samples){
      if(s.life<=0)continue
      const strength=(s.life/.255)**1.65*.48
      s.life-=dt
      mesh.instanceMatrix.array.set(s.poses.subarray(0,s.count*16),n*16)
      for(let j=0;j<s.count;j++,n++){
        mesh.setColorAt(n,s.color)
        this.alpha.setX(n,strength)
      }
    }
    mesh.count=n;mesh.visible=n>0
    if(n)for(const attr of [mesh.instanceColor,mesh.instanceMatrix,this.alpha]){
      attr.clearUpdateRanges();attr.addUpdateRange(0,n*attr.itemSize);attr.needsUpdate=true
    }
  }
}
