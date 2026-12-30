import {
  BoxGeometry, BufferAttribute, CanvasTexture, Color, CylinderGeometry, ExtrudeGeometry, IcosahedronGeometry, InstancedMesh,
  LatheGeometry, Matrix4, MeshStandardMaterial, Path, Quaternion, RepeatWrapping, Shape, SRGBColorSpace, Vector2, Vector3,
  type BufferGeometry,
} from 'three';

/** Seeded random numbers, so the model looks hand-made but identical on every visit. */
export function seeded(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

/** Soft mottled texture for plaster and stone. */
export function mottled(base: string, spread: number, repeat: number) {
  const random = seeded(7);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2600; i++) {
    const light = random() > 0.5;
    ctx.fillStyle = light ? `rgba(255,250,238,${random() * spread})` : `rgba(92,70,44,${random() * spread * 0.7})`;
    const size = 2 + random() * 16;
    ctx.beginPath();
    ctx.ellipse(random() * 256, random() * 256, size, size * (0.4 + random() * 0.6), random() * 3, 0, 7);
    ctx.fill();
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.repeat.set(repeat, repeat);
  return texture;
}

/** Irregular stone paving with sandy joints. */
export function paving() {
  const random = seeded(19);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#b8a688';
  ctx.fillRect(0, 0, 1024, 1024);
  const row = 64;
  for (let y = 0; y < 1024; y += row) {
    let x = -random() * 80;
    while (x < 1024) {
      const width = 60 + random() * 80;
      const tone = 196 + random() * 30;
      ctx.fillStyle = `rgb(${tone + 12},${tone - 4},${tone - 34})`;
      ctx.beginPath();
      ctx.roundRect(x + 2, y + 2, width - 4, row - 4, 5);
      ctx.fill();
      x += width;
    }
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

const TILE = 0.27;
const UP = new Vector3(0, 1, 0);

/** A hipped roof laid tile by tile, each with its own fired-clay tone. */
export function tiledRoof(width: number, depth: number, height: number) {
  const random = seeded(Math.round(width * 100 + depth));
  const matrices: Matrix4[] = [];
  const colors: Color[] = [];
  const palette = ['#b9643f', '#c9764f', '#a95636', '#d08a62', '#b56d4a', '#9d5236'];
  const run = depth / 2;

  const lay = (from: Vector3, to: Vector3, scale = 1) => {
    const direction = to.clone().sub(from);
    const length = direction.length();
    if (length < 0.05) return;
    direction.normalize();
    const turn = new Quaternion().setFromUnitVectors(UP, direction);
    const tiles = Math.max(1, Math.round(length / TILE));
    for (let i = 0; i < tiles; i++) {
      const at = from.clone().addScaledVector(direction, ((i + 0.5) / tiles) * length);
      at.y += (random() - 0.5) * 0.012;
      matrices.push(new Matrix4().compose(at, turn, new Vector3(scale, (length / tiles / TILE) * 1.12, scale)));
      colors.push(new Color(palette[Math.floor(random() * palette.length)]).multiplyScalar(0.92 + random() * 0.16));
    }
  };

  const step = 0.145;
  for (let x = -width / 2 + step / 2; x < width / 2; x += step) {
    const reach = Math.min(width / 2 - Math.abs(x), run);
    const top = (reach / run) * height;
    lay(new Vector3(x, 0, run), new Vector3(x, top, run - reach));
    lay(new Vector3(x, 0, -run), new Vector3(x, top, -run + reach));
  }
  for (let z = -run + step / 2; z < run; z += step) {
    const reach = run - Math.abs(z);
    const top = (reach / run) * height;
    lay(new Vector3(width / 2, 0, z), new Vector3(width / 2 - reach, top, z));
    lay(new Vector3(-width / 2, 0, z), new Vector3(-width / 2 + reach, top, z));
  }
  const ridge = width / 2 - run;
  const cap = height + 0.04;
  lay(new Vector3(-ridge, cap, 0), new Vector3(ridge, cap, 0), 1.25);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    lay(new Vector3((sx * width) / 2, 0.04, sz * run), new Vector3(sx * ridge, cap, 0), 1.2);
  }

  const mesh = new InstancedMesh(
    new CylinderGeometry(0.066, 0.082, TILE, 10, 1),
    new MeshStandardMaterial({ roughness: 0.88 }),
    matrices.length,
  );
  matrices.forEach((m, i) => { mesh.setMatrixAt(i, m); mesh.setColorAt(i, colors[i]); });
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

/** Solid roof underneath the tiles, so no light shows through. */
export function roofBase(width: number, depth: number, height: number) {
  const [w, d, r] = [width / 2, depth / 2, width / 2 - depth / 2];
  const a = [-w, 0, d], b = [w, 0, d], c = [w, 0, -d], e = [-w, 0, -d], l = [-r, height, 0], m = [r, height, 0];
  const geometry = new BoxGeometry() as BufferGeometry;
  geometry.setIndex(null);
  geometry.deleteAttribute('uv');
  geometry.setAttribute('position', new BufferAttribute(new Float32Array([
    ...a, ...b, ...m, ...a, ...m, ...l, ...c, ...e, ...l, ...c, ...l, ...m, ...b, ...c, ...m, ...e, ...a, ...l,
  ]), 3));
  geometry.clearGroups();
  geometry.computeVertexNormals();
  return geometry;
}

/** A wall with round-topped openings. */
export function arcade(width: number, height: number, arches: number, thickness: number) {
  const wall = new Shape([new Vector2(0, 0), new Vector2(width, 0), new Vector2(width, height), new Vector2(0, height)]);
  const bay = width / arches;
  const radius = bay * 0.36;
  const spring = height - radius - 0.32;
  for (let i = 0; i < arches; i++) {
    const x = bay * (i + 0.5);
    const opening = new Path();
    opening.moveTo(x - radius, 0.001);
    opening.lineTo(x - radius, spring);
    opening.absarc(x, spring, radius, Math.PI, 0, true);
    opening.lineTo(x + radius, 0.001);
    opening.closePath();
    wall.holes.push(opening);
  }
  const geometry = new ExtrudeGeometry(wall, { depth: thickness, bevelEnabled: false, curveSegments: 20 });
  geometry.translate(-width / 2, 0, 0);
  return geometry;
}

/** Roughens a smooth shape into foliage. */
function ruffle(geometry: BufferGeometry, amount: number, seed: number) {
  const position = geometry.getAttribute('position');
  const colors = new Float32Array(position.count * 3);
  const v = new Vector3();
  for (let i = 0; i < position.count; i++) {
    v.fromBufferAttribute(position, i);
    // Waves based on position keep shared edges together, so the surface has no cracks.
    const wave =
      Math.sin(v.x * 23 + v.y * 11 + seed) * Math.cos(v.z * 21 - v.y * 13 + seed * 2) * 0.6 +
      Math.sin(v.x * 47 + v.y * 39) * Math.sin(v.z * 43 + v.y * 29 + seed) * 0.4;
    v.x *= 1 + wave * amount;
    v.z *= 1 + wave * amount;
    position.setXYZ(i, v.x, v.y, v.z);
    const shade = 0.8 + wave * 0.32;
    colors.set([shade, shade, shade], i * 3);
  }
  geometry.setAttribute('color', new BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return geometry;
}

export function cypress(height: number, seed: number) {
  const profile = Array.from({ length: 48 }, (_, i) => {
    const t = i / 47;
    const radius = Math.pow(Math.sin(Math.PI * Math.min(1, 0.1 + t * 0.9)), 0.75) * (1 - t * 0.45) * height * 0.115;
    return new Vector2(Math.max(0.001, radius), t * height);
  });
  return ruffle(new LatheGeometry(profile, 44), 0.2, seed);
}

export const canopy = (radius: number, seed: number) => ruffle(new IcosahedronGeometry(radius, 14), 0.3, seed);
