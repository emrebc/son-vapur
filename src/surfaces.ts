import samples from './materialSamples.json'
import { filterHighlights } from './specular'
import * as T from 'three'

// The same wall scan may cover a 15 m facade, a curb or a 12 cm sill.
// World-aligned UVs keep the size of cracks independent of instance scale.
// Broad flat faces use the dominant plane, rounded props retain local UVs.
const scans2k = [
  'cracked_concrete',
  'damaged_plaster',
  'cobblestone_floor_08',
  'rusty_metal_shutter',
  'broken_brick_wall',
  'weathered_planks',
  'dirty_tiles',
]
type Finish = 'masonry' | 'paint' | 'iron' | 'glass' | 'shutter' | 'pavement' | 'planks' | 'rust'

const styles: Record<Finish, [number, number, number, number]> = {
  // shading gain, roughness scale, metalness, normal strength
  masonry: [1.47, 0.94, 0.015, 0.95],
  paint: [1.45, 0.69, 0.18, 0.51],
  iron: [2.44, 0.66, 0.58, 0.54],
  glass: [1.04, 0.2, 0, 0.047],
  shutter: [1.55, 0.82, 0.44, 1.13],
  pavement: [1, 0.79, 0.05, 0.71],
  planks: [2.25, 0.93, 0.01, 0.88],
  rust: [2.03, 0.89, 0.38, 0.66],
}
export function surface(scan: string, size: number, role: Finish, quality = 1, manager?: T.LoadingManager) {
  const loader = new T.TextureLoader(manager)
  const high = quality === 2 && !!relief[scan]
  const load = (kind: string) => {
    const res = quality === 2 && scans2k.includes(scan) && (kind === 'diff' || kind === 'nor_gl') ? 2 : 1
    const t = loader.load('./textures/' + scan + '_' + kind + '_' + res + 'k.jpg')
    t.wrapS = t.wrapT = T.RepeatWrapping
    t.anisotropy = quality === 2 ? 12 : quality ? 6 : 2
    if (kind === 'diff') t.colorSpace = T.SRGBColorSpace
    return t
  }
  const finishDetail =
    scan === 'rusty_metal_shutter'
      ? 'scale'
      : ['damaged_plaster', 'peeling_painted_wall', 'worn_mossy_plasterwall'].includes(scan)
        ? 'grain'
        : null
  const fine = finishDetail ? loader.load('./textures/detail_' + finishDetail + '.jpg') : null
  if (fine) {
    fine.wrapS = fine.wrapT = T.RepeatWrapping
    fine.anisotropy = quality === 2 ? 8 : 2
  }
  const [gain, roughness, metalness, strength] = styles[role]
  const rough = load(high ? 'arm' : 'rough')
  const m = new T.MeshStandardMaterial({
    map: load('diff'),
    normalMap: load('nor_gl'),
    roughnessMap: rough,
    roughness,
    metalness,
    aoMap: high ? rough : null,
    aoMapIntensity: 0.61,
    bumpMap: high ? load('disp') : null,
    normalScale: new T.Vector2(strength, strength),
    envMapIntensity: role === 'glass' ? 1.67 : 1,
  })
  if (fine) m.addEventListener('dispose', () => fine.dispose())
  m.name = role + ' • ' + scan
  m.customProgramCacheKey = () => scan + role + size + '-' + quality
  const rainClock = { value: 0 }
  const rainy = high && scan === 'cobblestone_floor_08'
  if (rainy)
    m.onBeforeRender = () => {
      rainClock.value = (performance.now() * 0.001) % 3072
    }
  m.onBeforeCompile = (shader) => {
    if (rainy) {
      shader.uniforms.rainClock = rainClock
      shader.fragmentShader = 'uniform float rainClock;\n' + shader.fragmentShader
    }
    if (role === 'planks') {
      const deck = 'varying vec4 deckLocal; varying float timberAge;\n'
      shader.vertexShader = deck + shader.vertexShader
      shader.fragmentShader = deck + shader.fragmentShader
    }
    shader.vertexShader =
      'varying vec3 surfacePoint;\n' +
      shader.vertexShader.replace(
        '#include <uv_vertex>',
        `
        #include <uv_vertex>
        mat4 worldTransform=modelMatrix;
        #ifdef USE_INSTANCING
          worldTransform=worldTransform*instanceMatrix;
        #endif
        vec3 p=(worldTransform*vec4(position,1.)).xyz;
        surfacePoint=p;
        vec3 n=abs(normal.x*normalize(worldTransform[0].xyz)+normal.y*normalize(worldTransform[1].xyz)+normal.z*normalize(worldTransform[2].xyz));
        // Keep bevels on the front projection as the normal turns at a
        // wall edge. The inset and pinned rim use the same scan coordinates.
        if(uv.x < -7.) n=abs(normalize(worldTransform[2].xyz));
        vec2 planar=n.y>max(n.x,n.z)?vec2(p.x,-p.z):n.z>n.x?p.xy:vec2(-p.z,p.y);
        vec2 metric=${role === 'planks' ? 'planar.yx' : 'planar'}/${size.toFixed(4)};
        if(max(max(n.x,n.y),n.z)<.74)metric=uv;
        ${
          role === 'planks'
            ? `
          vec3 center=worldTransform[3].xyz;
          float board=fract(sin(dot(center.xz,vec2(19.731,77.84)))*9203.19);
          deckLocal=vec4(0.);timberAge=board;
          vec2 span=vec2(length(worldTransform[0].xyz),length(worldTransform[2].xyz));
          if(n.y>.98 && span.x>1.1 && span.y<.32 && span.y>.27) {
            deckLocal=vec4(position.xz*span,span*.5);
            // Avoid two distinctive paint drips baked into lanes 0 and 5.
            // Walk each of the clean scan lanes once before reusing it.
            float row=floor(center.z/.304348+.5);
            float lane=mod(3.*row+floor(center.x/7.+.5),7.)+1.;
            lane+=step(5.,lane);
            metric.x=lane/9.-(p.z-center.z)*.266;
            metric.y*=.91+.19*fract(board*17.41);
            metric.y*=fract(board*37.)>.5?-1.:1.;
          }
          metric.y+=fract(45.372*board);
        `
            : high && role === 'masonry'
              ? `
          vec3 origin=worldTransform[3].xyz;
          // Different facing walls have unrelated stains. Keep coplanar
          // panels continuous by using only the perpendicular coordinate.
          metric.x+=n.y>.98?0.:fract((n.z>.5?origin.z:origin.x)*.731);
        `
              : ''
        }
        ${
          scan === 'cracked_concrete'
            ? `
          // Cistern drums and thin rings have authored cylindrical UVs.
          // A dominant-axis projection would switch planes mid-triangle.
          // Identify a radial side in local space, excluding cube corners,
          // then unwrap one complete turn and preserve vertical texel scale.
          float radial=length(position.xz);
          if(uv.x>=0. && abs(normal.y)<.04 && radial>.36 && radial<.55 &&
             dot(position.xz,normal.xz)>.998*radial){
            vec2 axis=worldTransform[3].xz;
            metric=vec2(uv.x,p.y/${size.toFixed(4)})+fract(axis*vec2(.481,.147));
          }
        `
            : ''
        }
        ${
          role === 'shutter'
            ? `
          // Shift wear in the horizontal direction without rotating the louvres.
          #ifdef USE_INSTANCING_COLOR
            float store=fract(dot(worldTransform[3].xz,vec2(.137,.531))+dot(instanceColor,vec3(.21,1.43,7.5)));
            metric.x=metric.x*(.83+.42*store)+store;
            metric.y=metric.y*(.87+.26*fract(store*21.037));
          #endif
        `
            : ''
        }
        vMapUv=metric;vNormalMapUv=metric;vRoughnessMapUv=metric;
      `
      )
    if (high && role === 'masonry') {
      // Coarse relief moves the mesh itself. Keep the detailed layer in
      // the fragment shader. The rim never moves across a neighbouring wall.
      shader.vertexShader =
        'uniform sampler2D bumpMap;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
        #include <begin_vertex>
        if(uv.x < -9.0){
          float svRelief=textureLod(bumpMap,metric,3.0).r;
          transformed.z -= (1.-svRelief)*.009/length(worldTransform[2].xyz);
        }`
        )
    }
    if (!high && finishDetail === 'grain') {
      // Pale lime undercoat on the fallback plaster. Tint only red pigment,
      // after Three has multiplied in the individual building's paint colour.
      shader.vertexShader = shader.vertexShader.replace(
        '#include <color_vertex>',
        `
        #include <color_vertex>
        #ifdef USE_INSTANCING_COLOR
          float redCast=smoothstep(.10,.39,vColor.r-max(vColor.g,vColor.b))
            *(1.-smoothstep(.07,.24,abs(vColor.g-vColor.b)));
          vColor.gb=mix(vColor.gb, vColor.rr, vec2(.218,.357)*redCast);
        #endif
      `
      )
    }
    shader.fragmentShader =
      'varying vec3 surfacePoint;\n' +
      shader.fragmentShader
        .replace(
          '#include <map_fragment>',
          `
        vec4 sampleBase=texture2D(map,vMapUv);
        vec3 albedo=sampleBase.rgb;
        float luminance=dot(albedo,vec3(.2126,.7152,.0722));
        float micro=texture2D(roughnessMap,vMapUv*3.17+.7).g;
        float grime=texture2D(roughnessMap,vMapUv*.376+.3).r;
        float ground=1.-smoothstep(.04,.82+grime*.42,surfacePoint.y);
        ${
          role === 'glass'
            ? `
          // A dry mineral film scatters light without turning the glass metallic.
          vec2 runUV=vMapUv*vec2(2.68,.21);
          float drops=texture2D(roughnessMap,runUV+.18).g;
          float crust=smoothstep(.32,.63, .46*drops+.25*grime+.29*micro+.14*ground);
          float trails=smoothstep(.32,.67,drops)*smoothstep(.41,.73,grime);
          float glaze=clamp(.67*crust+.39*trails,0.,1.);
          albedo=vec3(.8+.35*grime);
          diffuseColor.rgb+=vec3(.14,.135,.109)*glaze*glaze;
        `
            : role === 'iron' || role === 'paint' || role === 'rust'
              ? `
          float chip=smoothstep(.03,.35,luminance);
          albedo=vec3(${role === 'iron' ? '.11' : '.19'}+luminance*1.53);
          albedo*=mix(vec3(.73,.57,.46),vec3(1.),chip);
          albedo*=.78+.35*micro;
        `
              : role === 'shutter'
                ? `
          albedo=mix(luminance*vec3(.72,.91,1.14),albedo,.09);
          ${
            high
              ? ''
              : `
          float oxideMask=smoothstep(.09,.24,sampleBase.r-sampleBase.b)*smoothstep(.31,.72,micro*grime+.23);
          albedo=mix(albedo,vec3(.205,.084,.046)*(.58+grime),oxideMask*.83);
          albedo*=vec3(.94,1.44,1.83);
          `
          }
          albedo*=.69+.35*micro;
        `
                : role === 'planks'
                  ? `
          vec3 fibre=texture2D(map,vMapUv*vec2(4.,1.8)+.18).rgb;
          float band=.82+.32*smoothstep(.1,.28,micro);
          albedo=(albedo*1.72+.031)*band*(.78+fibre*1.4);
          float scuff=smoothstep(.16,.44,grime*micro);
          albedo+=vec3(.079,.058,.044)*scuff;
          ${
            high
              ? ''
              : `
          vec2 lip=deckLocal.zw-abs(deckLocal.xy);
          float boardMask=step(.11,deckLocal.w);
          float fixing=length(lip-vec2(.061,.048));
          float bolt=(1.-smoothstep(.009,.015,fixing))*boardMask;
          vec3 cool=albedo*vec3(.74,.83,.97)*(.81+.33*timberAge);
          cool=mix(cool,vec3(dot(cool,vec3(.21,.72,.07))),.25);
          albedo=mix(albedo,cool,boardMask);
          albedo*=1.-.32*boardMask*(1.-smoothstep(.013,.042,fixing));
          albedo=mix(albedo,vec3(.039,.034,.027),bolt);
          `
          }
        `
                  : `albedo*=.87+.18*micro;`
        }
        ${
          role === 'pavement'
            ? ''
            : `
          float stain=ground*clamp(.17+grime*.54+micro*.19,0.,.78);
          albedo*=mix(vec3(1.),vec3(.42,.39,.35),stain);
        `
        }
        diffuseColor.rgb*=albedo*${gain.toFixed(4)};
      `
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `
        #include <roughnessmap_fragment>
        roughnessFactor=clamp(roughnessFactor*(.83+.32*micro),.083,.98);
      `
        )
    if (role === 'glass' || role === 'iron') {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <metalnessmap_fragment>',
        `
       #include <metalnessmap_fragment>
       ${
         role === 'glass'
           ? `
         roughnessFactor=clamp(roughnessFactor+.36*glaze,.082,.57);
       `
           : `
         float scuffed=smoothstep(.23,.52,luminance+.24*micro);
         metalnessFactor=mix(.12,.84,scuffed);
         roughnessFactor=mix(.72,.34,scuffed)*.67+.33*roughnessFactor;
       `
       }
      `
      )
    }
    if (fine && finishDetail) {
      shader.uniforms.fineScale = { value: fine }
      const grain = finishDetail === 'grain'
      shader.fragmentShader =
        'uniform sampler2D fineScale;\n' +
        shader.fragmentShader.replace(
          '#include <lights_physical_fragment>',
          `
        // Same detail field for close-up surface relief and microscale gloss.
        vec3 tooth=texture2D(fineScale,vMapUv*${grain ? '6.83' : '4.12'}).rgb;
        float fadeSV=1.-smoothstep(2.2,10.,length(vViewPosition));
        normal=normalize(normal+tbn*vec3(tooth.rg*2.-1.,0.)*fadeSV*${grain ? '.38' : '.16'});
        roughnessFactor=clamp(roughnessFactor+(tooth.b-${samples[finishDetail].toFixed(3)})*fadeSV*.34,.12,.99);
        diffuseColor.rgb*=1.+(tooth.b-${samples[finishDetail].toFixed(3)})*fadeSV*.23;
        #include <lights_physical_fragment>
      `
        )
    }
    if (quality === 2) filterHighlights(shader)
    if (high) reliefShader(shader, scan, size)
    if (quality > 0 && role === 'masonry' && scan !== 'broken_brick_wall') breakRepetition(shader)
    if (quality === 2 && scan === 'rusty_metal_03' && role === 'paint') cargoShader(shader, size)
  }
  return m
}

// A smooth offset field has no boundaries at UV wrap points. Its two long
// wavelengths have no common period with the scan. Synchronise all channels
// before the first sample, including the derivatives used by the height ray.
function breakRepetition(shader: T.WebGLProgramParametersWithUniforms) {
  shader.fragmentShader = shader.fragmentShader
    .replace(
      '#include <map_pars_fragment>',
      `
    #include <map_pars_fragment>
    vec2 offsetVeins(vec2 uv){
      vec2 broad=mat2(1.29,-.71,.81,1.63)*uv;
      return .135*sin(broad)+.069*sin(broad.yx*1.61+vec2(.31,1.7));
    }
  `
    )
    .replace(
      'void main() {',
      `
    void main() {
      vec2 veinUV=vMapUv+offsetVeins(vMapUv);
      #define vMapUv veinUV
      #define vNormalMapUv veinUV
      #define vRoughnessMapUv veinUV
  `
    )
}

// Material Maker's Smooth Curvature 2, quality 2, specialised for an
// extruded profile. The centre and parallel terms cancel. Axis and diagonal
// weights leave (0.5 + 1 - sqrt(0.5)) / 2 times the signed second difference.
// Like examples/rusted_metal.ptex, one mask drives colour and both BRDF
// channels. Upstream node, graph and MIT notice in licenses/material-maker.txt.
const rolledSteel = `
  float svCurve(float before, float centre, float after) {
    return .39644661*(2.*centre-before-after);
  }
`

function cargoShader(shader: T.WebGLProgramParametersWithUniforms, size: number) {
  const panel = 'varying vec3 cargoPanel;\n'
  shader.vertexShader =
    panel +
    shader.vertexShader.replace(
      'vMapUv=metric;',
      `
    cargoPanel=vec3(0.);
    // Only the corrugated wall instances in waterfront.container. Doors,
    // frames and props share the paint material but keep their own UVs.
    vec2 span=vec2(length(worldTransform[0].xyz),length(worldTransform[1].xyz));
    if(all(lessThan(abs(span-vec2(6.52,2.455)),vec2(.001)))) {
      cargoPanel=vec3(uv,1.+floor(dot(worldTransform[3].xz,vec2(.71,.31))*17.+2048.));
      // Continue the metal grain across the sloped sides of each rib.
      metric=(uv*span+vec2(dot(worldTransform[3].xz,vec2(.71,.31)),worldTransform[3].y))/${size.toFixed(4)};
    }
    vMapUv=metric;
  `
    )
  shader.fragmentShader =
    panel +
    rolledSteel +
    `
    // The same 25 trapezoids as waterfront.corrugation, in profile.
    float svFold(float x) {
      return clamp((.33-abs(fract(x)-.5))/.12,0.,1.);
    }
    float svWear(vec2 cell) {
      vec3 p=fract(cell.xyx*vec3(.1031,.103,.0973));
      p+=dot(p,p.yzx+33.33);
      return fract((p.x+p.y)*p.z);
    }
  ` +
    shader.fragmentShader
      .replace(
        '#include <color_fragment>',
        `
    #include <color_fragment>
    float scrape=0., salt=0.;
    if(cargoPanel.z>.5) {
      float fold=cargoPanel.x*25.;
      // Fade the thin lips when several ridges share a pixel.
      float curve=svCurve(svFold(fold-.088),svFold(fold),svFold(fold+.088))
                 *(1.-smoothstep(.1,.42,fwidth(fold)));
      float nearRim=1.-smoothstep(.02,.23,min(cargoPanel.y,1.-cargoPanel.y));
      float flake=smoothstep(.25,.41,luminance+2.1*(micro-.73));
      float splash=1.-smoothstep(.03,.42,cargoPanel.y+.75*(grime-.8));
      float channel=smoothstep(.02,.17,-curve);
      // Damage comes in patches. Adjacent ribs and opposite lips rarely
      // lose their paint over the whole height of a container together.
      float rib=floor(fold*2.)+cargoPanel.z*7.;
      float band=cargoPanel.y*4.6+micro*.72+svWear(vec2(rib,9.));
      vec2 patchID=vec2(rib,floor(band));
      float wear=mix(svWear(patchID),svWear(patchID+vec2(0.,1.)),smoothstep(.12,.88,fract(band)));
      scrape=smoothstep(.015,.19,curve)*flake*(.36+.48*nearRim)*smoothstep(.29,.74,wear);
      salt=splash*smoothstep(.25,.44,luminance+.9*(micro-.74)+.14*channel);
      diffuseColor.rgb*=1.-(.09+.11*wear)*channel;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.41,.44,.43),.43*scrape);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.43,.45,.4),.26*salt);
    }
  `
      )
      .replace(
        '#include <metalnessmap_fragment>',
        `
    #include <metalnessmap_fragment>
    metalnessFactor=mix(metalnessFactor,.78,scrape)*(1.-.92*salt);
    roughnessFactor=mix(mix(roughnessFactor,.38,scrape),.87,salt);
  `
      )
}

// Depth range of each relief scan in metres. March only near the camera.
// Bump stores the height field, ARM supplies both AO and roughness and the
// matching OpenGL normal scan carries detail sharper than the height field.
const relief: Record<string, number> = {
  cobblestone_floor_08: 0.047,
  broken_brick_wall: 0.034,
  damaged_plaster: 0.039,
  worn_mossy_plasterwall: 0.024,
  peeling_painted_wall: 0.012,
  weathered_planks: 0.008,
  cracked_concrete: 0.011,
  dirty_tiles: 0.016,
  rusty_metal_shutter: 0.026,
}
function reliefShader(shader: T.WebGLProgramParametersWithUniforms, scan: string, size: number) {
  const stone = scan === 'cobblestone_floor_08',
    tile = scan === 'dirty_tiles'
  const wood = scan === 'weathered_planks',
    shutter = scan === 'rusty_metal_shutter'
  const masonry = !stone && !tile && !wood && !shutter
  // The polyline is traced in gradient space. Use the unmodified gradients
  // for sampling after the intersection so silhouettes don't bleed mipmaps.
  if (shutter)
    shader.fragmentShader =
      rolledSteel +
      `
    float svRust(vec2 p){
      vec2 cell=floor(p),a=fract(p);
      a=a*a*(3.-2.*a);
      vec4 dots=dot(cell,vec2(1.,73.))+vec4(0.,1.,73.,74.);
      vec4 values=fract(sin(dots)*9317.531);
      vec2 row=mix(values.xz,values.yw,a.x);
      return mix(row.x,row.y,a.y);
    }
  ` +
      shader.fragmentShader
  const ray = `
    #include <normal_fragment_begin>
    vec3 sight=normalize(vViewPosition)*tbn;
    vec2 du=dFdx(vMapUv),dv=dFdy(vMapUv);
    float cameraFade=(1.-smoothstep(3.,11.,length(vViewPosition)))*smoothstep(.13,.4,abs(sight.z));
    vec2 reliefUV=vMapUv;
    if(cameraFade>.001){
      vec2 stepUV=sight.xy*(cameraFade*${(relief[scan] / size).toFixed(6)}/max(abs(sight.z),.26));
      // Centre the height interval about the top surface of each scan.
      vec2 origin=vMapUv+stepUV*${tile ? '.41' : stone ? '.33' : '.12'};
      float prevDepth=1.-textureGrad(bumpMap,origin,du,dv).r;
      float depth=0.;
      for(int i=1;i<=7;++i){
        float z=float(i)/7.;
        float residual=1.-textureGrad(bumpMap,origin-z*stepUV,du,dv).r-z;
        if(residual<=0.){
          depth=z+(residual/max(prevDepth-residual,.00001))/7.;
          break;
        }
        prevDepth=residual;
      }
      reliefUV=origin-stepUV*depth;
    }
    vec3 arm=textureGrad(roughnessMap,reliefUV,du,dv).rgb;
    float heightField=textureGrad(bumpMap,reliefUV,du,dv).r;
    vec2 grainUV=mat2(.8,.6,-.6,.8)*reliefUV;
    float wash=texture2D(bumpMap,grainUV*.217+vec2(.42,.13)).r;
    float reliefNoise=texture2D(roughnessMap,grainUV*5.37+.33).r;
    vec4 sampleBase=textureGrad(map,reliefUV,du,dv);
  `
  const finish =
    stone || tile
      ? `
    // Moisture accumulates below the crowns, pooling in larger depressions.
    // Roughness is assigned by District and distinguishes rain from sunset.
    float waterFilm=${stone ? '1.-smoothstep(.5,.84,roughness)' : '1.-smoothstep(.04,.29,surfacePoint.y)'};
    float poolCoverage=${
      stone
        ? `smoothstep(.11,.38,wash*.6+(1.-heightField)*.61-.18*micro-.26)`
        : `smoothstep(.065,.168,(1.-wash)*.48-.19*micro+.28*(.6-heightField))`
    };
    float wet=waterFilm*poolCoverage;
    ${
      stone
        ? `
    // Resolve a waterline from the depth scan. Drain high points first.
    float fill=wet*.75+.32*(1.-heightField)+.19*wash;
    float pool=waterFilm*smoothstep(.54,.76,fill);
    float rim=waterFilm*smoothstep(.38,.56,fill)*(1.-pool);
    float crown=smoothstep(.44,.82,heightField);
    pool*=1.-.94*crown;
    wet=max(.71*wet*(1.-.51*crown),pool);
    albedo*=vec3(1.)-rim*vec3(.24,.19,.14);
    `
        : ''
    }
    albedo*=mix(.94,1.27,smoothstep(.28,.83,wash));
    albedo*=1.-.14*wet;
    albedo*=.9+.19*reliefNoise;
    albedo*=1.-.24*(1.-arm.r);
    ${stone ? 'albedo*=1.35;' : ''}
  `
      : masonry
        ? `
    ${
      scan === 'peeling_painted_wall'
        ? `
      // Preserve the district paint hue. The scan's bare patches expose
      // neutral plaster through the coloured top layer.
      float peeled=1.-smoothstep(.043,.125,albedo.r-albedo.g);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.38,.337,.29),peeled*.86);
      albedo=vec3(1.87*luminance);
    `
        : scan === 'worn_mossy_plasterwall'
          ? `
      float moss=smoothstep(.11,.27,.32-luminance+.24*(1.-arm.r));
      albedo*=mix(vec3(1.28),vec3(.91,1.13,.72),moss);
    `
          : ''
    }
    // Runoff weathers the wall in narrow, gravity-aligned streaks. The
    // oxidised recesses are cooler than dry, chipped edges.
    float drip=texture2D(bumpMap,vMapUv*vec2(3.27,.41)+.13).r;
    float deposit=clamp((.9-wash)*.79+(.85-drip)*.29+(1.-arm.r)*.31,0.,1.);
    albedo*=mix(vec3(1.11,1.075,1.06),vec3(.57,.6,.61),deposit);
    albedo*=clamp(.46+.74*arm.r,.61,1.105)*(.74+.32*reliefNoise);
    albedo+=vec3(.051,.05,.042)*smoothstep(.67,.97,heightField)*(1.-drip);
    ${scan === 'broken_brick_wall' ? 'albedo*=1.12;' : ''}
  `
        : wood
          ? `
    // Hardware and worn edges follow each modelled plank instead of
    // tiling at the frequency of the scanned grain.
    vec2 margin=deckLocal.zw-abs(deckLocal.xy);
    float timber=step(.11,deckLocal.w);
    float ageBand=timberAge;
    float spray=timber*smoothstep(2.26,3.6,abs(mod(surfacePoint.x+3.5,7.)-3.5)+.64*(wash-.7));
    float pinAge=fract(ageBand*43.16+sign(deckLocal.x)*.17+sign(deckLocal.y)*.37);
    vec2 pin=margin-vec2(.054+pinAge*.023,.042+fract(pinAge*91.)*.015);
    float radius=length(pin);
    float cap=timber*(1.-smoothstep(.008,.011,radius));
    float socket=timber*(1.-smoothstep(.009,.017,radius));
    float wear=timber*(1.-smoothstep(.0003,.008+.004*micro,min(margin.x,margin.y)));
    float fibreBands=texture2D(map,reliefUV*vec2(3.74,1.42)+.36).g;
    albedo*=mix(.75,1.24,smoothstep(.013,.098,fibreBands));
    albedo*=.85+.21*arm.r;
    albedo*=mix(vec3(.74,.78,.81),vec3(1.09,1.09,1.08),smoothstep(.33,.97,wash));
    float silvery=timber*smoothstep(.56,1.05,ageBand+.29*(wash-.48));
    float saltFlake=smoothstep(.013,.095,fibreBands)*silvery;
    albedo*=1.+timber*(ageBand-.5)*.39;
    albedo=mix(albedo,vec3(.68,.72,.74)*dot(albedo,vec3(.66,1.14,.43)),.43*silvery);
    albedo+=saltFlake*vec3(.03,.041,.047)*arm.r;
    float bleed=length((pin-vec2(.019,0.))*vec2(.53,1.));
    float rustRing=timber*(1.-smoothstep(.013,.024+.025*micro,bleed))*smoothstep(.25,.91,pinAge);
    albedo=mix(albedo,vec3(.104,.045,.018)*(.6+fibreBands),rustRing*.75);
    albedo=mix(albedo,albedo*vec3(.43,.65,.51),spray);
    albedo*=1.-timber*vec3(.14,.4,.52)*(1.-smoothstep(.01,.038*wash+.02,radius));
    albedo=mix(albedo,vec3(.012),socket);
    float slot=abs(dot(pin,vec2(cos(pinAge*6.28),sin(pinAge*6.28))));
    vec3 screw=mix(vec3(.27,.26,.23),vec3(.105,.052,.027),pinAge)*(.32+.68*smoothstep(.0008,.002,slot));
    albedo=mix(albedo,screw,cap);
    albedo+=vec3(.13,.105,.069)*wear;
    albedo*=mix(vec3(1.),vec3(.95,1.,1.11),timber);
  `
          : `
    // Sample either side of the slat lip, 4 texels (~13 mm) apart
    // from the centre. Keep runoff coherent across neighbouring slats.
    vec2 across=vec2(0.,4./1024.);
    float curve=svCurve(textureGrad(bumpMap,reliefUV-across,du,dv).r,
        heightField,textureGrad(bumpMap,reliefUV+across,du,dv).r);
    float channel=smoothstep(.02,.17,-curve);
    vec2 face=reliefUV*3.22;
    float mineral=svRust(face*vec2(.83,1.28)+.7);
    face.x+=.037*mineral+.009*svRust(face*vec2(4.,9.));
    face.y+=.11*svRust(vec2(face.x*2.1,3.));

    float runOff=svRust(face*vec2(4.5,1.3))*.49+svRust(face*vec2(47.,3.))*.32+svRust(face*vec2(152.,49.))*.19;
    float pitting=runOff*.9+.16*mineral+.34*(.94-reliefNoise)+.12*channel+.09*ground+.33*(.2-luminance);
    float oxidation=smoothstep(.76,.89,pitting);
    float bareEdge=smoothstep(.024,.138,curve+.21*(reliefNoise-.94));
    vec3 zinc=vec3(.82,1.,1.21)*luminance*(.94+.31*arm.r);
    albedo=mix(zinc,vec3(.54,.59,.63),bareEdge*.66);
    albedo*=1.24-.47*runOff;
    vec3 oxide=mix(vec3(.38,.129,.034),vec3(.125,.039,.014),smoothstep(.84,1.,pitting));
    albedo=mix(albedo,oxide*(.59+wash),oxidation);
    // Scratches are on the coating, with irregular breaks at the ridges.
    vec2 rub=vec2(face.x,face.y+face.x*.23+.014*runOff);
    float scratch=smoothstep(.83,.97,svRust(rub*vec2(2.4,123.)))*smoothstep(.38,.69,mineral)*(.18+.82*channel);
    albedo*=1.-.57*scratch;
    bareEdge=max(bareEdge,scratch*.65);
  `
  const normal = `
    vec3 scanNormal=textureGrad(normalMap,reliefUV,du,dv).rgb*2.-1.;
    vec2 detailUV=${wood ? 'reliefUV*vec2(3.74,1.42)+.36' : 'grainUV*5.37+.33'};
    vec2 pores=texture2D(normalMap,detailUV).rg*2.-1.;
    scanNormal.xy+=${wood ? 'pores*.38' : 'mat2(.8,-.6,.6,.8)*pores*' + (masonry ? '.23' : '.12')}*cameraFade;
    scanNormal.xy*=normalScale*${stone || tile ? '(1.-.89*wet)' : wood ? '1.48' : masonry ? '1.16' : '1.'};
    ${
      wood
        ? `
      scanNormal.xy+=cap*pin.yx*vec2(-26.,26.)*sign(deckLocal.yx);
      scanNormal.xy+=wear*sign(deckLocal.yx)*vec2(-.35,.35)*step(margin.yx,margin.xy);
    `
        : stone
          ? `
      scanNormal.xy*=1.-.48*pool;
      // One small, offset raindrop per wet patch. The ring decays before
      // expanding beyond the patch, so no regular grid lines are visible.
      if(wet>.04 && cameraFade>.02){
        vec2 cell=surfacePoint.xz*1.81;
        vec3 rand=fract(vec3(floor(cell).xyx)*vec3(.1367,.2791,.4581));
        rand+=dot(rand,rand.yzx+48.29);
        rand=fract((rand.xxy+rand.yzz)*rand.zyx);
        vec2 delta=fract(cell)-.5+.4*(rand.xy-.5);
        float age=fract(rainClock+rand.z)*1.8;
        float ripple=length(delta)-age*.23;
        float ring=sin(173.*ripple)*exp(-940.*ripple*ripple);
        float echo=ripple+.029;
        ring+=sin(177.*echo)*exp(-1500.*echo*echo)*.37;
        scanNormal.xy+=delta*vec2(1.,-1.)*ring*.77*wet*cameraFade*(1.-smoothstep(.46,.95,age));
      }
    `
          : ''
    }
    normal=normalize(tbn*normalize(scanNormal));
  `
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <normal_fragment_begin>', '')
    .replace('vec4 sampleBase=texture2D(map,vMapUv);', ray)
    .replace(
      'float grime=texture2D(roughnessMap,vMapUv*.376+.3).r;',
      'float grime=texture2D(roughnessMap,vMapUv*.376+.3).g;'
    )
    .replace('diffuseColor.rgb*=albedo', finish + '\n diffuseColor.rgb*=albedo')
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=roughness*arm.g;')
    .replace(
      '#include <metalnessmap_fragment>',
      `
      roughnessFactor=${stone || tile ? 'mix(roughnessFactor*1.12,.142,wet)' : wood ? 'roughnessFactor*(.86+.26*wash)' : 'roughnessFactor'};
      #include <metalnessmap_fragment>
      ${
        wood
          ? `
        metalnessFactor=mix(metalnessFactor,.77,cap);
        roughnessFactor=mix(roughnessFactor,.44,cap)*(1.-.48*spray);
      `
          : shutter
            ? `
        metalnessFactor=mix(.42,.78,bareEdge)*(1.-.96*oxidation);
        roughnessFactor=mix(mix(.62-.19*runOff,.42,bareEdge),.91,oxidation);
      `
            : ''
      }
    `
    )
    .replace('#include <normal_fragment_maps>', normal)
    .replace(
      '#include <aomap_fragment>',
      T.ShaderChunk.aomap_fragment.replace('texture2D( aoMap, vAoMapUv ).r', 'arm.r')
    )
}
