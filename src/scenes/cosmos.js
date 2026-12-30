import * as THREE from 'three';
import { particles } from './particles.js';
import { noiseGLSL, vertex, skyPass, color } from './atmosphere.js';
import { mountains } from './mountains.js';

function heavens(view,cx,cy) {
  const {width:w,height:h,distance:d,mobile}=view;
  skyPass(view,`
    uniform vec2 aspect,center;
    void main(){
      vec3 r=normalize(ray);
      vec2 p=r.xy/-r.z*aspect;
      vec2 q=(p-center)*vec2(1.35,1.);
      vec3 uv=vec3(q.x*3.,q.y*4.,2.+.003*clock);
      float vapor = fbm(uv*2.+fbm(uv*3.2)*2.);
      float lane = p.y-.65*p.x+.041+.28*(vapor-.5);
      float path = exp(-lane*lane*34.);
      float lace = fbm(uv*7.+3.*vapor);
      vec3 c=vec3(.013,.032,.081);
      c+=vec3(.029,.104,.207)*exp(-dot(q,q)*3.4);
      c+=vec3(.065,.15,.32)*path*(.36+vapor)*smoothstep(.22,.72,lace);
      c+=vec3(.18,.103,.15)*pow(vapor,3.)*path;
      c+=vec3(.17,.28,.44)*exp(-pow(abs(p.y+.326)*7.,2.))*(.55+.45*lace);
      gl_FragColor=vec4(c+.006*grain(gl_FragCoord.xy),1.);
    }`,{aspect:{value:new THREE.Vector2(d/w,d/h)},center:{value:new THREE.Vector2(cx/w-.5,.5-cy/h)}},480000);
  const stars = particles(view,mobile?3400:10500,(i,r,g)=>{
    const u=r()*1.38-.69;
    const v=i%2 ? r()*1.48-.74 : u*.66-.04+g()*.073;
    const z=-(.27+r()*1.34)*d;
    const s=view.scaleAt(z);
    const large=i%149===0;
    const light=large ? .8+r()*.5 : .11+.66*r();
    const warm=i%7===0;
    return [u*w*s,v*h*s,z,(large?7+r()*20:.42+1.52*r()**5)*s,
      light*(warm?1:.72),light*.86,light*(warm?.67:1)];
  },-700);
  view.scene.add(stars);
  if(!mobile) {
    for(const path of [
      [[-30,202],[84,154],[141,196],[224,128],[304,153],[359,217],[438,181],[385,131],[304,153]],
      [[1225,578],[1296,567],[1350,490],[1371,431],[1277,407],[1300,453],[1350,490]],
      [[47,605],[105,538],[180,583],[304,560],[356,587]]
    ]){
      const points=path.map(([x,y])=>new THREE.Vector3(x-w*.5,h*.5-y,0));
      const wire = new THREE.Line(new THREE.BufferGeometry().setFromPoints(points),
        new THREE.LineBasicMaterial({color:color('#6babe3'),transparent:true,opacity:.28,depthWrite:false}));
      view.place(wire,w*.5,h*.5,-.32*d);
      const dots=particles(view,points.length,i=>[...points[i].toArray(),i%2?12:21,.64,.8,.99],-680);
      view.place(dots,w*.5,h*.5,-.32*d);
    }
  }
  return t=>{stars.material.uniforms.clock.value=t};
}

// Integrate two intertwined dust lanes through a tilted ellipsoid. The
// camera is transformed into the disc's frame, including its orbital motion.
function galaxy(view,system,size) {
  const disc = new THREE.Group();
  const eye = new THREE.Vector3();
  system.add(disc);
  const nebula = new THREE.Mesh(new THREE.SphereGeometry(1,64,48),new THREE.ShaderMaterial({
    uniforms:{...view.air,eye:{value:eye}},
    vertexShader:`varying vec3 local;
      void main(){ local=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader:noiseGLSL+`
      uniform vec3 eye;
      varying vec3 local;
      void main(){
        vec3 d=normalize(local-eye);
        float len=-2.*dot(local,d);
        vec3 sum=vec3(0.);
        for(int i=0;i<14;i++){
          vec3 p=local+len*d*(float(i)+.5+.66*grain(gl_FragCoord.xy))/14.;
          float r=length(p.xy);
          float haze=cloudNoise(p*6.1+vec3(.016*clock,1.,3.));
          float a=atan(p.y,p.x)+6.95*pow(r,.76)-2.94 + 1.45*(haze-.5);
          float wave=sin(a);
          float lane=exp(-16.*wave*wave*r);
          float gas=exp(-p.z*p.z*4.8)*(1.-smoothstep(.32,.96,r));
          float filaments=smoothstep(.33,.77,cloudNoise(p*17.+1.58*haze));
          vec3 tone=mix(vec3(.21,.58,1.),vec3(1.,.57,.21),smoothstep(-.7,.7,cos(a)));
          sum+=tone*gas*(.045+.61*lane)*(.15+1.28*filaments)*(.28+.8*haze);
          sum+=vec3(1.,.84,.66)*exp(-r*r*82.-p.z*p.z*3.)*.52;
        }
        gl_FragColor=vec4(sum*len*.15,1.);
      }`,
    transparent:true,depthWrite:false,blending:THREE.AdditiveBlending
  }));
  nebula.scale.set(241,241,68);
  nebula.renderOrder=-510;
  disc.add(nebula);
  const stars=particles(view,view.mobile?14800:34100,(i,r,g)=>{
    const warm=i%2;
    const u=r()**.86, rad=5+u*200, a=2.94+warm*Math.PI-6.95*(rad/241)**.76;
    const spread=(.6+u)*g()*11;
    const lum=(.21+r()*.79)*(1.03-.9*u)*.94;
    const s=(.68+1.59*r()**4)*size;
    return [Math.cos(a)*(rad+spread)+g()*3,Math.sin(a)*(rad+spread)+g()*3,g()*(5+8*(1-u)),s,
      (warm?1:.38)*lum,(.53+r()*.29)*lum,(warm?.41:1)*lum];
  },-500);
  disc.add(stars);
  const embers=particles(view,46,(i,r)=>{
    if(!i) return [0,0,0,115*size,1.45,1.28,1.07];
    const rad=r()*182, a=2.94+i%2*Math.PI-6.95*(rad/241)**.76;
    return [rad*Math.cos(a),rad*Math.sin(a),r()*21, (15+18*r())*Math.max(.84,size),1,.89,.71];
  },-490);
  disc.add(embers);
  return (t,x,y)=>{
    disc.rotation.set(.4+.16*y,-.19+.16*x,t*.06+.28);
    stars.material.uniforms.clock.value=embers.material.uniforms.clock.value=t;
    nebula.worldToLocal(eye.copy(view.camera.position));
  };
}

// Gilt edges, fine lathe marks and incised divisions run around the actual
// toroidal surface. UV.x follows the ecliptic, UV.y wraps the cross-section.
function metal(view,cool=false,engrave=false) {
  return new THREE.ShaderMaterial({
    uniforms:{...view.air,tint:{value:color(cool?'#76baff':'#ffca79')},engrave:{value:+engrave}},
    vertexShader:vertex,
    fragmentShader:`
      varying vec2 st; varying vec3 surface,world;
      uniform float clock,engrave;
      uniform vec3 tint;
      float tick(float n){float f=st.x*n; return 1.-smoothstep(.02,.04+fwidth(f)*.84,abs(fract(f+.5)-.5));}
      void main(){
        vec3 n=normalize(surface),v=normalize(cameraPosition-world);
        vec3 R=reflect(-v,n);
        float fres=pow(1.-abs(dot(n,v)),2.);
        float satin=.5+.5*cos(R.y*6.7+R.x*4.4);
        float spec=pow(max(0.,dot(R,normalize(vec3(.5,.72,.44)))),10.);
        float cut = abs(st.y-.25);
        float line=1.-smoothstep(.005,.027,abs(cut-.113));
        float division=max(tick(180.)*(1.-smoothstep(.04,.053,cut)),tick(36.)*(1.-smoothstep(.095,.12,cut)));
        float sweep=pow(.5+.5*cos(st.x*12.566-clock*.87),18.);
        vec3 alloy=tint*(.29+.50*satin+.21*n.y+.52*fres+.31*sweep)+spec*.75;
        alloy=mix(alloy,tint*.15,engrave*(1.-smoothstep(.098,.117,cut))*.68);
        alloy+=engrave*(line+division)*tint*.93;
        gl_FragColor=vec4(alloy+vec3(.063,.079,.115),1.);
      }`
  });
}

function armillary(view,system,size) {
  const gold=metal(view),blued=metal(view,true),carved=metal(view,false,true);
  function band(group,r,tube,mat) {
    group.add(new THREE.Mesh(new THREE.TorusGeometry(r,tube,tube>4?24:10,view.mobile?178:320),mat));
  }
  const axes=[];
  for(const [i,[r,tilt,az,roll,tube,rate]] of [
    [303,.23,.09,.12,7.4,.021],[264,.54,-.56,-.37,3.4,-.043],
    [357,1.16,.13,.51,3.5,.12],[290,-1.12,.22,-.88,2.35,-.092],
    [228,.48,.52,1.22,1.75,.055]
  ].entries()){
    const axis=new THREE.Group();
    axis.rotation.order='ZXY';
    system.add(axis);
    const metalBand = i%2 ? blued : gold;
    band(axis,r,tube,i===0?carved:metalBand);
    band(axis,r+tube+5.6,.82,metalBand);
    if(i===0||i===2) band(axis,r-tube-6.5,.72,blued);
    if(i===0){
      // Instanced graduation marks cast their own silhouettes in profile.
      const ticks=new THREE.InstancedMesh(new THREE.BoxGeometry(),gold,180);
      const pin=new THREE.Object3D();
      for(let j=0;j<180;j++){
        const angle=j*Math.PI/90, major=j%15===0, len=major?15:(j%5===0?8:3.2);
        pin.position.set((r+15+len*.5)*Math.cos(angle),(r+15+len*.5)*Math.sin(angle),0);
        pin.rotation.z=angle;
        pin.scale.set(len,major?2.2:1,major?3:1.2);
        pin.updateMatrix(); ticks.setMatrixAt(j,pin.matrix);
      }
      axis.add(ticks);
      for(let j=0;j<12;j++){
        const a=j*Math.PI/6;
        const gem=new THREE.Mesh(new THREE.OctahedronGeometry(j%3?4:7),gold);
        gem.position.set((r+36)*Math.cos(a),(r+36)*Math.sin(a),0);
        gem.rotation.z=a;
        axis.add(gem);
      }
    }
    const rotor=new THREE.Group();
    axis.add(rotor);
    const radius=[9,7,13,9,5][i];
    const planet=new THREE.Mesh(new THREE.SphereGeometry(radius,36,24),metalBand);
    planet.position.set(r,0,0);
    rotor.add(planet);
    const trail=particles(view,94,(j)=>{
      const u=j/94,a=-Math.sign(rate)*.49*u,b=(1-u)**2;
      return [r*Math.cos(a),r*Math.sin(a),tube+.4,(j?4.2*b+1:radius*8)*size,
        (i%2?.26:1)*b,b*.71,(i%2?1:.39)*b];
    },-130);
    rotor.add(trail);
    axes.push((t,x,y)=>{
      axis.rotation.set(tilt+.085*Math.sin(t*.27+i)-.13*y,az+.185*x+.08*Math.cos(t*.16+i),roll+.087*Math.sin(t*.18+i));
      rotor.rotation.z=rate*t+[2.28,5.27,.17,3.08,4.17][i];
    });
  }
  return (t,x,y)=>axes.forEach(fn=>fn(t,x,y));
}

export function observatory(view) {
  const {width:w,height:h,mobile}=view;
  const cx=w*(mobile?.5:.694), cy=h*(mobile?.587:.46);
  const size=mobile? Math.min(w/772,h*.000687) : Math.min(w/1440,h/870);
  const stars=heavens(view,cx,cy);
  const system=view.place(new THREE.Group(),cx,cy,0);
  system.scale.setScalar(size);
  const rings=armillary(view,system,size);
  const spin=galaxy(view,system,size);
  mountains(view);
  return (t,x,y,scroll)=>{
    stars(t);
    system.rotation.set(-.06*y+.16*scroll,.12*x,0);
    rings(t,x,y);
    spin(t,x,y);
  };
}
