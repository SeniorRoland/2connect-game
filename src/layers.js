// Three.js-rétegek (mellékhatás nélkül, bárhonnan importálható).
// 0: a fő kamerák mindent ezen látnak.
// 1: felhők – izometrikusan nem látszanak (nem takarják a pályát), csak az
//    árnyékuk; FPS-ben az égen is.
// 2: árnyékvetők – csak az árnyéktérkép rajzolja: a nem lapos kockák másolata
//    (renderer.js caster), a szereplők és az autó.
export const CLOUD_LAYER = 1,
  SHADOW_LAYER = 2;
