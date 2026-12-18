// Csontvázas (Mixamo-csontnevű, T-pózú) figurák mozgatása: a petike-a-parkban projekt rigs.js-éből átvéve.
// A modelltér Y-felfelé áll, előre +Z; a világba illesztést a characters.js végzi.
import * as THREE from "three";
import { SHADOW_LAYER } from "./layers.js";

// ---------------------------------------------------------------- character rigs
// double-sided: where a joint opens up when a limb turns, the inside of the shell shows instead of a see-through hole
const charMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
function makeRigShell(scale) {
  const root = new THREE.Group(); const inner = new THREE.Group(); const S = new THREE.Group();
  S.scale.setScalar(scale); root.add(inner); inner.add(S);
  return { root, inner, S, hip: [], knee: [], sh: [] };
}
// Rigged (skinned, T-pose, Mixamo bone names) character → same rig interface as the voxel-split one.
// hip/knee are the leg bones; sh[] are proxies with the old "hanging arm" meaning, applied on top of a base
// rotation that brings the T-pose arms down to the body.
export function rigFromSkinned(gltf, cfg = { scale: 1 }) {
  const rig = makeRigShell(cfg.scale); const model = gltf.scene; rig.S.add(model);
  let sm = null;
  model.traverse((o) => { if (o.isMesh) { o.material = charMat; o.castShadow = true; o.receiveShadow = true; o.layers.enable(SHADOW_LAYER); o.frustumCulled = false; if (o.isSkinnedMesh) sm = o; } });
  rigidArms(sm);
  const bone = (n) => { const b = sm.skeleton.bones.find((x) => x.name.replace(/^mixamorig:?/, '') === n); if (!b) throw new Error('Hiányzó csont: ' + n); return b; };
  rig.hip = [bone('RightUpLeg'), bone('LeftUpLeg')]; rig.knee = [bone('RightLeg'), bone('LeftLeg')]; rig.foot = [bone('RightFoot'), bone('LeftFoot')];
  rig.armBones = [bone('RightArm'), bone('LeftArm')]; rig.foreBones = [bone('RightForeArm'), bone('LeftForeArm')];
  rig.handBones = [bone('RightHand'), bone('LeftHand')];
  rig.armBase = [1.5, -1.5];                      // T-pose → arms down (slightly away from the body)
  liftShoulders(sm, rig, bone('Neck'));
  rig.sh = [new THREE.Object3D(), new THREE.Object3D()];
  rig.elbow = [0, 0];                              // optional elbow bend (radians, forward)
  rig.apply = () => {
    for (let i = 0; i < 2; i++) {
      const p = rig.sh[i].rotation; rig.armBones[i].rotation.set(p.x, p.y, p.z + rig.armBase[i]);
      rig.foreBones[i].rotation.set(0, (i === 0 ? 1 : -1) * rig.elbow[i], 0);
    }
  };
  rig.skinned = true;
  rig.root.updateMatrixWorld(true);
  const hp = new THREE.Vector3(); rig.hip[0].getWorldPosition(hp); rig.hipH = hp.y;
  rig.knee[0].getWorldPosition(hp); rig.kneeH = hp.y;   // standing knee height ≈ shin + foot length (used for sitting)
  { // half the thigh's thickness (front to back): seated, the hip joint is that much above the seat (else the thighs sink in)
    const P = sm.geometry.attributes.position, si = sm.geometry.attributes.skinIndex, ul = sm.skeleton.bones.indexOf(rig.hip[1]);
    let z0 = 1e9, z1 = -1e9; for (let i = 0; i < P.count; i++) if (si.getX(i) === ul) { z0 = Math.min(z0, P.getZ(i)); z1 = Math.max(z1, P.getZ(i)); }
    rig.thighR = z1 > z0 ? Math.min(0.14, (z1 - z0) / 2 * cfg.scale) : 0.06;
    // the foot from the ankle joint to the tip of the toes (the farthest foot vertex): for sitting on tiptoe
    const fb = sm.skeleton.bones.indexOf(rig.foot[1]), fp = new THREE.Vector3(), v = new THREE.Vector3(); rig.foot[1].getWorldPosition(fp); let fl = 0;
    rig.root.updateMatrixWorld(true);
    for (let i = 0; i < P.count; i++) if (si.getX(i) === fb) { sm.getVertexPosition(i, v); v.applyMatrix4(sm.matrixWorld); fl = Math.max(fl, v.distanceTo(fp)); }
    rig.footLen = fl || 0.2; rig.ankleH = fp.y;
  }
  rig.height = new THREE.Box3().setFromObject(rig.root).max.y;
  // the head bone: speech bubbles and things put on the head follow it (sitting, dozing, bending)
  const hb = sm.skeleton.bones.find((x) => x.name.replace(/^mixamorig:?/, '') === 'Head');
  if (hb) { rig.root.updateMatrixWorld(true); const hp = new THREE.Vector3(); hb.getWorldPosition(hp); rig.headBone = hb; rig.headTop = rig.height - hp.y; rig.headTopLocal = hb.worldToLocal(new THREE.Vector3(hp.x, rig.height, hp.z)); }   // the crown in the head bone's frame: it tilts with the head
  return rig;
}
// The models blend the joint rings 50/50 between two bones (shoulder: Arm + Spine2, elbow: Arm + ForeArm, knee: UpLeg + Leg).
// The limbs turn far (arms ≈ 1.5 rad down from the T-pose; sitting: hips and knees ≈ 1.5 rad), and a 50/50 ring then
// collapses: the faces fold over, crumple and vanish. Fix: every triangle of an arm or a leg moves with one bone only – the
// one with the most weight on its three corners (the mesh is split per triangle for that) – and the joints get fillers
// (fillJoints) that close the gap a bent rigid joint opens.
function rigidArms(sm) {
  let g = sm.geometry; if (g.index) g = g.toNonIndexed();
  const si = g.attributes.skinIndex, sw = g.attributes.skinWeight, names = sm.skeleton.bones.map((b) => b.name.replace(/^mixamorig:?/, ''));
  const arm = new Set(names.map((n, i) => (/Arm|Hand|Shoulder/.test(n) ? i : -1)).filter((i) => i >= 0));
  const limb = new Set(names.map((n, i) => (/Arm|Hand|Shoulder|Leg|Foot|Toe/.test(n) ? i : -1)).filter((i) => i >= 0));
  const sum = new Map();
  for (let t = 0; t < si.count; t += 3) {
    sum.clear(); let isArm = false;
    for (let v = t; v < t + 3; v++) for (let c = 0; c < 4; c++) {
      const w = sw.getComponent(v, c); if (w <= 0.001) continue;
      const b = si.getComponent(v, c); sum.set(b, (sum.get(b) || 0) + w); if (limb.has(b)) isArm = true;
    }
    if (!isArm) continue;
    let best = -1, bw = -1; for (const [b, w] of sum) if (w > bw + 1e-6) { bw = w; best = b; }
    for (let v = t; v < t + 3; v++) { si.setXYZW(v, best, 0, 0, 0); sw.setXYZW(v, 1, 0, 0, 0); }
  }
  si.needsUpdate = true; sw.needsUpdate = true;
  if (g !== sm.geometry) { sm.geometry.dispose(); sm.geometry = g; }
  capArms(sm, arm, names);
  fillJoints(sm, names);
}
// A rigid joint (hip, knee, ankle, elbow) opens a wedge on its outer side when it bends (you could look into the hollow limb).
// Each joint gets a filler: a cylinder round the joint's hinge axis (the axis the game turns that bone about), as wide as the
// limb and as deep (clipped flat to the limb's front and back, so it never sticks out of a straight limb). It moves with one of
// the two bones; turning about its own axis it always covers the wedge. Its colour: the limb's colour there.
function fillJoints(sm, names) {
  const g = sm.geometry, P = g.attributes.position, C = g.attributes.color, si = g.attributes.skinIndex;
  const bindInv = sm.bindMatrixInverse;
  const M = (i) => sm.skeleton.boneInverses[i].clone().invert().premultiply(bindInv);   // the bone at bind time, in mesh space
  const at = (i) => new THREE.Vector3().setFromMatrixPosition(M(i));
  const axisOf = (i, k) => new THREE.Vector3().setFromMatrixColumn(M(i), k).normalize();
  const caps = [], v = new THREE.Vector3();
  const tri = (a, b, c, n, bone, col) => { const f = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a)); caps.push({ v: (f.dot(n) >= 0 ? [a, b, c] : [a, c, b]).map((p) => [p.x, p.y, p.z]), n: [n.x, n.y, n.z], bone, col }); };
  // jb: the bone turned at this joint; k: its hinge axis (0 x, 1 y); from → to: the limb's direction; gb: the bone the filler
  // moves with (its vertices give the size and colour); lo … hi: the slab along the limb (from the joint) that is measured,
  // in parts of the from → to segment's length (the hip measures the thigh lower down: a long shirt's hem – Angi – also
  // belongs to the thigh bone near the hip, and it is much wider than the leg)
  const joint = (jb, k, from, to, gb, lo, hi) => {
    const J = names.indexOf(jb), F = names.indexOf(from), T = names.indexOf(to), B = names.indexOf(gb);
    if (J < 0 || F < 0 || T < 0 || B < 0) return;
    const seg = at(T).distanceTo(at(F)); lo *= seg; hi *= seg;
    const j = at(J), L = at(T).sub(at(F)).normalize(), A = axisOf(J, k);
    A.addScaledVector(L, -A.dot(L)).normalize(); const D = new THREE.Vector3().crossVectors(A, L);
    let a0 = 1e9, a1 = -1e9, d0 = 1e9, d1 = -1e9, n = 0; const col = [0, 0, 0];
    for (let i = 0; i < P.count; i++) {
      if (si.getX(i) !== B) continue;
      v.fromBufferAttribute(P, i).sub(j); const l = v.dot(L); if (l < lo || l > hi) continue;
      const a = v.dot(A), d = v.dot(D); a0 = Math.min(a0, a); a1 = Math.max(a1, a); d0 = Math.min(d0, d); d1 = Math.max(d1, d);
      if (C) { col[0] += C.getX(i); col[1] += C.getY(i); col[2] += C.getZ(i); } n++;
    }
    if (n < 4 || a1 - a0 < 0.02 || d1 - d0 < 0.02) return;
    const c = C ? col.map((x) => x / n) : [1, 1, 1], e = 0.006, R = Math.max(-d0, d1);
    a0 += e; a1 -= e; d0 += e; d1 -= e;
    const N = 20, ring = [];
    for (let q = 0; q < N; q++) { const th = (q / N) * Math.PI * 2; ring.push([R * Math.cos(th), Math.min(d1, Math.max(d0, R * Math.sin(th)))]); }
    const pt = (l, d, a) => j.clone().addScaledVector(L, l).addScaledVector(D, d).addScaledVector(A, a);
    for (let q = 0; q < N; q++) {
      const [l0, e0] = ring[q], [l1, e1] = ring[(q + 1) % N];
      const out = L.clone().multiplyScalar((l0 + l1) / 2).addScaledVector(D, (e0 + e1) / 2).normalize();
      const p00 = pt(l0, e0, a0), p01 = pt(l0, e0, a1), p10 = pt(l1, e1, a0), p11 = pt(l1, e1, a1);
      const fn = new THREE.Vector3().subVectors(p10, p00).cross(new THREE.Vector3().subVectors(p01, p00)).normalize(); if (fn.dot(out) < 0) fn.negate();
      tri(p00, p10, p11, fn, B, c); tri(p00, p11, p01, fn, B, c);
      // the two flat ends (fans round the axis)
      tri(j.clone().addScaledVector(A, a0), p00, p10, A.clone().negate(), B, c);
      tri(j.clone().addScaledVector(A, a1), p01, p11, A, B, c);
    }
  };
  for (const s of ['Left', 'Right']) {
    joint(s + 'UpLeg', 0, s + 'UpLeg', s + 'Leg', s + 'UpLeg', 0.55, 0.9);      // hip (sitting: the seat's back)
    joint(s + 'Leg', 0, s + 'Leg', s + 'Foot', s + 'Leg', 0, 0.3);              // knee
    joint(s + 'Foot', 0, s + 'Leg', s + 'Foot', s + 'Leg', -0.3, 0);            // ankle
    joint(s + 'ForeArm', 1, s + 'ForeArm', s + 'Hand', s + 'ForeArm', 0, 0.3);   // elbow
  }
  appendCaps(g, caps);
}
// The voxel shell is open where an arm meets the body (those faces were inside the T-pose model). With the arm down, the
// open end shows: you can look into the hollow arm from above, and into the body's side. Two caps per side close them:
// one on the arm's end (moves with the arm), one on the body's side (moves with the chest), each in its own colour.
function capArms(sm, arm, names) {
  const g = sm.geometry, P = g.attributes.position, C = g.attributes.color, si = g.attributes.skinIndex;
  const caps = [];
  for (const side of [1, -1]) {
    // the arm's root ring: the innermost arm vertices on this side; the cross-section and colour around it
    let ring = 1e9, armBone = -1;
    for (let i = 0; i < P.count; i++) { const x = P.getX(i) * side; if (x > 0.05 && arm.has(si.getX(i)) && /(Left|Right)Arm$/.test(names[si.getX(i)]) && x < ring) { ring = x; armBone = si.getX(i); } }
    if (armBone < 0) continue;
    let y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9, ac = [0, 0, 0], an = 0, bodyBone = -1, bc = [0, 0, 0], bn = 0;
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i) * side, b = si.getX(i);
      if (b === armBone && x < ring + 0.06) { y0 = Math.min(y0, P.getY(i)); y1 = Math.max(y1, P.getY(i)); z0 = Math.min(z0, P.getZ(i)); z1 = Math.max(z1, P.getZ(i)); if (C) { ac[0] += C.getX(i); ac[1] += C.getY(i); ac[2] += C.getZ(i); } an++; }
      else if (!arm.has(b) && Math.abs(x - ring) < 0.03) { bodyBone = b; if (C) { bc[0] += C.getX(i); bc[1] += C.getY(i); bc[2] += C.getZ(i); } bn++; }
    }
    if (!an) continue;
    // the winding must agree with the normal (this order faces +x): a reversed one would be lit from below (greenish)
    const quad = (x, nx, bone, col) => { const v = [[x, y0, z0], [x, y1, z0], [x, y1, z1], [x, y0, z0], [x, y1, z1], [x, y0, z1]]; caps.push({ v: nx > 0 ? v : v.reverse(), n: [nx, 0, 0], bone, col }); };
    quad(side * (ring + 0.006), -side, armBone, ac.map((c) => c / an));
    if (bodyBone >= 0) quad(side * (ring - 0.006), side, bodyBone, bn ? bc.map((c) => c / bn) : ac.map((c) => c / an));
  }
  appendCaps(g, caps);
}
// append triangles ({ v: [[x, y, z] …], n, bone, col }) to every attribute of a skinned geometry (unknown ones get zeros)
function appendCaps(g, caps) {
  if (!caps.length) return;
  const P = g.attributes.position, add = caps.reduce((s, c) => s + c.v.length, 0), n0 = P.count;
  for (const name of Object.keys(g.attributes)) {
    const a = g.attributes[name], arr = new a.array.constructor((n0 + add) * a.itemSize); arr.set(a.array);
    const na = new THREE.BufferAttribute(arr, a.itemSize, a.normalized);
    let k = n0;
    for (const c of caps) for (const v of c.v) {
      if (name === 'position') na.setXYZ(k, v[0], v[1], v[2]);
      else if (name === 'normal') na.setXYZ(k, c.n[0], c.n[1], c.n[2]);
      else if (name === 'color') { if (a.itemSize === 4) na.setXYZW(k, c.col[0], c.col[1], c.col[2], 1); else na.setXYZ(k, c.col[0], c.col[1], c.col[2]); }
      else if (name === 'skinIndex') na.setXYZW(k, c.bone, 0, 0, 0);
      else if (name === 'skinWeight') na.setXYZW(k, 1, 0, 0, 0);
      k++;
    }
    g.setAttribute(name, na);
  }
  g.computeBoundingSphere();
}
// Some models (Petya) have the arm's pivot well below the shoulder line: hanging down, the arm's top is ~12 cm under the top
// of the shoulders, so it looks (and swings) as if it came out of the chest. The arm bone is raised until the hanging arm's
// top meets the shoulder line (just under the neck); a model that already fits (Angi) is left alone.
function liftShoulders(sm, rig, neck) {
  sm.updateMatrixWorld(true);
  const toMesh = (b) => new THREE.Vector3().setFromMatrixPosition(sm.skeleton.boneInverses[sm.skeleton.bones.indexOf(b)].clone().invert());
  const neckY = toMesh(neck).y, P = sm.geometry.attributes.position, si = sm.geometry.attributes.skinIndex;
  for (const ab of rig.armBones) {
    const a = toMesh(ab), side = Math.sign(a.x), bi = sm.skeleton.bones.indexOf(ab);
    let ring = 1e9; for (let i = 0; i < P.count; i++) if (si.getX(i) === bi) ring = Math.min(ring, P.getX(i) * side);
    const top = a.y + (a.x * side - ring);          // the hanging arm's top: pivot + the stub between the ring and the pivot
    const dy = neckY - 0.03 - top;
    if (dy < 0.02) continue;
    const w = new THREE.Vector3(); ab.getWorldPosition(w);
    const up = sm.localToWorld(new THREE.Vector3(0, dy, 0)).sub(sm.localToWorld(new THREE.Vector3()));
    ab.position.copy(ab.parent.worldToLocal(w.add(up)));
    ab.updateMatrixWorld(true);
  }
}
export function resetPose(r) {
  for (const g of [...r.hip, ...r.knee, ...r.sh, ...(r.foot || [])]) g.rotation.set(0, 0, 0);   // a lábfej is (a petike az animate-ben nullázza)
  if (r.elbow) r.elbow[0] = r.elbow[1] = 0;
  r.inner.position.set(0, 0, 0); r.inner.rotation.set(0, 0, 0);
}
export function animWalk(r, phase, amt, swing = 0.6) {
  if (amt < 0.001) return;
  const s = Math.sin(phase);
  r.hip[0].rotation.x = s * swing * amt; r.hip[1].rotation.x = -s * swing * amt;
  // the knee bends on the swinging leg (its hip moves from back to front: phase π/2 … 3π/2): it starts just before the toe
  // leaves the ground, is most bent early in the swing and straight again when the heel lands; the leg carrying the weight
  // stays almost straight (a slight give)
  const TAU = Math.PI * 2, swingKnee = (p) => { p = ((p % TAU) + TAU) % TAU; return p > 1.2 && p < 4.6 ? Math.sin((p - 1.2) * 0.924) : 0; };
  r.knee[0].rotation.x = (0.08 + swingKnee(phase) * 0.75) * amt;
  r.knee[1].rotation.x = (0.08 + swingKnee(phase + Math.PI) * 0.75) * amt;
  r.sh[0].rotation.x = -s * swing * 0.8 * amt; r.sh[1].rotation.x = s * swing * 0.8 * amt;
  r.inner.position.y = Math.abs(Math.cos(phase)) * 0.045 * amt;
}
