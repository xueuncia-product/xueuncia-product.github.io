import * as THREE from 'three';
import { dust, particles } from './particles.js';
import { color, skyPass, vertex, noiseGLSL } from './atmosphere.js';

const palettes = {
  dawn:  ['#253f83','#789ddb','#ffdcc9','#817ca5','#fff1d5','#ffc4a2'],
  day:   ['#0a408e','#368be2','#d7f1ff','#6e9bce','#fffefa','#fff2d0'],
  dusk:  ['#222254','#956ca2','#ffbb93','#694d80','#ffdab2','#ffac69'],
  night: ['#040e28','#173366','#668bbd','#182e57','#89aedc','#c4dfff'],
};

const atmosphere = `
  uniform vec3 zenith,azure,haze,shade,ivory,solar,sun;
  uniform vec2 aspect;
  uniform float span;
  uniform float night;
  float density(vec3 p){
    vec3 q = p + vec3(clock*.006,0.,clock*.003);
    float banks = smoothstep(.04,.51,abs(p.x-.038));
    float edge = .283 - .074*banks + .053*smoothstep(-.06,.45,-p.x);
    float deck = -p.y - edge;
    if (deck < -.23) return 0.;
    vec3 u = q*vec3(5.6,6.5,5.6);
    float clump = noise3(u*.56);
    float billows = cloudNoise(u*1.49+clump*1.72) + .12*(noise3(u*17.5)-.5);
    float vapor = (clump-.49)*.33 + (billows-.48)*.24;
    float swells = .04*sin(p.x*10.+2.*billows);
    return clamp((deck + vapor + swells)*16.,0.,1.);
  }
  void main(){
    vec3 dir=normalize(ray);
    float mu = max(0.,dot(dir,sun));
    vec2 uv = dir.xy/-dir.z*aspect;
    float altitude = .48-uv.y+.18*uv.x;
    vec3 sky=mix(zenith,azure,smoothstep(-.16,.59,altitude));
    sky=mix(sky,haze,smoothstep(.41,1.,altitude));
    float solarAngle = length(dir-sun);
    float aureole = exp(-solarAngle*6.3)+.33*exp(-solarAngle*21.);
    float mie = .0017/pow(.012+1.-mu,1.43);
    sky += solar*(.33*aureole + .25*mie)*(1.-night*.51);
    sky = mix(sky,solar, (1.-smoothstep(.014,.018,solarAngle))*.88);
    vec3 cirrusP = dir/max(.34,dir.z*-1.)*vec3(6.,21.,1.)+vec3(clock*.018,.35,3.);
    float cirrus = smoothstep(.54,.85,fbm(cirrusP+.8*fbm(cirrusP*.63)));
    sky = mix(sky,ivory,cirrus*(.05+.13*smoothstep(-.36,.42,uv.x)));
    vec3 origin = cameraPosition / span;
    vec3 inc=dir/max(.2,-dir.z);
    float start=max(.1,origin.z-.26);
    float jitter=grain(gl_FragCoord.xy);
    vec4 cloud=vec4(0.);
    for(int i=0; i<48; i++){
      float u=(float(i)+jitter+.5)/48.;
      float t=start+u*(.85+u*1.94);
      vec3 p=origin+inc*t;
      float rho=density(p);
      if(rho>.001) {
        float optical=density(p+sun*.037)*.93 + density(p+sun*.104)*.66;
        float light=exp(-optical*1.42);
        float silver=pow(mu,9.)*(1.-rho)*light;
        vec3 albedo=mix(shade,ivory,.14+.82*light);
        albedo += solar*(.075*light+.22*silver);
        albedo = mix(albedo,haze, .64*smoothstep(.15,2.7,t-start));
        float a=1.-exp(-rho*(.73+2.8*u));
        cloud += (1.-cloud.a)*vec4(albedo*a,a);
        if(cloud.a>.992) break;
      }
    }
    vec3 outColor=mix(sky,cloud.rgb+sky*(1.-cloud.a),smoothstep(-.13,.055,-dir.y));
    float shaft = noise3(vec3(atan(dir.x-sun.x,dir.y-sun.y)*19.,clock*.046,9.));
    outColor += (shaft-.36)*solar*.037*aureole;
    gl_FragColor=vec4(outColor+jitter*.005,1.);
  }
`;

// The sampler follows camera rays in world units normalized by the frame.
function cloudSea(view, uniforms) {
  skyPass(view,atmosphere,uniforms,view.mobile ? 360000 : 750000);
}

// A sculpted perch. Each shell bounds a separate volume. Ray integration starts
// at the near intersection and ends at the far one, even during a dolly.
function cumulus(view, uniforms, pose, size) {
  const material = new THREE.ShaderMaterial({
    uniforms:{...uniforms,...view.air,perch:{value:pose},unit:{value:size}},
    vertexShader:vertex,
    fragmentShader:noiseGLSL+`
      uniform mat4 modelMatrix; uniform vec3 sun,solar,shade,ivory,perch;
      uniform float unit;
      varying vec3 world;
      float body(vec3 q,vec3 p) {
        return 1.-length(q) - .25 + .60*(cloudNoise(p*5.3+vec3(clock*.032,.17,clock*.016))-.5);
      }
      float occlusion(vec3 p){
        // Local space of the curled tail and the two front paws.
        vec3 q = p - sun*min(0.,p.y)/sun.y;
        float paws = min(length((q.xz-vec2(.185,.11))*vec2(9.,7.)),
                         length((q.xz-vec2(.065,.074))*vec2(10.,8.)));
        float tail = length((q.xz-vec2(-.116,.16))*vec2(4.6,4.));
        return exp(-min(paws*paws,tail*tail))*exp(-3.2*abs(p.y));
      }
      void main(){
        vec3 span = vec3(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz),length(modelMatrix[2].xyz));
        vec3 q=(world-modelMatrix[3].xyz)/span;
        vec3 rayDir=normalize((world-cameraPosition)/span);
        float lengthInside = -2.*dot(rayDir,q);
        vec3 nearP=(world-perch)/unit;
        vec3 sDir=sun*unit/span;
        vec4 sum=vec4(0.);
        for(int i=0; i<15; i++){
          vec3 v=q+rayDir*lengthInside*(float(i)+.5+grain(gl_FragCoord.xy)*.7)/15.;
          vec3 p = nearP + (v-q)*span/unit;
          float raw = body(v,p);
          if (raw<-.08) continue;
          float ao=occlusion(p);
          float shadow=max(0.,body(v+sDir*.10,p+sun*.10));
          float light=exp(-max(0.,shadow-raw*.48)*6.5);
          float edge=pow(1.-max(0.,dot(-rayDir,normalize(v))),3.);
          vec3 c=mix(shade,ivory,.18+.82*light);
          c+=solar*(.08*light+.105*edge);
          c=mix(c,shade*.86,ao*.85);
          float a=1.-exp(-smoothstep(-.08,.13,raw)*lengthInside*.94);
          sum+=(1.-sum.a)*vec4(c*a,a);
          if(sum.a>.993) break;
        }
        if(sum.a<.001) discard;
        gl_FragColor=vec4(sum.rgb/sum.a,sum.a);
      }`,
    transparent:true, depthWrite:false
  });
  const ball = new THREE.SphereGeometry(1,42,24);
  const lobes = [
    // x, y, z and the three ellipsoid radii, relative to the paws.
    [-.43,-.26,-.33,.58,.41,.42],[.42,-.21,-.25,.57,.44,.54],
    [0,-.275,-.02,.76,.40,.61],[-.72,-.42,.12,.65,.48,.59],
    [.58,-.36,.19,.54,.40,.52],[-.22,-.305,.29,.53,.34,.45],
    [.30,-.328,.38,.42,.35,.40],[-.86,-.47,.49,.46,.42,.48],[.17,-.158,.217,.285,.164,.194],
  ];
  for(const [x,y,z,a,b,c] of lobes) {
    const puff=new THREE.Mesh(ball,material);
    puff.scale.set(a*size,b*size,c*size);
    puff.position.set(x*size,y*size,z*size).add(pose);
    puff.renderOrder = Math.round(z*100);
    view.scene.add(puff);
  }
}

// Fit independent convex masses for the skull, muzzle, chest, haunch, paws
// and tail. Reproject UVs from the neutral camera so spots stay registered.
function leopard(view, map, uniforms, pose, size) {
  const geometry = new THREE.PlaneGeometry(1,1,144,168);
  const {position,uv}=geometry.attributes;
  const lumps=[
    [.50,.267,.24,.22,.149,0],[.55,.332,.132,.10,.088,.097],
    [.451,.642,.275,.278,.163,-.021],[.522,.487,.192,.202,.159,-.003],
    [.65,.69,.063,.226,.081,.046],[.54,.685,.074,.22,.09,.057],
    [.397,.89,.202,.084,.074,.134],[.645,.855,.143,.060,.058,.098],
  ];
  for(let i=0;i<position.count;i++){
    const u=uv.getX(i), v=1-uv.getY(i);
    let z = 0;
    for (const [cx,cy,rx,ry,bulge,bias] of lumps){
      const mass=1-((u-cx)/rx)**2-((v-cy)/ry)**2;
      const lobe=(bulge*Math.sqrt(Math.max(0,mass))+bias)*THREE.MathUtils.smoothstep(mass,-.24,.24);
      z=Math.max(lobe,z)+Math.max(.025-Math.abs(z-lobe),0)**2/.1;
    }
    const depth = pose.z+(z-.06)*size;
    const k=view.scaleAt(depth)/view.scaleAt(pose.z);
    position.setXYZ(i,(pose.x+(u-.5)*size)*k,(pose.y+(.915-v)*size)*k,depth);
    uv.setX(i,1-u);
  }
  geometry.computeVertexNormals();
  const mesh=new THREE.Mesh(geometry,new THREE.ShaderMaterial({
    uniforms:{...uniforms,image:{value:map}},
    vertexShader:vertex,
    fragmentShader:`
      varying vec2 st; varying vec3 world,surface;
      uniform sampler2D image;
      uniform vec3 sun,solar,shade,ivory,azure;
      uniform float night;
      void main(){
        vec4 fur=texture2D(image,st);
        if(fur.a<.06) discard;
        vec3 N=normalize(surface), V=normalize(cameraPosition-world);
        float fresnel=pow(1.-clamp(dot(N,V),0.,1.),2.5);
        float edge=1.-texture2D(image,st+vec2(-.008,.007)).a;
        float lit=clamp(dot(N,sun)*.55+.54,0.,1.);
        float rim=clamp(.58*fresnel+.72*edge,0.,1.)*(.28+lit);
        vec3 c=fur.rgb*mix(mix(shade,vec3(1.),.67),ivory*1.12,lit);
        c+=azure*.075*(1.-lit)+solar*(.26*rim+.029*lit);
        c=mix(c,ivory,.40*(1.-smoothstep(.024,.122,st.y)));
        c+=solar*night*(.16*edge+.13*fresnel);
        gl_FragColor=vec4(c,fur.a*smoothstep(.022,.07,st.y));
      }`,
    transparent:true, depthWrite:true
  }));
  mesh.renderOrder = 0;
  view.scene.add(mesh);
}

export async function sky(view,texture,phase) {
  const map=await texture('leo_sit.webp');
  const {width:w,height:h,distance:d,mobile}=view;
  const [zenith,azure,haze,shade,ivory,solar]=(palettes[phase]||palettes.day).map(color);
  const sun = new THREE.Vector3(.355*w,h*(mobile?.064:phase==='day'?.194:.126),-d).normalize();
  const uniforms = {
    zenith:{value:zenith},azure:{value:azure},haze:{value:haze},shade:{value:shade},
    ivory:{value:ivory},solar:{value:solar},sun:{value:sun},night:{value:+(phase==='night')},
    aspect:{value:new THREE.Vector2(d/w,d/h)}, span:{value:w}
  };
  cloudSea(view,uniforms);
  const size=mobile ? Math.min(h*.40,272) : Math.min(h*.55,465);
  const pose=new THREE.Vector3(w*(mobile?.01:.196), h*(mobile?-.298:-.185),0);
  cumulus(view,uniforms,pose,size);
  leopard(view,map,uniforms,pose,size);
  if(phase==='night') {
    const stars=particles(view,1300,(_,r)=>{
      const intensity = r()*.77;
      return [(r()-.5)*w*2.6, (r()-.07)*h*1.36,-d*.75,.7+2.2*r(),intensity*.85,intensity*.9,intensity];
    },-250);
    view.scene.add(stars);
  }
  const drift=dust(view,mobile ? 70 : 230,.74);
  return t=>drift(t);
}
