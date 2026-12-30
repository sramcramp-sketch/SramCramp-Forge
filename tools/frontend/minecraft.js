// An offline interpreter for cuboids, not a reconstruction of any game's art.
// Coordinates and UVs come from the supplied model files. One material per texture.
import * as T from "three";
const names = ["east", "west", "up", "down", "south", "north"];
const rgb = new T.Color(),
  rad = Math.PI / 180;
function standardUV(side, [x, y, z], [X, Y, Z]) {
  return [
    [16 - Z, 16 - Y, 16 - z, 16 - y],
    [z, 16 - Y, Z, 16 - y],
    [x, z, X, Z],
    [x, 16 - Z, X, 16 - z],
    [x, 16 - Y, X, 16 - y],
    [16 - X, 16 - Y, 16 - x, 16 - y],
  ][side];
}
function orient(geo, rotation) {
  if (!rotation) return;
  const origin = rotation.origin || [8, 8, 8],
    axis = rotation.axis;
  const angles = ["x", "y", "z"].map(
    (k) => rotation[k] || (axis === k ? rotation.angle || 0 : 0),
  );
  geo.translate(-origin[0], -origin[1], -origin[2]);
  if (rotation.rescale && axis) {
    const k =
      1 / Math.max(0.5, Math.abs(Math.cos((rotation.angle || 0) * rad)));
    geo.scale(...["x", "y", "z"].map((s) => (s === axis ? 1 : k)));
  }
  geo.rotateX(angles[0] * rad);
  geo.rotateY(angles[1] * rad);
  geo.rotateZ(angles[2] * rad);
  geo.translate(...origin);
}
export function meshFor(def, materials) {
  const sheets = new Map();
  for (const box of def.elements) {
    const from = box.from,
      to = box.to;
    const size = to.map((n, j) => Math.max(0.001, Math.abs(n - from[j])));
    const geo = new T.BoxGeometry(...size);
    geo.translate(...from.map((n, j) => (to[j] + n) / 2));
    orient(geo, box.rotation);
    const vertex = geo.attributes.position;
    for (let side = 0; side < 6; side++) {
      const f = box.faces?.[names[side]],
        mat = f && materials.get(f.texture);
      if (!mat) continue;
      const uv = f.uv || standardUV(side, from, to);
      if (uv.length !== 4) continue;
      const [u0, v0, u1, v1] = uv;
      const corners = [
        [u0, v0],
        [u1, v0],
        [u1, v1],
        [u0, v1],
      ];
      const shift = Math.round((f.rotation || 0) / 90);
      if (!sheets.has(mat)) sheets.set(mat, { pos: [], uv: [] });
      const sheet = sheets.get(mat);
      for (const local of [0, 2, 1, 2, 3, 1]) {
        const j = 4 * side + local;
        sheet.pos.push(vertex.getX(j), vertex.getY(j), vertex.getZ(j));
        const [u, v] = corners[([0, 1, 3, 2][local] - shift + 8) % 4];
        sheet.uv.push(u / 16, 1 - v / 16);
      }
    }
    geo.dispose();
  }
  const node = new T.Group();
  for (const [material, sheet] of sheets) {
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(sheet.pos, 3));
    geo.setAttribute("uv", new T.Float32BufferAttribute(sheet.uv, 2));
    geo.computeVertexNormals();
    node.add(new T.Mesh(geo, material));
  }
  if (!node.children.length) throw Error("У модели нет видимых граней");
  return node;
}
export async function buildModel(def, picture) {
  const parts = new Map(),
    textures = new Map(),
    ticks = [];
  await Promise.all(
    Object.entries(def.sources).map(async ([name, src]) => {
      const cacheKey=src.url+"|"+Boolean(src.translucent);
      if (!textures.has(cacheKey))
        textures.set(
          cacheKey,
          (async () => {
            const map = await picture(src.url);
            map.wrapS = map.wrapT = T.RepeatWrapping;
            const { width: w, height: h } = map.image;
            const n = src.period ? Math.max(1, Math.floor(h / w)) : 1;
            if (n > 1 && h > 4096) {
              const img = map.image,
                c = document.createElement("canvas");
              c.width = c.height = w;
              const g = c.getContext("2d");
              map.image = c;
              let last = -1;
              const update = (t) => {
                const frame = Math.floor(t / src.period) % n;
                if (last === frame) return;
                g.clearRect(0, 0, w, w);
                g.drawImage(img, 0, frame * w, w, w, 0, 0, w, w);
                last = frame;
                map.needsUpdate = true;
              };
              update(0);
              ticks.push(update);
            } else if (n > 1) {
              map.repeat.y = 1 / n;
              ticks.push((t) => {
                let frame = Math.floor(t / src.period) % n;
                map.offset.y = (n - 1 - frame) / n;
              });
            }
            const mat = new T.MeshLambertMaterial({
              map,
              side: T.DoubleSide,
              alphaTest: 0.16,
              transparent: !!src.glow || !!src.translucent,
              opacity:src.translucent?.40:1,
              color:src.tint||0xffffff,
              depthWrite: !src.glow && !src.translucent,
            });
            if (src.glow) {
              mat.emissiveMap = map;
              mat.emissive.set(0xffffff);
              mat.emissiveIntensity = 0.33;
            }
            return mat;
          })(),
        );
      parts.set(name, await textures.get(cacheKey));
    }),
  );
  const node = def.mob ? new T.Group():meshFor(def, parts);
  if(def.mob){
   const id=def.mob;
   def.elements.forEach((box,i)=>{
    const part=meshFor({elements:[box]},parts),pivot=new T.Group();
    const [x,y,z]=box.to.map((v,k)=>k===1?v:(box.from[k]+v)/2);
    pivot.position.set(x,y,z);part.position.set(-x,-y,-z);pivot.add(part);node.add(pivot);
    ticks.push(t=>{
      const s=Math.sin(t*7),sign=x>0?1:-1;
      if(/^(pig|cow|mooshroom|sheep|wolf|cat|ocelot|fox|chicken)$/.test(id)){
       if(box.from[1]===0)pivot.rotation.x=s*.48*sign*(z>0?1:-1);
       else if(i===0)pivot.rotation.x=.075*Math.sin(t*3);
      }
      if(id==="creeper"&&i>1)pivot.rotation.x=s*.55*sign*Math.sign(z);
      if(id.includes("spider")&&i>2)pivot.rotation.y=.27*sign*Math.sin(t*10+i*2);
      if(["bee","bat","allay","vex"].includes(id)&&Math.abs(x)>2.8)pivot.rotation.z=sign*.5*Math.sin(t*20);
      if(id==="ender_dragon"&&Math.abs(x)>25)pivot.position.y=y+Math.abs(x)*.18*Math.sin(t*3);
      if(id==="blaze"&&i>0){pivot.position.x=x*Math.cos(t*2)-z*Math.sin(t*2);pivot.position.z=z*Math.cos(t*2)+x*Math.sin(t*2)}
      if(id==="ghast"||id.includes("squid"))pivot.rotation.x=i?.3*Math.sin(t*4+i):0;
      if(id==="shulker"&&i===2)pivot.position.y=y+3*s;
    })
   });
   ticks.push(t=>{
    if(["slime","magma_cube"].includes(id)){let q=Math.max(0,Math.sin(t*5));node.position.y=q*4;node.scale.y=.8+.36*q}
    if(["bee","bat","ghast","allay","vex","blaze","wither"].includes(id))node.position.y=Math.sin(3*t)*.8;
    if(id==="creeper")node.scale.setScalar(1+.045*Math.sin(t*10))
   })
  }
  node.rotation.y = (def.front || 0) * rad;
  const parent = new T.Group();
  parent.add(node);
  return { node: parent, tick: (t) => ticks.forEach((fn) => fn(t)) };
}
// Keep the true sprite as a crisp front and back plane with pixel edges, including alpha.
// Frame selection runs on project time so a shot can seek and freeze deterministically.
export async function buildSprite(def, picture) {
  const tex = await picture(def.src);
  const img = tex.image,
    frames = def.period ? Math.max(1, Math.floor(img.height / img.width)) : 1,
    h = img.height / frames,
    w = img.width;
  const long = Math.max(w, h),
    sx = w / long,
    sy = h / long;
  let tick = () => {};
  if (frames > 1) {
    tex.repeat.y = 1 / frames;
    tick = (t) =>
      (tex.offset.y =
        (frames - 1 - (Math.floor(t / def.period) % frames)) / frames);
  }
  const group = new T.Group();
  const side = def.depth || 0.064;
  if (def.block) {
    const material = new T.MeshLambertMaterial({ map: tex, alphaTest: 0.15 });
    group.add(new T.Mesh(new T.BoxGeometry(1, 1, 1), material));
    return { node: group, tick };
  }
  const mat = new T.MeshBasicMaterial({
    map: tex,
    alphaTest: 0.16,
    side: T.DoubleSide,
  });
  const plane = new T.PlaneGeometry(sx, sy);
  for (const sign of [-1, 1]) {
    const obj = new T.Mesh(plane, mat);
    obj.position.z = sign * (side / 2 + 0.0002);
    group.add(obj);
  }
  const c = document.createElement("canvas"),
    n = Math.min(long, 112);
  c.width = Math.max(1, Math.round(sx * n));
  c.height = Math.max(1, Math.round(sy * n));
  const g = c.getContext("2d");
  g.imageSmoothingEnabled = false;
  g.drawImage(img, 0, 0, w, h, 0, 0, c.width, c.height);
  const data = g.getImageData(0, 0, c.width, c.height).data;
  const opaque = (x, y) =>
    x >= 0 &&
    y >= 0 &&
    x < c.width &&
    y < c.height &&
    data[(y * c.width + x) * 4 + 3] > 100;
  const pos = [],
    colors = [];
  for (let y = 0; y < c.height; y++)
    for (let x = 0; x < c.width; x++) {
      if (!opaque(x, y)) continue;
      const j = 4 * (y * c.width + x);
      rgb
        .setRGB(
          data[j] / 255,
          data[j + 1] / 255,
          data[j + 2] / 255,
          T.SRGBColorSpace,
        )
        .multiplyScalar(0.64);
      const left = (x / c.width - 0.5) * sx,
        right = ((x + 1) / c.width - 0.5) * sx,
        top = (0.5 - y / c.height) * sy,
        bottom = (0.5 - (y + 1) / c.height) * sy;
      for (const [dx, dy, a, b, A, B] of [
        [0, -1, left, top, right, top],
        [0, 1, right, bottom, left, bottom],
        [1, 0, right, top, right, bottom],
        [-1, 0, left, bottom, left, top],
      ]) {
        if (opaque(x + dx, y + dy)) continue;
        for (const [u, v, z] of [
          [a, b, 1],
          [A, B, 1],
          [a, b, -1],
          [a, b, -1],
          [A, B, 1],
          [A, B, -1],
        ]) {
          pos.push(u, v, z * side * 0.5);
          colors.push(rgb.r, rgb.g, rgb.b);
        }
      }
    }
  const edge = new T.BufferGeometry();
  edge.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  edge.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  edge.computeVertexNormals();
  group.add(
    new T.Mesh(
      edge,
      new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }),
    ),
  );
  return { node: group, tick };
}
