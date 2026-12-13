// Colours in the game passes use a display-referred palette, including fog.
export const common = `
uniform highp sampler2D uNoise;
uniform vec3 uSun;
uniform float uTime, uNight, uDusk, uLow, uRift;
const float SEA=5.72;
float noise2(vec2 p) { return texture(uNoise,p*(1./256.)).r; }
float sat(float x){return clamp(x,0.,1.);}
vec3 horizon(float a) {
  if(uRift>.5)return mix(vec3(.665,.139,.33),vec3(1.,.468,.235),sat(a)*sat(a));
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
vec3 eclipse(vec3 d,float a,float y,float t){
  // Project the umbra onto the sky sphere so it stays circular as the camera
  // rotates. Two thin animated layers give the corona irregular filaments.
  float radius=.135, dist=length(d-uSun);
  vec3 right=normalize(cross(uSun,vec3(0.,1.,0.)));
  vec2 disk=vec2(dot(d,right),dot(d,cross(right,uSun)));
  vec2 radial=disk/max(.0001,length(disk));
  float rim=dist-radius;
  vec3 sky=mix(horizon(a),vec3(.212,.058,.309),1.-exp(-y*4.75));
  sky=mix(sky,vec3(.058,.042,.161),smoothstep(.18,.94,y));
  vec2 p=d.xz/(.12+y)*1.93;
  float haze=fbm(p*vec2(.68,1.53)+vec2(.012*t,0.));
  float gas=fbm(p*vec2(.74,3.)+haze*2.+vec2(0.,-.019*t));
  float band=exp(-abs(d.y-.46-.33*d.x)*6.);
  sky+=vec3(.57,.112,.265)*band*smoothstep(.24,.79,haze);
  sky+=vec3(.195,.137,.487)*smoothstep(.47,.79,gas)*smoothstep(.09,.6,y);
  sky=mix(sky,vec3(.134,.063,.205),smoothstep(.51,.79,haze+.06*gas)*.55);
  vec2 star=vec2(atan(d.z,d.x),asin(clamp(d.y,-1.,1.)))*164.;
  float spark=smoothstep(.976,1.,noise2(floor(star)+.5));
  sky+=vec3(1.,.843,.607)*spark*max(0.,1.-length(fract(star)-.5)*2.2)*smoothstep(.04,.52,y);
  float flame=noise2(radial*15.+t*.07)+noise2(radial*42.-t*.11)*.38;
  float edge=abs(rim);
  sky+=vec3(1.,.177,.034)*exp(-edge*5.)*(.61+flame*.43);
  sky+=vec3(1.,.415,.074)*exp(-edge*29.)*(.53+flame*.81);
  sky+=vec3(1.,.92,.68)*exp(-edge*127.)*(1.2+flame);
  vec3 moon=vec3(.079,.037,.125)+vec3(.31,.073,.061)*exp(-edge*69.);
  moon+=vec3(.25,.026,.089)*(1.-smoothstep(-.14,.14,disk.y))*smoothstep(.01,.135,dist);
  return mix(moon,sky,smoothstep(-.003,.001,rim));
}
void main(){
  vec3 d=normalize(vDir);
  float a=dot(uSun,d), y=max(.0,d.y), t=uTime;
  if(uRift>.5){gl_FragColor=vec4(eclipse(d,a,y,t),1.);return;}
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
attribute vec4 info;
void main(){
  gl_Position=info.y>5.5?vec4(2.,2.,2.,1.):projectionMatrix*modelViewMatrix*vec4(position,1.);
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
varying vec2 vUV;
varying vec3 vP, vN;
varying vec3 vMat;
uniform float uTime;
const vec3 normals[7]=vec3[7](vec3(0,1,0),vec3(0,-1,0),vec3(1,0,0),vec3(-1,0,0),vec3(0,0,1),vec3(0,0,-1),vec3(0,1,0));
void main(){
  int i=gl_VertexID&3;
  vec2 uv=vec2(i==1||i==2?1.:0.,i>1?1.:0.);
  vUV=(vec2(mod(info.x,8.),floor(info.x/8.))+.25+uv*.5)*.125;
  vP=position;
  vN=normals[int(info.y)];
  vMat=vec3(info.x,info.z/255.,info.w/128.);
  if(info.y>5.5)vP.x+=uv.y*(.047*sin(uTime*1.79+vP.x*.6+vP.z*1.69)+.024*sin(uTime*2.38+vP.x*1.97));
  gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
}`

export const terrainFS=common+shadow+`
varying vec2 vUV;
varying vec3 vP, vN;
varying vec3 vMat;
uniform sampler2D uAtlas;
uniform float uReflect;
uniform vec3 uLamp[4];
uniform vec3 uHand,uRelic,uGate;
uniform vec3 uHit;
void main(){
  if(uReflect>.5 && vP.y<SEA-.025)discard;
  float id=floor(vMat.x+.5);
  bool plant=id>19.;

  vec4 tex=texture(uAtlas,vUV);
  if(plant&&tex.a<.42)discard;
  vec3 base=tex.rgb*(.25+.75*vMat.z);
  if (plant)base/=max(.65,tex.a);
  vec3 D=vP-cameraPosition;
  float dist=length(D);
  D/=dist;
  vec3 n=vN;
  bool leaf=id==6.||(id>=12.&&id<=14.)||id==16.;
  float sh=occlusion(vP+n*.139);
  float angle=dot(n,uSun);
  float lambert=sat((angle+.045)*1.15);
  if(n.y>.9)lambert=max(lambert,.68);
  if(leaf||plant)lambert=.27+.76*lambert;
  float ao=vMat.y;
  vec3 glow=vec3(0.);
  if(dist<55.)for(int i=0;i<4;i++){
    vec3 toLamp=uLamp[i]-vP;
    float rad=dot(toLamp,toLamp);
    if(rad<54.){
      glow+=vec3(1.35,.63,.102)*max(.0,dot(n,normalize(toLamp))*.7+.3)*max(.0,1.-rad/54.)/(1.+rad*.4);
    }
  }
  if(dist<16.){
    vec3 toHand=uHand-vP;
    float rr=dot(toHand,toHand);
    if(rr<29.)glow+=uRelic*(.4+.6*max(0.,dot(n,normalize(toHand))))*(1.-rr/29.)/(1.+rr*.45);
  }
  vec3 toGate=uGate-vP;
  float gg=dot(toGate,toGate);
  if(gg<30.){
    vec3 aura=mix(vec3(1.52,.25,.105),vec3(.08,1.41,.95),uRift);
    glow+=aura*max(.1,dot(n,normalize(toGate))*.7+.3)*(1.-gg/30.)*(.95+.1*sin(3.*uTime))/(1.+gg*.31);
  }
  vec3 col;
  if(uRift>.5){
    float luminous=sat(dot(D,uSun));
    vec3 mineral=base;
    if(id==3.||id==11.||id==15.||id==9.){
      mineral*=id==3.?vec3(.72,.55,.84):vec3(.98,.82,1.03);
    }
    vec3 ash=vec3(.331,.277,.594)+.085*n.y+.036*n.x;
    vec3 sunset=vec3(.764,.298,.238)*sh*lambert;
    float below=exp(-max(vP.y-SEA,0.)*.54)*(1.-sat(n.y)*.83);
    float flicker=noise2(vP.xz*.43+vec2(uTime*.125,.0));
    col=mineral*(ash+sunset+glow*1.28)*(.31+.69*ao);
    col+=vec3(1.,.19,.028)*below*(1.06+.32*flicker);
    if(id==8.)col=tex.rgb*vec3(1.44,1.04,.69)+vec3(.135,.023,.01);
    if(id==12.||id==13.||id==16.){
      vec3 ember=id==13.?vec3(1.,.72,.25):id==12.?vec3(1.,.196,.113):vec3(.72,.049,.215);
      col=mix(col,ember*(.82+base.r*.32),.8+.18*sin(vP.y*.81+uTime*1.8));
    }
    float haze=1.-exp(-dist*.006-dist*dist*.000084);
    vec3 fog=mix(vec3(.707,.113,.288),vec3(.251,.096,.415),smoothstep(6.,33.,vP.y));
    fog+=vec3(.34,.207,.073)*pow(luminous,7.);
    col=mix(col,fog,haze);
    col=mix(col,horizon(luminous),smoothstep(94.-26.*uLow,169.-60.*uLow,dist)*.68);
  }else{
    vec3 ambient=vec3(.411,.518,.674)+n.y*.132+n.x*.048-n.z*.035;
    ambient=mix(ambient,vec3(.224,.341,.536)+n.y*.074,uNight);
    vec3 sunColor=mix(vec3(.495,.444,.364),vec3(.786,.535,.263),uDusk);
    sunColor=mix(sunColor,vec3(.269,.395,.546),uNight);
    vec3 light=(ambient+sh*lambert*sunColor)*mix(vec3(.085,.197,.31),vec3(1.),ao*ao*.6+.4*ao);
    float gloss=pow(max(dot(D,uSun),0.),6.);
    if(id==1.||id==17.||plant){
      float patchValue=noise2(vP.xz*.18);
      base*=vec3(.83+patchValue*.37,.95+patchValue*.115,.94+patchValue*.105);
      light+=vec3(.16,.105,.015)*sh*gloss;
    }
    if(leaf||plant){
      light+=vec3(.35,.21,.074)*gloss*sh*(1.-uNight);
    }
    col=base*(light+glow*(.57+1.2*uNight));
    if(id>=24.&&base.b>.36)col+=base*vec3(.34,.59,.58)*(.22+.78*uNight)*smoothstep(.22,.72,base.b);
    if(id==8.)col=tex.rgb*vec3(1.27,1.18,1.14)+vec3(.095,.034,.011);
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
  }
  if(!plant&&all(lessThan(abs(vP-uHit),vec3(.5001)))){
    vec3 edge=abs(vP-uHit)*(1.-abs(n));
    col=mix(col,vec3(.829,1.,.96),.07+.81*smoothstep(.48,.492,max(edge.x,max(edge.y,edge.z))));
  }
  gl_FragColor=vec4(col,1.);
}`
