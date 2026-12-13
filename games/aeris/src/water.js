import {common,shadow} from './shaders.js'

export const glowFS=common+`
varying vec2 vUv;
uniform sampler2D uScene;
uniform vec3 uLightScreen;
uniform vec2 uRes;
void main(){
  vec3 total=vec3(0.);
  vec2 dir=(uLightScreen.xy-vUv)*.038;
  float shine=0.;
  for(int i=0;i<6;i++){
    float a=float(i)*2.4;
    vec3 c=texture(uScene,vUv+vec2(cos(a),sin(a))*sqrt(float(i))*3.5/uRes).rgb;
    total+=c*smoothstep(.727,1.,dot(c,vec3(.36,.5,.14)));
  }
  if(uLightScreen.z>.0&&uLow<.5){
    for(int i=0;i<16;i++){
      vec2 p=vUv+dir*(float(i)+.4);
      float b=dot(texture(uScene,p).rgb,vec3(.54,.365,.095));
      shine+=smoothstep(.768,1.,b)*(.92-float(i)*.032);
    }
  }
  gl_FragColor=vec4(total*.16667,shine*.077);
}`

export const waterFS=common+shadow+`
varying vec2 vUv;
uniform sampler2D uScene,uDepth,uMirror,uGlow;
uniform mat3 uRay;
uniform vec3 uEye;
uniform vec4 uSurge;
uniform vec2 uRes;
float distanceAt(vec2 uv){
  float z=texture(uDepth,uv).x;
  return 15./(300.-299.95*z);
}
float wave(vec2 p,float t) {
  return noise2(p*vec2(1.11,3.6)+vec2(t*.33,-t*.72))*.52+
    noise2(p*vec2(.67,1.87)+vec2(-t*.52,t*.55))*.36+
    noise2(p*vec2(3.98,8.4)+vec2(t*.28,-t*1.03))*.12;
}
vec3 magma(vec3 d,float travel,float bottom){
  // Pixel-sized crust floats on a slowly shearing, luminous layer. The vein
  // width grows slightly with distance to keep the thin cracks from aliasing.
  vec2 p=floor((uEye.xz+d.xz*travel)*14.)/14.;
  float t=uTime;
  vec2 q=p*.56;
  q+=vec2(noise2(q*.47+t*.072),noise2(q.yx*.53-t*.058))*1.75;
  float crust=noise2(q+t*vec2(.066,-.034))*.67+noise2(q*2.1-t*.05)*.24+noise2(q*4.8)*.09;
  float w=.009+min(.038,travel*.00078);
  float molten=1.-smoothstep(w,w+.093,abs(crust-.493));
  float seam=1.-smoothstep(.025,.355,bottom-travel);
  vec3 lava=mix(vec3(.292,.028,.122),vec3(.953,.157,.036),sat(.18+crust*.57+molten*.36));
  lava+=vec3(.135,.056,.028)*noise2(p*4.);
  lava+=vec3(.87,.394,.025)*molten+vec3(.3,.278,.173)*pow(molten,5.);
  lava+=vec3(.82,.64,.276)*seam;
  lava=mix(lava,vec3(1.,.268,.026),smoothstep(28.,102.,travel)*.68);
  return mix(lava,horizon(dot(d,uSun)),smoothstep(57.,159.,travel));
}
vec3 surface(vec3 d,vec3 col,float travel,float bottom,float lens){
  vec3 p=uEye+d*travel;
  vec2 st=p.xz;
  float t=uTime;
  vec2 ep=vec2(.092,0.);
  float a=wave(st,t);
  vec2 slope=vec2(a-wave(st+ep,t),a-wave(st+ep.yx,t));
  float fade=1.-smoothstep(46.,175.,travel);
  slope*=fade;
  vec3 normal=normalize(vec3(slope.x*.73,1.,slope.y*.435));
  vec3 reflected=reflect(d,normal);
  float depth=max(.0,bottom-travel);
  float fresnel=pow(1.-sat(-dot(normal,d)),3.);
  float sun=sat(dot(reflected,uSun));
  float glitter=pow(sun,1150.)+.24*pow(sun,145.);
  vec2 bend=vec2(slope.x*.14,slope.y*.165);
  vec2 muv=clamp(vec2(vUv.x,1.-vUv.y)+bend*vec2(1.,-1.),.001,.999);
  vec3 mirror=texture(uMirror,muv).rgb;
  vec2 refractUV=vUv+bend*.37*sat(depth*.46);
  if (distanceAt(refractUV)*lens>travel)col=texture(uScene,refractUV).rgb;
  float shadow=occlusion(p+vec3(0.,.036,0.));
  vec3 deep=vec3(.01,.274,.397);
  vec3 shoal=mix(vec3(.024,.79,.775),deep,1.-exp(-depth*.111));
  shoal*=mix(vec3(.47,.66,.72),vec3(.99,1.,1.),shadow);
  shoal=mix(shoal,shoal*vec3(.41,.43,.62),uNight);
  vec3 water=mix(col*vec3(.71,1.02,1.03),shoal,1.-exp(-depth*.36));
  water+=vec3(.025,.105,.088)*(.2+a)*(.7+.3*shadow)*(1.-uNight);
  float weight=sat(.145+.86*fresnel+smoothstep(36.,104.,travel)*.295);
  water=mix(water,mirror*vec3(.871,.982,1.04),weight);
  water+=vec3(.65,.945,1.)*smoothstep(.692,.865,a)*.435*fade;
  water+=mix(vec3(1.,.675,.37),vec3(.48,.63,.86),uNight)*glitter*1.836*shadow;
  float line=(1.-smoothstep(.02,.48,depth))*(.12+a*.6);
  water+=vec3(.68,.91,.893)*line;
  return mix(water,horizon(max(.0,dot(d,uSun))),smoothstep(74.,208.,travel));
}
void main(){
  vec3 ray=uRay*vec3(vUv*2.-1.,1.);
  float lens=length(ray);
  ray/=lens;
  float bottom=distanceAt(vUv)*lens;
  vec3 col=texture(uScene,vUv).rgb;
  float seaT=(SEA-uEye.y)/ray.y;
  if(uRift>.5){
    if(uEye.y<SEA){
      col=mix(col,vec3(1.,.219,.055),.61+.26*sat(bottom*.14));
    }else if(seaT>.0&&seaT<bottom&&seaT<223.){
      col=magma(ray,seaT,bottom);
    }
  }else if(uEye.y>=SEA){
    if(seaT>.0&&seaT<bottom&&seaT<223.)col=surface(ray,col,seaT,bottom,lens);
  }else{
    float thick=ray.y>.0?min(bottom,seaT):bottom;
    vec3 fog=mix(vec3(.018,.243,.32),vec3(.178,.774,.77),sat(ray.y))*(1.-uNight*.57);
    col=mix(col*vec3(.54,.964,1.16),fog,1.-exp(-thick*.107));
    if(ray.y>.0&&seaT<bottom)col=mix(col,fog,.235+.12*wave(ray.xz*seaT+uEye.xz,uTime));
  }
  float glare=pow(sat(dot(uSun,ray)),11.);
  vec4 glow=texture(uGlow,vUv);
  vec3 bloom=glow.rgb*.26;
  for(int i=0;i<4;i++){
    vec2 s=vec2(i<2?-1.:1.,i%2==0?-1.:1.)*11.0/uRes;
    bloom+=texture(uGlow,vUv+s).rgb*.185;
  }
  if(uRift>.5){
    col+=bloom*vec3(.235,.125,.084)+glow.a*vec3(.124,.049,.017)*glare;
  }else{
    col+=bloom*(.047+.20*uNight)+(glow.a*vec3(1.,.624,.238)*(.08+.104*uDusk)+vec3(.04,.018,.011))*glare*(1.-uNight);
  }
  float vig=dot(vUv-.5,vUv-.5);
  col*=1.025-vig*vig*.655;
  if(uSurge.a>.001){
    // Shape the edges with the cast colour. Keep the centre clear and
    // retain the enemy telegraphs even in a bright sky.
    float fade=smoothstep(.017,.42,vig)*uSurge.a;
    col*=1.-.43*fade;
    col+=uSurge.rgb*(fade*.082+.17*uSurge.a*bloom);
  }
  col=col*(1.148-.119*col)-.045;
  float lum=dot(col,vec3(.25,.63,.12));
  col=mix(vec3(lum),col,1.098);
  col+=(fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))))-.5)/255.;
  gl_FragColor=vec4(col,1.);
}`
