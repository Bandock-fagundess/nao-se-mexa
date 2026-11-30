// v1.2: OFICINA DA MAMÃE — o único pedaço de história da beta (ideia e texto do Gabriel).
// Existe em TODAS as casas (o gerador sempre transforma um cômodo do 2º andar em 'workshop'): mesa de trabalho com
// partes de bonecos de madeira, peças jogadas no chão, um boneco inteiro sentado na cadeira de balanço (o mesmo
// boneco articulado que os jogadores controlam) e, sobre a escrivaninha, o único bilhete interativo do jogo:
// a checklist da mãe — Cabeça ✓ Tronco ✓ Braços ✓ Pernas ☐ Mãos ✓ Pés ☐ Olhos ✓ Cabelo ☐ — e "AMOR" escrito
// três vezes e rabiscado com raiva no lugar do check. Assinado: Pony. Nada é explicado.
import * as THREE from 'three';
import { makeRng } from '../../shared/rng.js';
import { LEVELS, CELL } from '../../shared/config.js';
import { SURFACE_Y } from '../../shared/mapgen.js';
import { buildTeammate } from './render/human.js';
import { removeAccessory } from './render/accessories.js';

export const CHECKLIST = [['Cabeça', 1], ['Tronco', 1], ['Braços', 1], ['Pernas', 0], ['Mãos', 1], ['Pés', 0], ['Olhos', 1], ['Cabelo', 0]];
export const MOTHER_SIGNATURE = 'Pony';
const HAND = '"Segoe Print", "Bradley Hand", "Comic Sans MS", "Chalkboard SE", cursive';

// papel da checklist (desenhado em canvas: serve de textura e de imagem no leitor)
export function checklistCanvas(W = 768, H = 1000) {
  const rng = makeRng('checklist-pony');
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  const s = W / 768;
  // papel amarelado, manchas e bordas escurecidas
  g.fillStyle = '#d9c9a6'; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 14; i++) { const x = rng.next() * W, y = rng.next() * H, r = (40 + rng.next() * 140) * s; const sg = g.createRadialGradient(x, y, 0, x, y, r); sg.addColorStop(0, 'rgba(120,80,30,0.16)'); sg.addColorStop(1, 'rgba(120,80,30,0)'); g.fillStyle = sg; g.fillRect(0, 0, W, H); }
  const vg = g.createRadialGradient(W / 2, H / 2, W * 0.3, W / 2, H / 2, W * 0.85); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(60,30,10,0.45)'); g.fillStyle = vg; g.fillRect(0, 0, W, H);
  // marcas de dobra
  g.strokeStyle = 'rgba(90,60,30,0.18)'; g.lineWidth = 2 * s; g.beginPath(); g.moveTo(0, H * 0.5); g.lineTo(W, H * 0.48); g.stroke();
  const ink = 'rgba(28,20,16,0.92)';
  g.fillStyle = ink; g.strokeStyle = ink; g.lineCap = 'round'; g.lineJoin = 'round';
  const x0 = 70 * s, y0 = 120 * s, dy = 100 * s, box = 40 * s;
  CHECKLIST.forEach(([word, done], i) => {
    const y = y0 + i * dy + (rng.next() - 0.5) * 6 * s, x = x0 + (rng.next() - 0.5) * 6 * s;
    // quadradinho tremido
    g.lineWidth = 3.2 * s; g.beginPath();
    const j = () => (rng.next() - 0.5) * 3 * s;
    g.moveTo(x + j(), y + j()); g.lineTo(x + box + j(), y + j()); g.lineTo(x + box + j(), y + box + j()); g.lineTo(x + j(), y + box + j()); g.closePath(); g.stroke();
    if (done) { g.lineWidth = 5 * s; g.beginPath(); g.moveTo(x + 6 * s, y + box * 0.5); g.lineTo(x + box * 0.42, y + box - 4 * s); g.lineTo(x + box + 14 * s, y - 16 * s); g.stroke(); }
    g.save(); g.translate(x + box + 26 * s, y + box * 0.82); g.rotate(-0.02 + (rng.next() - 0.5) * 0.04);
    g.font = `${46 * s}px ${HAND}`; g.fillText(word.toUpperCase(), 0, 0); g.restore();
  });
  // "AMOR" três vezes, rabiscado com raiva
  g.save(); g.translate(W * 0.55, H * 0.24); g.rotate(-0.12);
  g.font = `bold ${78 * s}px ${HAND}`;
  for (let k = 0; k < 3; k++) g.fillText('AMOR', (rng.next() - 0.5) * 16 * s + k * 6 * s, k * 70 * s);
  g.lineWidth = 3.4 * s;
  for (let i = 0; i < 46; i++) { // riscos violentos, de um lado para o outro
    g.beginPath(); let x = -20 * s + rng.next() * 30 * s, y = -60 * s + rng.next() * 210 * s; g.moveTo(x, y);
    for (let k = 0; k < 5; k++) { x += (40 + rng.next() * 60) * s; y += (rng.next() - 0.5) * 70 * s; g.lineTo(x, y); }
    g.stroke();
  }
  // dois furos na folha, de tanto riscar
  g.fillStyle = 'rgba(10,6,4,0.85)'; for (const [hx, hy] of [[120, 60], [190, 95]]) { g.beginPath(); g.ellipse(hx * s, hy * s, 7 * s, 4 * s, 0.5, 0, 7); g.fill(); }
  g.restore();
  // assinatura
  g.save(); g.translate(W * 0.68, H * 0.93); g.rotate(-0.08); g.fillStyle = 'rgba(40,30,60,0.85)'; g.font = `italic ${52 * s}px Georgia, ${HAND}`; g.fillText(MOTHER_SIGNATURE, 0, 0);
  g.lineWidth = 2 * s; g.strokeStyle = 'rgba(40,30,60,0.7)'; g.beginPath(); g.moveTo(-6 * s, 12 * s); g.quadraticCurveTo(60 * s, 24 * s, 130 * s, 8 * s); g.stroke(); g.restore();
  return c;
}

export const CHECKLIST_NOTE = { type: 'checklist', title: 'Um bilhete na oficina', text: '' };

// boneco de madeira "sem vida" (mesmo modelo dos jogadores, sem acessório nem lanterna)
function lifelessDoll(M) {
  const t = buildTeammate(M, 0, null);
  try { removeAccessory(t); } catch { }
  if (t.fl) t.fl.visible = false;
  t.root.traverse(o => { if (o.isMesh) o.onBeforeRender = () => { }; });
  for (const m of t.lodSets.lo) m.visible = false;
  for (const m of t.lodSets.hi) m.visible = true;
  return t;
}
function seat(t) {
  const P = t.parts;
  t.body.position.y = -0.46;
  for (const s of [-1, 1]) {
    P['hip' + s].rotation.set(-Math.PI / 2 + 0.08, 0, s * 0.12);
    P['knee' + s].rotation.set(Math.PI / 2 - 0.05, 0, 0);
    P['ankle' + s].rotation.set(-0.15, 0, 0);
    P['sh' + s].rotation.set(-0.55, 0, s * 0.08);
    P['el' + s].rotation.set(-0.7, 0, 0);
  }
  t.spine.rotation.set(0.18, 0, 0.06); // largado na cadeira
  t.head.rotation.set(0.45, 0.25, 0.25); // cabeça caída para o lado
}

export function placeWorkshop(map, res, levels, M) {
  const room = map.rooms.find(r => r.type === 'workshop'); if (!room || typeof document === 'undefined') return;
  const L = room.level, base = LEVELS[L].y, lvl = levels[L];
  const rng = makeRng('oficina-' + map.seed);
  const props = map.props.filter(p => p.room === room.id);
  const th = (p) => [0, Math.PI / 2, Math.PI, -Math.PI / 2][p.facing];
  const local = (p, lx, lz) => { const a = th(p); return [p.x + lx * Math.cos(a) + lz * Math.sin(a), p.z - lx * Math.sin(a) + lz * Math.cos(a)]; };
  const group = new THREE.Group(); group.name = 'oficina'; lvl.add(group);
  // 1) boneco inteiro sentado na cadeira de balanço
  const chair = props.find(p => p.kind === 'rocking_chair');
  if (chair) {
    const d = lifelessDoll(M); seat(d);
    const [x, z] = local(chair, 0, 0.02);
    d.root.position.set(x, base + 0.47, z); d.root.rotation.y = th(chair);
    group.add(d.root);
  }
  // 2) partes de bonecos sobre a mesa de trabalho e no chão
  const parts = lifelessDoll(M);
  const P = parts.parts;
  const loose = [P['knee1'], P['el-1'], P['hip-1'], P['sh1'], parts.head, P['el1'], P['knee-1']];
  const table = props.find(p => p.kind === 'ktable');
  const floorSpots = [];
  for (let t = 0; t < 40 && floorSpots.length < 3; t++) {
    const cx = room.x0 + 1 + Math.floor(rng.next() * Math.max(1, room.x1 - room.x0 - 1)), cz = room.z0 + 1 + Math.floor(rng.next() * Math.max(1, room.z1 - room.z0 - 1));
    if (map.levels[L].grid[cz * 84 + cx] !== 1) continue;
    floorSpots.push([(cx + 0.5) * CELL, (cz + 0.5) * CELL]);
  }
  loose.forEach((o, i) => {
    if (!o) return;
    o.removeFromParent(); o.position.set(0, 0, 0); o.rotation.set(0, 0, 0);
    const holder = new THREE.Group(); holder.add(o);
    const onTable = table && i < 5;
    if (onTable) {
      const [x, z] = local(table, (i - 2) * 0.28 + (rng.next() - 0.5) * 0.08, (rng.next() - 0.5) * 0.35);
      holder.position.set(x, base + SURFACE_Y.ktable + 0.05, z);
    } else {
      const sp = floorSpots[i % Math.max(1, floorSpots.length)] || [(room.x0 + room.x1) / 2 * CELL, (room.z0 + room.z1) / 2 * CELL];
      holder.position.set(sp[0] + (rng.next() - 0.5) * 0.3, base + 0.05, sp[1] + (rng.next() - 0.5) * 0.3);
    }
    if (o === parts.head) { holder.position.y -= 0.02; o.rotation.set(Math.PI / 2 * 0.9, 0, 0.4); }
    else holder.rotation.set(0, rng.next() * 6.28, Math.PI / 2); // peça deitada
    group.add(holder);
  });
  // 3) a checklist sobre a escrivaninha (único bilhete interativo do jogo)
  const desk = props.find(p => p.kind === 'desk') || table;
  if (desk) {
    const img = checklistCanvas(384, 500);
    const tex = new THREE.CanvasTexture(img); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const mat = new THREE.MeshStandardMaterial({ map: tex, color: 0xb0a48c, roughness: 0.95 });
    const sz = [0.21, 0.28];
    const pg = new THREE.Mesh(new THREE.PlaneGeometry(sz[0], sz[1]), mat); pg.rotation.x = -Math.PI / 2;
    const g = new THREE.Group(); g.add(pg);
    const [x, z] = local(desk, 0.15, 0.05);
    g.position.set(x, base + (SURFACE_Y[desk.kind] ?? 0.81) + 0.004, z); g.rotation.y = th(desk) + Math.PI + 0.25;
    group.add(g); g.updateMatrixWorld(true);
    const note = { ...CHECKLIST_NOTE, img };
    res.notes.push({ note, level: L, g });
    res.interact.push({ kind: 'read', id: res.notes.length - 1, level: L, box: new THREE.Box3().setFromObject(g).expandByScalar(0.08) });
  }
  group.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  res.workshop = { room: room.id, level: L, group };
}
