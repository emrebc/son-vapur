import type { WebGLProgramParametersWithUniforms } from 'three'

// Filament's bounded variance approach applied to the final material normal.
// Three's built-in geometric roughness only sees the unperturbed face normal.
// Restrict this extra term to smooth areas and cap it to keep wet glints.
export function filterHighlights(shader: WebGLProgramParametersWithUniforms) {
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <lights_physical_fragment>',
    `
    vec3 dxSV=dFdx(normal), dySV=dFdy(normal);
    float varianceSV=dot(dxSV,dxSV)+dot(dySV,dySV);
    float aSV=roughnessFactor*roughnessFactor;
    float spreadSV=min(0.010,0.12*varianceSV)*(1.-smoothstep(.18,.54,roughnessFactor));
    roughnessFactor=sqrt(sqrt(aSV*aSV+spreadSV));
    #include <lights_physical_fragment>
  `
  )
}
