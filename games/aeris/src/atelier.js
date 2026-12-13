import * as T from 'three'

// Both surfaces are generated in the existing game context, without texture
// downloads, a second renderer or post-processing targets.
const shared=`
  varying vec2 v;
  uniform float uTime;
  uniform vec3 uTint;
  float line(float d,float width){
    float a=max(.00012,.6*fwidth(d));
    return 1.-smoothstep(width-a,width+a,abs(d));
  }
  float marks(vec2 z,float r,float phase){
    float a=atan(z.y,z.x)*1.27323954+phase;
    float d=abs(fract(a+.5)-.5);
    float bead=abs(r-1.)+.78*d;
    float medallion=.7*line(bead-.054,.003)+1.3*line(bead,.026);
    return medallion;
  }
`
const night=shared+`
  uniform vec2 uScale,uPivot;
  float hash(vec2 p){
    vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
    p3+=dot(p3,p3.yzx+33.33);
    return fract((p3.x+p3.y)*p3.z);
  }
  float stars(vec2 p,float size){
    vec2 cell=floor(p);
    float h=hash(cell);
    vec2 pt=abs(fract(p)-(.24+.52*vec2(fract(h*13.),fract(h*9.1))));
    float w=size*(.38+.62*fract(h*6.));
    float a=max(.004,.53*fwidth(p.x));
    float body=1.-smoothstep(w-a,w+a,max(pt.x,pt.y));
    float flare=exp(-54.*min(pt.x,pt.y)-13.*(pt.x+pt.y))*step(.9,h);
    float glow=exp(-15.*length(pt));
    return (body+.32*glow+2.*flare)*smoothstep(.44,.95,h)*(.66+.31*sin(uTime*.97+61.*h));
  }
  void main(){
    vec2 p=(v-uPivot)*uScale;
    float t=uTime*.16;
    float r=length(p);
    float y=p.y+.078*sin(p.x*3.+t)+.042*cos(p.x*6.3-t*.7)+.09*p.x;
    float haze=exp(-4.5*abs(y-.15));
    float curtains=.55+.26*cos(p.x*22.+t*2.+y*2.)+.15*cos(p.x*38.+t*2.+sin(y*3.5));
    vec3 base=mix(vec3(.029,.046,.114),vec3(.104,.125,.262),exp(-1.88*r));
    base+=vec3(.09,.06,.17)*exp(-5.*abs(y+.06))*(.92+cos(p.x*5.5-t)*.35);
    base+=vec3(.036,.157,.192)*haze*curtains;
    base+=uTint*(.225*exp(-7.*r*r)+.06*haze);
    base*=1.-.43*smoothstep(.25,1.36,r);
    float fog=exp(-8.5*abs(p.y+.354));
    base+=fog*(vec3(.069,.072,.112)+uTint*.05);
    float mask=.4+.6*(1.-smoothstep(.25,1.,abs(p.x)));
    base+=vec3(.7,.86,1.)*stars(p*37.+vec2(t*.22,0.),.026)*.51*mask;
    base+=mix(uTint,vec3(.94,.97,1.),.51)*stars(p*10.-vec2(t*.15,t*.54),.019)*mask*.83;
    vec2 z=(p-vec2(0.,.074))/.467;
    float d=length(z);
    float a=atan(z.y,z.x);
    float ticks=cos(96.*a+t*1.6);
    float etch=.19*line(d-.937,.0018)+.4*line(d-1.,.002)+.13*line(d-1.016,.0015);
    etch+=.32*line(d-.96,.012)*smoothstep(.73,.95,ticks);
    etch+=.32*line(d-.854,.002)*smoothstep(-.6,.8,cos(8.*a-t));
    etch+=.72*marks(z,d,.051*t);
    float beam=exp(-80.*abs(d-1.))*(.68+.29*cos(8.*a+1.3*t));
    base+=mix(uTint,vec3(1.,.87,.67),.45)*(etch+.083*beam);
    base+=(hash(gl_FragCoord.xy)-.5)*.012;
    gl_FragColor=vec4(base,1.);
  }`
const floor=shared+`
  void main(){
    float d=length(v),t=uTime*.16;
    float a=atan(v.y,v.x);
    vec3 c=mix(vec3(.081,.106,.212),uTint,.062+exp(-d*d*2.)*.13);
    float rim=.42*line(d-.978,.009)+.6*line(d-1.,.003)+.3*line(d-1.18,.006);
    rim+=.26*line(d-.844,.008)*smoothstep(.21,.48,cos(a*16.+t));
    rim+=.5*line(d-1.115,.042)*smoothstep(.71,.81,cos(72.*a-2.*t));
    rim+=.91*marks(v,d,t*.4);
    rim+=.19*line(d-1.37,.008)*smoothstep(.0,.6,cos(a*8.-t));
    float rays=pow(max(0.,cos(a*8.+t*2.5)),10.)*.41+.14;
    vec3 radiance=mix(uTint,vec3(1.,.99,.93),.3);
    c+=radiance*(rim+.46*exp(-6.*abs(d-1.))*rays+.17*exp(-18.*abs(d-1.)));
    c+=vec3(.03,.06,.1)*exp(-2.*d);
    gl_FragColor=vec4(c,.96*(1.-smoothstep(1.1,2.15,d)));
  }
`
export function atelier(scene,uniforms){
  const sky=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms,depthTest:false,depthWrite:false,
    vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:night
  }))
  sky.frustumCulled=false
  sky.renderOrder=-12
  const stage=new T.Mesh(new T.PlaneGeometry(5,5),new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,
    vertexShader:'varying vec2 v;void main(){v=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:floor
  }))
  stage.rotation.x=-Math.PI/2
  stage.position.y=-.01
  stage.renderOrder=-8
  scene.add(sky,stage)
}

// Reuse the two offscreen buffers already allocated for water and bloom.
// Smooth only high-contrast staircase edges, preserving the pixel relief.
export function polish(view){
  const {r,main,glow,lightPass,postCamera}=view
  const pass=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms:view.u,depthTest:false,depthWrite:false,
    vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`
      uniform sampler2D uScene,uGlow;
      uniform vec2 uRes;
      varying vec2 v;
      float lum(vec2 point){return dot(texture2D(uScene,point).rgb,vec3(.264,.61,.126));}
      void main(){
        vec2 s=1./uRes;
        vec3 base=texture2D(uScene,v).rgb;
        float tl=lum(v+vec2(-s.x,s.y)),tr=lum(v+s);
        float bl=lum(v-s),br=lum(v+vec2(s.x,-s.y));
        vec2 axis=vec2(tl+tr-bl-br,tl+bl-tr-br);
        float energy=dot(axis,axis);
        if(energy>.024){
          vec2 tangent=s*.71*axis*inversesqrt(energy);
          vec3 edge=.5*(texture2D(uScene,v+tangent).rgb+texture2D(uScene,v-tangent).rgb);
          base=mix(base,edge,.69*smoothstep(.024,.52,energy));
        }
        vec3 bloom=texture2D(uGlow,v).rgb*.32;
        for(int i=0;i<4;i++){
          vec2 offset=vec2(i<2?-1.:1.,i%2==0?-1.:1.)*7.5*s;
          bloom+=texture2D(uGlow,v+offset).rgb*.17;
        }
        gl_FragColor=vec4(base+bloom*.17*(1.-base*.72),1.);
      }
    `
  }))
  pass.frustumCulled=false
  return {
    draw(scene,camera){
      const low=view.u.uLow.value>.5
      r.setRenderTarget(low?null:main)
      r.render(scene,camera)
      if(low)return
      const sun=view.u.uLightScreen.value,depth=sun.z
      sun.z=-1
      r.setRenderTarget(glow)
      r.render(lightPass,postCamera)
      sun.z=depth
      r.setRenderTarget(null)
      r.render(pass,postCamera)
    },
    dispose(){pass.geometry.dispose();pass.material.dispose()}
  }
}
