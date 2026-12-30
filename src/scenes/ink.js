import * as THREE from 'three';
import { particles } from './particles.js';
import { color, noiseGLSL, vertex } from './atmosphere.js';
import { noise2 } from './mountains.js';

const paper = 'vec3(.967,.926,.812)';

function silk(view){
  const {width:w,height:h,distance:d,mobile}=view;
  const sky=new THREE.Mesh(new THREE.PlaneGeometry(w*1.74,h*1.64),new THREE.ShaderMaterial({
    uniforms:{...view.air,aspect:{value:w/h},sun:{value:new THREE.Vector2(mobile?.30:.469,mobile?.208:.219)}},
    vertexShader:vertex,fragmentShader:noiseGLSL+`
      uniform float aspect;
      uniform vec2 sun;
      varying vec2 st;
      void main(){
        vec2 p=(vec2(st.x,1.-st.y)-.5)*vec2(1.74,1.64)+.5;
        float slub=grain(gl_FragCoord.xy);
        vec3 base=${paper}-.036*fbm(vec3(p*9.,5.))+.024*slub;
        base=mix(base,vec3(.70,.786,.713),.29*smoothstep(.08,.7,p.y));
        float disc=length((p-sun)*vec2(aspect,1.));
        vec3 leaf=mix(vec3(.79,.47,.196),vec3(.967,.78,.43),.52*slub+fbm(vec3(p*85.,0.)));
        base=mix(base,leaf,(1.-smoothstep(.074,.077,disc))*.88);
        gl_FragColor=vec4(base,1.);
      }`
  }));
  view.place(sky,w/2,h/2,-d*1.86);
}

const silhouette = [
  [[0,.123],[.045,.07],[.075,.152],[.15,.105],[.22,.052],[.257,.016],[.292,.029],[.302,.143],[.324,.174],[.35,.293],[.382,.251],[.418,.274],[.438,.406],[.48,.509],[.559,.515],[.68,.617],[.76,.71]],
  [[0,.313],[.117,.239],[.18,.29],[.22,.391],[.295,.334],[.374,.35],[.421,.487],[.47,.588],[.62,.66],[.815,.777]],
  [[0,.427],[.082,.489],[.214,.544],[.279,.67],[.335,.618],[.399,.661],[.48,.726],[.59,.751],[.64,.824],[.706,.925]],
  [[0,.602],[.12,.624],[.178,.733],[.267,.707],[.345,.796],[.371,.831],[.446,.873],[.516,.871],[.57,.933],[.68,.944],[.73,1.03]],
];
function edge(points,u) {
  const i=points.findIndex(([x])=>x>=u);
  if(i===0) return points[0][1];
  if(i<0) return 1.1;
  const [x,y]=points[i-1],[xx,yy]=points[i];
  return y+(yy-y)*(u-x)/(xx-x);
}

// Individual steep, folded strips follow the hanging-scroll contours.
// Texture coordinates describe brushwork, never the fog or the water.
function cliffs(view,art) {
  const {scene,distance:d,width:w,height:h,mobile}=view;
  const span=mobile?1.59:.831;
  const offset=mobile?-.24:-.038;
  for(const [layer,line] of silhouette.entries()){
    const geo=new THREE.PlaneGeometry(1,1,mobile?154:305,60);
    const {position,uv}=geo.attributes;
    const low=[.712,.786,.89,1.19][layer];
    const profile = new THREE.BufferAttribute(new Float32Array(position.count),1);
    geo.setAttribute('slope',profile);
    for(let i=0;i<position.count;i++){
      const u=uv.getX(i)*(.87+.16)-.16,v=1-uv.getY(i);
      const x=u*span+offset;
      const seam=.015*(noise2(65*u,layer)-.5)+.008*(noise2(184*u,layer)-.5);
      const high=edge(line,u)+seam;
      const bottom=low-.115*Math.max(0,u-.23);
      const y=Math.min(bottom,high)*(1-v)+bottom*v;
      const rift=noise2(u*22+noise2(u*6,v*1.24),v*2.81);
      const fold=(rift-.45)*.061+.022*noise2(u*93,v*8);
      const z=d*([-.27,-.108,.065,.242][layer]+.105*v+.045*Math.sin(v*Math.PI)+fold);
      const k=view.scaleAt(z);
      const py=mobile?.284+.723*y:.027+.993*y;
      position.setXYZ(i,(x-.5)*w*k,(.5-py)*h*k,z);
      profile.setX(i,v);
      uv.setXY(i,Math.abs(u),y);
    }
    geo.computeVertexNormals();
    const material=new THREE.ShaderMaterial({
      uniforms:{...view.air,art:{value:art},layer:{value:layer},shore:{value:low}},
      side:THREE.DoubleSide,transparent:true,forceSinglePass:true,
      vertexShader:'attribute float slope; varying float face;' + vertex.replace('st=uv;', 'st=uv; face=slope;'),
      fragmentShader:noiseGLSL+`
        varying float face;
        uniform sampler2D art;
        uniform float layer,shore;
        varying vec2 st;
        varying vec3 surface;
        void main(){
          vec2 q=st;
          float fiber=grain(gl_FragCoord.xy);
          float pool=cloudNoise(vec3(q*vec2(36.,10.),6.));
          float rock=noise3(vec3(240.*q.x,35.*q.y,layer));
          vec3 pigment=texture2D(art,vec2(q.x,1.-q.y)).rgb;
          float ink=clamp((.735-dot(pigment,vec3(.28,.58,.14)))*2.55,0.,1.);
          float mineral=smoothstep(.015,.226,pigment.g-pigment.r+.135);
          float exposed=clamp(1.-ink*.91-.16*mineral+.07*fiber,0.,1.);
          vec3 jade=mix(vec3(.64,.73,.52),vec3(.058,.426,.414),mineral);
          vec3 wash=mix(jade,vec3(.08,.22,.184),ink);
          wash=mix(wash,vec3(.044,.25,.29),mineral*.32);
          vec3 ground=mix(wash,${paper},pow(exposed,2.25)*.89);
          ground+=(pigment-vec3(.65,.59,.472))*.44+vec3(.053,.065,.083);
          ground+=.047*(rock-.5)+.05*(pool-.5)+.048*fiber;
          ground*=.96+.078*dot(normalize(surface),normalize(vec3(.35,.69,.85)));
          float fade=(1.-smoothstep(.0,.117,shore-q.y-.11*max(q.x-.23,0.)));
          ground=mix(ground,${paper},(.12-.034*layer)+fade*.75);
          // Two ribbons follow the source waterfall through the middle ravine.
          float delta=q.x-.237-.028*smoothstep(.424,.546,q.y)-.002*sin(81.*q.y);
          float stream=(1.-smoothstep(.0009,.0028,abs(abs(delta)-.0035)))*smoothstep(.39,.454,q.y)*(1.-smoothstep(.57,.611,q.y));
          float glint=noise3(vec3(220.*q.x,90.*q.y-clock*2.75,layer));
          ground=mix(ground,vec3(.996,.986,.88),stream*(.48+.49*glint));
          float alpha=smoothstep(.0,.06,face+.041*ink);
          alpha*=smoothstep(.0,.19,1.-face);
          alpha*=smoothstep(-.01,.14,ink+.11*(1.-exposed)+.08*stream+.085*(pool-.5));
          if(alpha<.02) discard;
          gl_FragColor=vec4(ground,alpha);
        }`
    });
    const cliff = new THREE.Mesh(geo,material);
    cliff.renderOrder=[-78,-34,21,88][layer];
    scene.add(cliff);
  }
}

// Profiles sweep over depth towards the river, with a separate far, middle
// and near bank. Foreshortening exposes the valleys as the camera turns.
function karst(view,level) {
  const {scene,distance:d,width:w,height:h,mobile}=view;
  const geo=new THREE.PlaneGeometry(1,1,mobile?170:326,35);
  const {position,uv}=geo.attributes;
  for(let i=0;i<position.count;i++){
    const u=uv.getX(i)*1.58-.29,v=1-uv.getY(i);
    const x=u*8.6+9.1*level;
    const curve=noise2(x*1.1+v*.6,7.61)+.41*noise2(3.1*x,v*2.5+3.29)+.21*noise2(6.3*x,8.7+v*3)+.097*noise2(17.2*x,v*6);
    const z=d*([-.99,-.68,-.422,-.068,.144][level]+.215*v-.053*noise2(x,v*2));
    const k=view.scaleAt(z);
    const retreat=.123*Math.exp(-(((u-.776)/.18)**2));
    const ridge=.528+retreat+.063*level+.059*Math.cos(8*u-1.16*level)-curve*.15;
    const right=level>2;
    const peak=right ? .791-.15*curve+.048*(level-3)+(mobile?.68:.37)*Math.max(0,.99-u) : ridge;
    const horizon=mobile?.17+.741*peak:peak;
    const y=(.5-horizon)*h*k;
    const fall=v**1.78;
    position.setXYZ(i,(u-.5)*w*k, y*(1-fall)+Math.min(y-1,-.38*h)*fall,z);
  }
  geo.computeVertexNormals();
  scene.add(new THREE.Mesh(geo,new THREE.ShaderMaterial({
    side:THREE.DoubleSide,uniforms:{...view.air,level:{value:level},span:{value:w}},
    vertexShader:vertex,fragmentShader:noiseGLSL+`
      varying vec3 world,surface;
      varying vec2 st;
      uniform float level,span;
      void main(){
        vec3 p=world/span;
        float dry=cloudNoise(p*vec3(221.,44.,46.)+surface*.77);
        float patina=cloudNoise(p*38.+dry*.43);
        float shine=dot(normalize(surface),normalize(vec3(.81,.5,.2)));
        float rim=smoothstep(.92,1.,st.y);
        float ink=.24+.127*level+.137*shine+.44*(dry-.5);
        vec3 tone=mix(vec3(.28,.496,.437),vec3(.082,.304,.313),patina);
        vec3 ridge=mix(${paper},tone,ink*(.55+.45*st.y));
        ridge+=.041*grain(gl_FragCoord.xy);
        ridge+=rim*vec3(.088,.053,.01);
        gl_FragColor=vec4(ridge,1.);
      }`
  })));
}

function river(view) {
  const {scene,camera,width:w,height:h,distance:d}=view;
  const y=-h*(view.mobile?.284:.223);
  const mirror=camera.clone(), matrix=new THREE.Matrix4();
  const res=view.mobile?320:600;
  const reflection=new THREE.WebGLRenderTarget(res,Math.round(res*h/w));
  const surface=new THREE.Mesh(new THREE.PlaneGeometry(5*w,2.22*d,4,4),new THREE.ShaderMaterial({
    uniforms:{...view.air,reflection:{value:reflection.texture},mirror:{value:matrix},span:{value:w}},
    vertexShader:vertex,fragmentShader:noiseGLSL+`
      varying vec3 world;
      uniform sampler2D reflection;
      uniform mat4 mirror;
      uniform float span;
      void main(){
        vec4 clip=mirror*vec4(world,1.);
        vec2 uv=.5+.5*clip.xy/clip.w;
        vec2 p=world.xz/span;
        float flow=fbm(vec3(p*vec2(11.,175.)+vec2(-clock*.28,clock*.77),clock*.12));
        float fine=noise3(vec3(p*vec2(63.,547.)+flow,clock*.53));
        uv+=vec2(.019,.093)*(flow-.5)+.009*(fine-.5);
        vec3 image=texture2D(reflection,uv).rgb;
        vec3 lake=mix(vec3(.486,.688,.631),${paper},.48+.41*flow);
        vec3 c=mix(lake,image,.38+.2*fine);
        c+=.046*grain(gl_FragCoord.xy);
        c+=vec3(.19,.154,.081)*smoothstep(.74,.91,.51*flow+.49*fine);
        gl_FragColor=vec4(c,1.);
      }`
  }));
  surface.rotation.x=-Math.PI/2;
  surface.position.set(0,y,0);
  scene.add(surface);
  const dir=new THREE.Vector3();
  view.before=renderer=>{
    mirror.position.copy(camera.position);
    mirror.position.y=2*y-camera.position.y;
    camera.getWorldDirection(dir);
    dir.y*=-1;
    mirror.up.set(0,1,0).applyQuaternion(camera.quaternion);
    mirror.up.y*=-1;
    mirror.lookAt(dir.add(mirror.position));
    mirror.updateMatrixWorld();
    matrix.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse);
    surface.visible=false;
    renderer.setRenderTarget(reflection);
    renderer.render(scene,mirror);
    renderer.setRenderTarget(null);
    surface.visible=true;
  };
  view.cleanup.push(()=>reflection.dispose());
  return y;
}

function mist(view) {
  const {width:w,height:h,distance:d,mobile}=view;
  for(const [z,y,x,len,thick] of [[-.58,.492,.48,1.7,.33],[-.314,.573,.61,1.6,.28],[-.132,.49,.177,.82,.22],[.017,.621,.32,1.35,.27],[.216,.768,.66,1.17,.19]]){
    const veil = new THREE.Mesh(new THREE.PlaneGeometry(w*len,h*thick),new THREE.ShaderMaterial({
      uniforms:{...view.air,seed:{value:13*z}},
      vertexShader:vertex,fragmentShader:noiseGLSL+`
        uniform float seed;
        varying vec2 st;
        void main(){
          vec3 p=vec3(4.*st.x-.043*clock,2.8*st.y,seed+clock*.021);
          float eddy=fbm(p);
          float wisps=fbm(p*2.5+eddy*2.9);
          float a=st.y-.59+.13*sin(8.*st.x+seed+clock*.068)+.48*(eddy-.5);
          float fade=smoothstep(.0,.17,st.x)*(1.-smoothstep(.79,1.,st.x));
          fade*=smoothstep(.0,.16,st.y)*(1.-smoothstep(.81,1.,st.y));
          gl_FragColor=vec4(${paper},fade*exp(-a*a*22.)*smoothstep(.1,.86,.49*eddy+.64*wisps)*.96);
        }`,
      transparent:true,depthWrite:false
    }));
    view.place(veil,x*w,(mobile?.21+.744*y:y)*h,z*d);
    veil.renderOrder=Math.floor(z*300);
  }
}

function junks(view,water) {
  const group=new THREE.Group();
  const brush=new THREE.MeshBasicMaterial({color:color('#433a29'),side:THREE.DoubleSide});
  function stroke(points,radius) {
    const arc=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));
    group.add(new THREE.Mesh(new THREE.TubeGeometry(arc,14,radius,5),brush));
  }
  stroke([[-32,6,0],[-23,3,0],[13,3,0],[27,5,0],[31,7,0]],1.44);
  stroke([[-26,3,0],[-15,1.1,0],[18,1.1,0],[27,4,0]],1.49);
  const awning=new THREE.Mesh(new THREE.CylinderGeometry(7,7,23,16,1,false,0,Math.PI),new THREE.MeshBasicMaterial({color:color('#987341'),side:THREE.DoubleSide}));
  awning.rotation.z=Math.PI/2; awning.position.set(-4,4,0); awning.rotation.y=Math.PI/2;
  group.add(awning);
  stroke([[14,4,0],[15,11,0],[12,16,0]],1.8);
  stroke([[9,15,0],[12,18,0],[16,15,0]],1);
  stroke([[10,13,1],[31,0,4]],.62);
  const scale=view.mobile?.58:1.14;
  group.scale.setScalar(scale);
  group.position.set(view.width*.082,water,view.distance*.235);
  view.scene.add(group);
  return t=>{
    group.position.x=view.width*.082+scale*8*Math.sin(t*.16);
    group.rotation.z=.018*Math.cos(t*.87);
  };
}

export async function album(view,texture) {
  const art=await texture('media/themes/celadon.webp');
  silk(view);
  for(let n=0;n<5;n++) karst(view,n);
  cliffs(view,art);
  mist(view);
  const boat=junks(view,river(view));
  const {width:w,height:h,distance:d}=view;
  const foil=particles(view,view.mobile?65:174,(_,r)=>[(r()-.5)*w*1.48,(r()-.5)*h*1.28,(r()-.17)*d*.53,
    r()*2.8+.63,.82,.614,.212],340,false);
  view.scene.add(foil);
  return (t,x,y,scroll)=>{
    foil.position.set(21*Math.sin(t*.085),-16*Math.sin(t*.11),0);
    foil.material.uniforms.clock.value=t;
    boat(t);
    const sheet=view.canvas.parentElement.parentElement;
    const fold=(.46*x-1.3*scroll).toFixed(3)+'deg';
    if(sheet.style.getPropertyValue('--leaf')!==fold) sheet.style.setProperty('--leaf',fold);
  };
}
