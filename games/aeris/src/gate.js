import * as T from 'three'
import {Inlay} from './inlay.js'

const center=new T.Vector3(),axis=new T.Vector3(0,1,0)
const pi4=Math.PI*.25
const ink=0x231935,stone=0x433755,lit=0x715476,rim=0x986077
const brass=0xb45729,gold=0xf19737,bright=0xffdf88
const fragmentShader=`
  varying vec2 v;
  uniform float t,ash;
  float noise(vec2 p){
    vec3 k=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
    k+=dot(k,k.yzx+33.33);
    return fract((k.x+k.y)*k.z);
  }
  void main(){
    vec2 q=(floor(v*vec2(36.,54.))+.5)/vec2(36.,54.);
    vec2 a=abs(q);
    if(a.x>.98 || (q.y>.69&&a.x>.8) || (q.y>.81&&a.x>.6) || (q.y>.9&&a.x>.35))discard;
    float r=max(max(a.x,-q.y),max(q.y,.68*q.y+.56*a.x+.14));
    float rip=sin(11.*q.x+4.*sin(q.y*5.+t)+5.*q.y-t*.75);
    float river=.16*sin(8.*q.x+sin(q.y*6.-t*1.4)*2.)+.05*rip;
    float deep=clamp(r*.82+river+.14*sin(9.*r-t*2.1+q.x*2.),0.,1.);
    vec3 base=mix(vec3(.14,.035,.25),vec3(.055,.071,.248),ash);
    vec3 hue=mix(vec3(.81,.095,.15),vec3(.018,.57,.64),ash);
    vec3 high=mix(vec3(1.,.59,.096),vec3(.18,1.,.73),ash);
    vec3 c=mix(base,hue,floor(9.*deep)/9.);
    c=mix(c,high,smoothstep(.63,1.,deep));
    float arc=abs(fract(2.*r+river*.25-t*.34)-.5);
    c+=hue*(1.-smoothstep(.0,.051,arc))*.43;
    float edge=smoothstep(.7,.97,r);
    c+=high*edge*.5+vec3(.96,.82,.46)*smoothstep(.91,1.,r);
    float motes=step(.977,noise(floor(q*vec2(26.,34.)-vec2(0.,t*6.))));
    c+=motes*high*.65;
    // Compass rose and its two moving flares, cut into the pixel grid.
    vec2 g=abs(q-vec2(0.,.11+.027*sin(t*1.7)));
    float rune=g.x*1.4+g.y;
    float star=step(g.x,.044)*step(g.y,.34)+step(g.y,.03)*step(g.x,.28)+step(rune,.136);
    c+=vec3(1.,.92,.59)*(step(abs(rune-.414),.024)*.84+star);
    c+=high*.38*max(0.,1.-rune*1.8);
    gl_FragColor=vec4(c,1.);
  }`

// A stepped obsidian gateway with a reversible threshold. Both faces carry
// gilded keystones, inset runes and motes drifting toward the crown.
export class Gate{
  constructor(view){
    this.root=new T.Group()
    this.light=view.u?.uGate
    view.actors.add(this.root)
    this.frame=new Inlay(this.root,224,view.u)
    this.u={t:{value:0},ash:{value:0}}
    const water=new T.Mesh(new T.PlaneGeometry(2.8,4.4),new T.ShaderMaterial({
      uniforms:this.u,side:T.DoubleSide,
      vertexShader:`varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader
    }))
    this.root.add(water)
  }
  set(rift,ruins=false){
    this.u.ash.value=+rift
    this.root.position.set(...(rift?[10.5,11.85,21.5]:ruins?[.5,14.85,-42.5]:[-4.5,10.85,20.5]))
    this.light?.value.copy(this.root.position)
    this.root.scale.setScalar(.83)
    this.root.rotation.y=rift?-1.35:ruins?0:.6
  }
  draw(t){
    if(!this.root.visible)return
    const b=this.frame,rift=this.u.ash.value===1
    const flame=rift?0x48ffd6:0xff573b,spark=rift?0x9ffff4:0xffdd63
    const pulse=.5+.5*Math.sin(t*2.8)
    b.reset();b.at(0,0,0)
    this.u.t.value=t
    b.box(0,-2.18,0,3.75,.29,1.26,ink)
    b.box(0,-2.03,0,3.28,.14,.89,lit)
    b.box(0,-1.96,0,2.68,.06,.54,gold,.46)
    for(const s of [-1,1]){
      const x=1.54*s
      b.box(x,-1.94,0,1.01,.68,1.31,stone)
      b.box(x,-1.62,0,.88,.22,1.24,lit)
      b.box(x,-1.41,0,.76,.21,1.08,brass)
      b.box(x,-1.28,0,.82,.11,1.15,gold,.2)
      b.box(x,-.04,0,.57,2.46,.86,ink)
      b.box(x,.02,0,.48,2.45,.91,stone)
      b.box(x+s*.33,.02,0,.16,2.05,.64,lit)
      b.box(x+s*.36,-.32,0,.2,.63,.71,brass)
      b.box(x+s*.36,-.09,0,.22,.15,.75,bright,.3)
      b.box(x-s*.28,0,0,.08,2.67,.45,flame,1)
      b.box(x,1.13,0,.76,.34,1.01,brass)
      b.box(x,1.26,0,.81,.14,1.09,bright,.3)
      b.box(x,1.62,0,.79,.61,1.05,stone)
      b.box(x,1.95,0,.86,.16,1.17,lit)
      b.box(x,2.11,0,.45,.2,.64,ink)
      b.box(x,2.29,0,.39,.21,.47,gold)
      b.box(x,2.56+.075*pulse,0,.225,.32,.225,spark,1,pi4,t*2)
      b.box(1.16*s,1.86,0,.51,.62,.85,ink)
      b.box(.86*s,2.09,0,.55,.58,.86,stone)
      b.box(.68*s,2.37,0,.8,.19,.91,lit)
      for(const f of [-1,1]){
        const z=f*.48
        b.box(x,-.12,z,.36,1.82,.08,ink)
        b.box(x,-.15,z+f*.05,.067,1.49,.07,brass)
        b.box(x,.01,f*.56,.276,.276,.08,gold,.24,pi4)
        b.box(x,.01,f*.616,.154,.154,.07,spark,.98,pi4)
        for(const m of [-1,1]){
          b.box(x,m*.53,f*.557,.102,.11,.045,flame,.97)
          b.box(x,m*.77,f*.557,.12,.19,.055,spark,.82)
        }
        b.box(x,1.59,.58*f,.36,.36,.16,brass,0,pi4)
        b.box(x,1.59,.67*f,.24,.24,.12,flame,1,pi4)
        b.box(x,1.59,.74*f,.115,.115,.06,spark,1,pi4)
        b.box(1.14*s,1.83,.442*f,.41,.36,.08,lit)
        b.box(.95*s,2.02,.479*f,.53,.13,.085,gold,.33)
        b.box(.62*s,2.23,.48*f,.35,.16,.11,brass)
      }
    }
    b.box(0,2.31,0,1.43,.63,.9,ink)
    b.box(0,2.66,0,1.04,.22,1.05,lit)
    b.box(0,2.81,0,.61,.13,.85,rim)
    for(const f of [-1,1]){
      b.box(0,2.31,.52*f,.82,.82,.27,ink,0,pi4)
      b.box(0,2.31,.68*f,.72,.72,.14,gold,.15,pi4)
      b.box(0,2.31,.77*f,.56,.56,.12,brass,0,pi4)
      b.box(0,2.31,.85*f,.41,.41,.13,flame,1,pi4)
      b.box(0,2.31,.93*f,.253,.253,.11,spark,.74+.25*pulse,pi4)
      b.box(-.045,2.36,1*f,.11,.11,.08,0xfffce3,1,pi4)
      for(let i=0;i<19;i++){
        const phase=(t*(.23+.04*(i%5))+.618*i)%1
        const a=t*1.65+i*17
        const x=(i%2?1:-1)*(.97+.23*Math.cos(a))
        const y=phase*3.54-1.9,sz=.068*Math.sin(phase*Math.PI)
        b.box(x,y,f*(.22+.31*Math.sin(a)),sz,sz*1.55,sz,i%3?flame:spark,1,pi4,a)
      }
    }
    b.finish()
  }
  inside(p){
    if(!this.root.visible)return false
    center.set(p.x,p.y+1,p.z).sub(this.root.position).applyAxisAngle(axis,-this.root.rotation.y)
    return Math.abs(center.z)<.57&&Math.abs(center.x)<1.11&&Math.abs(center.y)<1.65
  }
}
