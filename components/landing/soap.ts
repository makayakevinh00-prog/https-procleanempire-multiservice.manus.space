import * as THREE from "three";

/** Film de savon : transparent au centre, irisé sur le bord. */
export function createSoapMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: `
      varying vec3 vN; varying vec3 vV; varying vec3 vW;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal);
        vV = normalize(-mv.xyz);
        vW = (modelMatrix * vec4(position, 1.0)).xyz;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      varying vec3 vN; varying vec3 vV; varying vec3 vW;
      void main() {
        float f = 1.0 - max(dot(normalize(vN), normalize(vV)), 0.0);
        vec3 film = 0.62 + 0.38 * cos(6.2831 * (f * 1.5 + vW.y * 0.22 + vec3(0.0, 0.28, 0.58)));
        float glint = pow(max(dot(normalize(vN), normalize(vec3(-0.45, 0.62, 0.64))), 0.0), 90.0)
          + 0.5 * pow(max(dot(normalize(vN), normalize(vec3(0.5, -0.55, 0.66))), 0.0), 60.0);
        gl_FragColor = vec4(mix(film, vec3(0.72, 0.85, 1.0), 0.3) + glint, 0.05 + pow(f, 2.6) * 0.8 + glint * 0.9);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
}
