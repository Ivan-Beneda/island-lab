import * as T from 'three';
import { clamp } from './ui.js';

const scales = [
  [
    '#156b92',
    '#25a7bc',
    '#52d4c7',
    '#c0f1d8',
    '#fbd486',
    '#add257',
    '#60aa53',
    '#338653',
    '#657567',
    '#9e9c85',
    '#ecebdc',
    '#fffefa',
  ],
  [
    '#2e5573',
    '#468daa',
    '#72bad0',
    '#c3ebec',
    '#e9d8b7',
    '#c1cc87',
    '#70a282',
    '#497778',
    '#71767b',
    '#9c9b9e',
    '#e7eff0',
    '#fcffff',
  ],
  [
    '#146888',
    '#249699',
    '#72c7ad',
    '#eaf0c9',
    '#ffde91',
    '#f1b568',
    '#db8047',
    '#b95437',
    '#93432d',
    '#d86c40',
    '#f2a462',
    '#ffcd8b',
  ],
].map((p) => p.map((c) => new T.Color(c)));
export function viewer(canvas) {
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    preserveDrawingBuffer: true,
  });
  renderer.localClippingEnabled = true;
  const waterline = new T.Plane(new T.Vector3(0, 1, 0), 0.05);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-84, 84, 64, -64, 0.1, 600);
  const warm = new T.DirectionalLight('#fff0cb', 2.55),
    sky = new T.HemisphereLight('#fffaff', '#b1c9d8', 1.72);
  warm.position.set(-80, 120, 23);
  warm.castShadow = true;
  warm.shadow.mapSize.set(1536, 1536);
  Object.assign(warm.shadow.camera, {
    left: -80,
    right: 80,
    top: 80,
    bottom: -80,
    near: 1,
    far: 300,
  });
  warm.shadow.normalBias = 0.14;
  warm.shadow.bias = -0.0002;
  warm.shadow.camera.updateProjectionMatrix();
  scene.add(warm, sky);
  let land,
    ground,
    cover,
    grid,
    angle = 0.59,
    tilt = 0.65,
    zoom = 1,
    mode = 'land',
    decor = true;
  function render() {
    const aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight);
    const scale = Math.max(48 + 23 * tilt, 76 / aspect) / zoom;
    Object.assign(camera, {
      top: scale,
      bottom: -scale,
      left: -scale * aspect,
      right: scale * aspect,
    });
    camera.updateProjectionMatrix();
    camera.position.set(
      Math.sin(angle) * Math.cos(tilt) * 220,
      Math.sin(tilt) * 220,
      Math.cos(angle) * Math.cos(tilt) * 220
    );
    camera.lookAt(0, 1.8, 0);
    renderer.render(scene, camera);
  }
  function resize() {
    const w = Math.max(1, canvas.clientWidth),
      h = Math.max(1, canvas.clientHeight);
    renderer.setPixelRatio(Math.min(2, devicePixelRatio, Math.sqrt(2400000 / (w * h))));
    renderer.setSize(w, h, false);
    render();
  }
  function build(heights, options) {
    if (land) {
      scene.remove(land);
      land.traverse((o) => {
        o.geometry?.dispose();
        o.material?.dispose();
        if (o.isInstancedMesh) o.dispose();
      });
    }
    const { size: n, seed, climate } = options,
      sea = options.sea / 100;
    land = new T.Group();
    scene.add(land);
    cover = new T.Group();
    land.add(cover);
    let state = seed + 129041;
    const rand = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
    const vertex = [],
      color = [],
      ids = [],
      water = [],
      waterColor = [];
    const palette = scales[climate];
    function paint(value, buf = color, brightness = 1) {
      const f = clamp(value, 0, 10.9999),
        index = Math.floor(f);
      const c = palette[index]
        .clone()
        .lerp(palette[index + 1], f - index)
        .multiplyScalar(brightness);
      buf.push(c.r, c.g, c.b);
    }
    const coord = (i) => 100 * (i / (n - 1) - 0.5);
    const trees = [],
      trunks = [],
      boulders = [],
      foam = [];
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const k = j * n + i,
          x = coord(i),
          z = coord(j),
          alt = heights[k] - sea,
          y = alt * 42;
        const shade = 0.96 + rand() * 0.08;
        vertex.push(x, y, z);
        water.push(x, 0.022, z);
        const boost = climate === 1 ? 0.108 : 0;
        const line =
          alt < 0.026
            ? 4
            : alt < 0.062
              ? 4 + (alt - 0.026) / 0.036
              : Math.min(11, 5 + (alt - 0.062 + boost) * 14.4);
        const slope =
          Math.hypot(
            (heights[k + 1] ?? heights[k]) - heights[k],
            (heights[k + n] ?? heights[k]) - heights[k]
          ) *
          (n - 1) *
          0.42;
        paint(alt > 0.115 && slope > 1.3 && line < 10 ? 8.7 : line, color, shade);
        const depth = Math.max(0, -alt);
        paint(
          depth < 0.007 ? 3 : 2.5 - Math.min(2.5, depth * 8.75),
          waterColor,
          0.986 + 0.014 * Math.sin(x * 2 + Math.sin(z * 1.7))
        );
        if (i < n - 1 && j < n - 1) ids.push(k, k + n, k + 1, k + 1, k + n, k + n + 1);
        if (
          alt > 0.058 &&
          alt < 0.25 - boost * 0.7 &&
          slope < 1.03 &&
          rand() < 0.16 * (129 / n) ** 2
        ) {
          let h = 1.2 + rand() * 1.85;
          if (climate === 2) h *= 0.55;
          const a = rand() * 6.2;
          const hue =
            climate === 2
              ? 0x727d39
              : climate === 1
                ? rand() > 0.42
                  ? 0x2a5b57
                  : 0x387765
                : rand() > 0.45
                  ? 0x2c7541
                  : 0x185b44;
          trunks.push([x, y + h * 0.14 - 0.13, z, 0.075, h * 0.55, 0.075, a, 0x684a39]);
          trees.push([x, y + h * 0.57, z, h * 0.215, h * 0.86, h * 0.215, a, hue]);
          if (climate !== 2) trees.push([x, y + h * 0.85, z, h * 0.17, h * 0.6, h * 0.17, a, hue]);
        } else if (alt > 0.006 && alt < 0.095 && rand() < 0.05 * (129 / n) ** 2) {
          const w = rand() * 0.65 + 0.12;
          boulders.push([
            x,
            y,
            z,
            w,
            0.73 * w,
            w * 1.3,
            rand() * 3,
            climate === 2 ? 0xc98652 : 0x8e8d78,
          ]);
        } else if (alt < -0.036 && rand() < 0.016 * (129 / n) ** 2) {
          const w = rand() * 0.8 + 0.38;
          foam.push([x, 0.07, z, w, 0.015, 0.07, 0.07, 0xc0ebe4]);
        }
      }
    function surface(positions, colors, material) {
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
      geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
      geo.setIndex(ids);
      geo.computeVertexNormals();
      const mesh = new T.Mesh(geo, material);
      mesh.receiveShadow = true;
      land.add(mesh);
      return mesh;
    }
    ground = surface(
      vertex,
      color,
      new T.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: T.DoubleSide })
    );
    ground.castShadow = true;
    grid = surface(water, waterColor, new T.MeshBasicMaterial({ vertexColors: true }));
    const slab = new T.Mesh(
      new T.BoxGeometry(100, 5, 100),
      new T.MeshLambertMaterial({ color: climate === 1 ? 0x398199 : 0x197e93 })
    );
    slab.position.y = -2.51;
    land.add(slab);
    const rock = new T.Mesh(
      new T.BoxGeometry(100.05, 1.3, 100.05),
      new T.MeshLambertMaterial({ color: 0x214657 })
    );
    rock.position.y = -5.65;
    land.add(rock);
    function batch(items, shape, basic = false) {
      if (!items.length) {
        shape.dispose();
        return;
      }
      const group = new T.InstancedMesh(
        shape,
        basic ? new T.MeshBasicMaterial() : new T.MeshLambertMaterial({ flatShading: true }),
        items.length
      );
      const tmp = new T.Object3D();
      items.forEach(([x, y, z, w, h, d, a, col], i) => {
        tmp.position.set(x, y, z);
        tmp.rotation.y = a;
        tmp.scale.set(w, h, d);
        tmp.updateMatrix();
        group.setMatrixAt(i, tmp.matrix);
        group.setColorAt(i, new T.Color(col));
      });
      group.castShadow = !basic;
      group.receiveShadow = !basic;
      cover.add(group);
    }
    batch(trunks, new T.BoxGeometry());
    batch(trees, new T.ConeGeometry(1, 1, 6));
    batch(boulders, new T.DodecahedronGeometry(1));
    batch(foam, new T.BoxGeometry(), true);
    style(mode, decor);
  }
  function style(value, details) {
    mode = value;
    decor = details;
    if (!ground) return;
    ground.material.wireframe = mode === 'mesh';
    ground.material.clippingPlanes = mode === 'mesh' ? [] : [waterline];
    ground.material.needsUpdate = true;
    grid.visible = mode !== 'mesh';
    cover.visible = details && mode === 'land';
    for (const item of land.children)
      if (item.geometry?.type === 'BoxGeometry') item.visible = mode === 'land';
    renderer.shadowMap.needsUpdate = true;
    render();
  }
  function reset(top = false) {
    zoom = 1;
    angle = top ? 0 : 0.59;
    tilt = top ? Math.PI / 2 - 0.001 : 0.65;
    if (top) zoom = 1.28;
    render();
  }
  let point = null;
  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    point = { x: e.clientX, y: e.clientY, id: e.pointerId };
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!point || e.pointerId !== point.id) return;
    angle -= (e.clientX - point.x) * 0.009;
    tilt = clamp(tilt + (e.clientY - point.y) * 0.007, 0.14, 1.57);
    point.x = e.clientX;
    point.y = e.clientY;
    render();
  });
  canvas.addEventListener('lostpointercapture', () => (point = null));
  function scale(f) {
    zoom = clamp(zoom * f, 0.53, 2.4);
    render();
  }
  canvas.addEventListener('keydown', (e) => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
    e.preventDefault();
    angle += (+(e.key === 'ArrowRight') - (e.key === 'ArrowLeft')) * 0.12;
    tilt = clamp(tilt + (+(e.key === 'ArrowUp') - (e.key === 'ArrowDown')) * 0.09, 0.14, 1.57);
    render();
  });
  new ResizeObserver(resize).observe(canvas);
  return { build, style, render, scale, reset };
}
