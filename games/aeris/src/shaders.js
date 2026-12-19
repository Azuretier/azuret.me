import {GRASS_SIDE,ATLAS_COLS} from './blocks.js'

// Colours in the game passes use a display-referred palette, including fog.
export const common = `
uniform highp sampler2D uNoise;
uniform vec3 uSun;
uniform float uTime, uNight, uDusk, uLow;
const float SEA=5.72;
float noise2(vec2 p) { return texture(uNoise,p*(1./256.)).r; }
float sat(float x){return clamp(x,0.,1.);}
vec3 horizon(float a) {
  vec3 col=mix(vec3(.84,.94,1.),vec3(1.,.635,.51),uDusk);
  col=mix(col,vec3(1.,.75,.539),pow(max(a,0.),6.)*(.24+.76*uDusk));
  return mix(col,vec3(.29,.36,.565)+vec3(.13,.1,.13)*a,uNight);
}
`
export const screenVS=`
varying vec2 vUv;
void main(){vUv=uv;gl_Position=vec4(position.xy,1.,1.);}
`
export const skyVS=`
varying vec3 vDir;
void main(){
  vDir=vec3(position.x/projectionMatrix[0][0],position.y/projectionMatrix[1][1],-1.)*mat3(viewMatrix);
  gl_Position=vec4(position.xy,1.,1.);
}`
export const skyFS=common+`
varying vec3 vDir;
float fbm(vec2 p) {
  mat2 rot=mat2(.8,.6,-.6,.8);
  float f=noise2(p)*.51; p=rot*p*2.08;
  f+=noise2(p)*.26; p=rot*p*2.07;
  f+=noise2(p)*.135; p=rot*p*2.03;
  f+=noise2(p)*.065; p=rot*p*2.03;
  return f+noise2(p)*.03;
}
void main(){
  vec3 d=normalize(vDir);
  float a=dot(uSun,d), y=max(.0,d.y), t=uTime;
  vec3 zen=mix(vec3(.047,.36,.773),vec3(.08,.275,.572),uDusk);
  vec3 mid=mix(vec3(.28,.72,.985),vec3(.175,.468,.817),uDusk);
  vec3 sky=mix(horizon(a),mix(mid,zen,smoothstep(.2,.86,y)),1.-exp(-y*4.2));
  vec3 evening=mix(horizon(a),vec3(.98,.565,.565),smoothstep(.0,.235,y));
  evening=mix(evening,mix(mid,zen,smoothstep(.395,.82,y)),smoothstep(.085,.495,y));
  sky=mix(sky,evening,uDusk)+vec3(.025,.042,.04)*smoothstep(.0,.45,y);
  if (uNight>.0) {
    vec3 dark=mix(horizon(a),vec3(.028,.047,.173),1.-exp(-y*6.6));
    vec2 star=vec2(atan(d.z,d.x),asin(d.y))*235.;
    float s=noise2(floor(star)+.5);
    dark+=smoothstep(.972,1.,s)*max(0.,1.-length(fract(star)-.5)*2.7)*smoothstep(0.,.5,y);
    vec2 uv=d.xz/(y+.055)*1.7;
    float wave=noise2(vec2(uv.x*.67+t*.026,4.))*.92+uv.y*.57+.115*sin(uv.x*4.2+t*.13);
    float band=exp(-3.85*abs(wave+1.94))*(.54+.46*noise2(vec2(uv.x*19.,t*.02)));
    dark+=mix(vec3(.035,.745,.533),vec3(.394,.122,.627),smoothstep(-2.,-1.44,wave))*band*smoothstep(.06,.31,y);
    sky=mix(sky,dark,uNight);
  }
  float dist=length(d-uSun);
  float shine=exp(-dist*3.35);
  vec3 glint=mix(vec3(1.,.68,.335),vec3(.24,.38,.74),uNight);
  sky+=glint*shine*(.066+.14*uDusk)*(1.-uNight*.5);
  if (d.y>.005) {
    vec2 p=d.xz/(.052+y)*2.37+vec2(27.+t*.016,17.-t*.004);
    float f=fbm(p*vec2(.73,1.14));
    float cirrus=fbm(p*vec2(.35,1.87)+66.);
    float mask=smoothstep(.531,.665,f+cirrus*.056)*smoothstep(.009,.145,y);
    float light=1.-smoothstep(.561,.735,f-y*.014);
    vec3 shadow=mix(vec3(.6,.767,.925),vec3(.554,.408,.642),uDusk);
    vec3 bright=mix(vec3(.99,1.,1.),vec3(1.,.737,.586),uDusk);
    vec3 cloud=mix(shadow,bright,light)+shine*vec3(.255,.135,.063);
    cloud=mix(cloud,vec3(.12,.15,.325)+.103*light,uNight);
    sky=mix(sky,cloud,.32*smoothstep(.545,.76,cirrus));
    sky=mix(sky,cloud,mask*(.89-.62*uNight));
  }
  sky+=glint*(exp(-dist*12.)*(.395+.106*uDusk)+exp(-dist*36.)*.55)*(1.-uNight*.56);
  sky=mix(sky,vec3(1.,.874,.557),uDusk*exp(-dist*7.));
  float r=mix(.032,.04,uDusk);
  sky=mix(sky,mix(vec3(1.,1.,.976),vec3(.86,.987,1.),uNight),1.-smoothstep(r-.001,r+.001,dist));
  gl_FragColor=vec4(sky,1.);
}`

export const shadowVS=`
void main(){
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`
export const shadowFS=`
void main(){gl_FragColor=vec4(1.);}
`
export const shadow=`
uniform highp sampler2DShadow uShadow;
uniform mat4 uShadowMatrix;
uniform vec2 uTexel;
float occlusion(vec3 p) {
  vec3 coord=(uShadowMatrix*vec4(p,1.)).xyz*.5+.5;
  coord.z-=.00021;
  float value=0.; if(uLow>.5)value=textureLod(uShadow,coord,0.);else {
  vec2 v=uTexel*.72;
  value=(textureLod(uShadow,coord+vec3(v.x,.31*v.y,0.),0.)
   +textureLod(uShadow,coord+vec3(-v.x,-.31*v.y,0.),0.)
   +textureLod(uShadow,coord+vec3(.31*v.x,-v.y,0.),0.)
   +textureLod(uShadow,coord+vec3(-.31*v.x,v.y,0.),0.))*.25;}
  return value;
}
`
export const terrainVS=`
attribute vec4 info;
varying vec2 vUV,vQuad;
varying vec3 vP, vN;
varying vec3 vMat;
const vec3 normals[6]=vec3[6](vec3(0,1,0),vec3(0,-1,0),vec3(1,0,0),vec3(-1,0,0),vec3(0,0,1),vec3(0,0,-1));
void main(){
  int i=gl_VertexID&3;
  vQuad=vec2(i==1||i==2?1.:0.,i>1?1.:0.);
  vP=position;
  vN=normals[int(info.y)];
  // Cropped faces keep the original texel density. At integer seams the
  // vertex corner disambiguates zero and one, even at negative coordinates.
  vec2 uv=fract(vN.y!=0.?vec2(vP.x,-vP.z*vN.y):
                vec2(vP.x*vN.z-vP.z*vN.x,vP.y));
  uv=mix(vQuad,uv,step(vec2(.0001),uv));
  const float cols=${ATLAS_COLS}.;
  vUV=(vec2(mod(info.x,cols),floor(info.x/cols))+.25+uv*.5)/cols;
  vMat=vec3(info.x,info.z/255.,info.w/128.);
  gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
}`

export const terrainFS=common+shadow+`
varying vec2 vUV,vQuad;
varying vec3 vP, vN;
varying vec3 vMat;
uniform sampler2D uAtlas;
uniform float uReflect;
uniform vec3 uLamp[4];
uniform vec3 uHit;
void main(){
  if(uReflect>.5 && vP.y<SEA-.025)discard;
  float id=floor(vMat.x+.5);

  vec4 tex=texture(uAtlas,vUV);
  bool lamp=vMat.z>=2.;
  vec3 base=tex.rgb*(.25+.75*mod(vMat.z,2.));
  vec3 D=vP-cameraPosition;
  float dist=length(D);
  D/=dist;
  vec3 n=vN;
  bool leaf=id==6.||(id>=12.&&id<=14.)||id==16.;
  float sh=occlusion(vP+n*.139);
  float angle=dot(n,uSun);
  float lambert=sat((angle+.045)*1.15);
  if(n.y>.9)lambert=max(lambert,.68);
  if(leaf)lambert=.27+.76*lambert;
  float ao=vMat.y;
  vec3 glow=vec3(0.);
  if(dist<55.)for(int i=0;i<4;i++){
    vec3 toLamp=uLamp[i]-vP;
    float rad=dot(toLamp,toLamp);
    if(rad<54.){
      glow+=vec3(1.35,.63,.102)*max(.0,dot(n,normalize(toLamp))*.7+.3)*max(.0,1.-rad/54.)/(1.+rad*.4);
    }
  }
  vec3 ambient=vec3(.411,.518,.674)+n.y*.132+n.x*.048-n.z*.035;
  ambient=mix(ambient,vec3(.224,.341,.536)+n.y*.074,uNight);
  vec3 sunColor=mix(vec3(.495,.444,.364),vec3(.786,.535,.263),uDusk);
  sunColor=mix(sunColor,vec3(.269,.395,.546),uNight);
  vec3 light=(ambient+sh*lambert*sunColor)*mix(vec3(.085,.197,.31),vec3(1.),ao*ao*.6+.4*ao);
  float gloss=pow(max(dot(D,uSun),0.),6.);
  if(id==1.||id==${GRASS_SIDE}.){
    float patchValue=noise2(vP.xz*.18);
    base*=vec3(.83+patchValue*.37,.95+patchValue*.115,.94+patchValue*.105);
    light+=vec3(.16,.105,.015)*sh*gloss;
  }
  if(leaf){
    light+=vec3(.35,.21,.074)*gloss*sh*(1.-uNight);
  }
  vec3 col=base*(light+glow*(.57+1.2*uNight));
  if(lamp)col=tex.rgb*vec3(1.27,1.18,1.14)+vec3(.095,.034,.011);
  if((id==12.||id==13.||id==16.))col+=base*vec3(.305,.135,.02)*(1.-uNight);
  if(vP.y<SEA){
    float depth=SEA-vP.y;
    vec2 p=(vP.xz+vP.y*.32)*3.5;
    float caustic=1.-smoothstep(.012,.092,abs(noise2(p+uTime*.27)-noise2(p.yx*1.27-uTime*.32)));
    col+=vec3(.19,.33,.32)*caustic*sh;
    col*=vec3(.636,1.06,1.04);
  }
  float scatter=1.-exp(-dist*.0045-dist*dist*.000043);
  float towards=sat(dot(D,uSun));
  vec3 haze=mix(vec3(.494,.744,.919),vec3(.83,.572,.675),uDusk*.46+pow(towards,7.)*.32*uDusk);
  haze=mix(haze,vec3(.145,.242,.422),uNight);
  col=mix(col,haze,scatter);
  col+=vec3(1.,.576,.26)*pow(towards,18.)*(.34*uDusk+.04)*min(dist*.013,.81);
  col=mix(col,horizon(towards),smoothstep(109.-40.*uLow,181.-68.*uLow,dist));
  float alpha=1.;
  #ifdef GLASS
    float sheen=pow(1.-sat(dot(-D,n)),3.);
    col=mix(col,tex.rgb,.3)+vec3(.12,.17,.22)*sheen;
    alpha=mix(tex.a,.86,.45*sheen);
  #endif
  if(uReflect<.5&&all(equal(floor(vP-n*.001)+.5,uHit))){
    vec2 edge=abs(vQuad-.5);
    float outline=smoothstep(.47,.49,max(edge.x,edge.y));
    col=mix(col,vec3(.829,1.,.96),.07+.81*outline);
    alpha=max(alpha,outline);
  }
  gl_FragColor=vec4(col,alpha);
}`
