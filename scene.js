import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { geoPath, geoEquirectangular, geoInterpolate } from "d3-geo";
import { feature } from "topojson-client";
import land from "world-atlas/land-50m.json";
import { catalog, ports } from "./game";
let parts = [];
const white = "#fffdf4",
  dark = "#102e43",
  teak = "#dfab72";
function add(g, c, x, y, z, a = 0, r = 0) {
  if (g.index) g = g.toNonIndexed();
  g.deleteAttribute("uv");
  g.rotateZ(r);
  g.rotateY(a);
  g.translate(x, y, z);
  g.computeVertexNormals();
  const col = new T.Color(c),
    arr = [];
  for (let i = 0; i < g.attributes.position.count; i++)
    arr.push(col.r, col.g, col.b);
  g.setAttribute("color", new T.Float32BufferAttribute(arr, 3));
  parts.push(g);
}
function box(x, y, z, w, h, d, c, a, r) {
  add(new T.BoxGeometry(w, h, d), c, x, y, z, a, r);
}
function rock(x, y, z, w, h, d, c) {
  add(new T.DodecahedronGeometry(1).scale(w, h, d), c, x, y, z, x);
}
function rod(x, y, z, h, r, c, angle = 0) {
  add(new T.CylinderGeometry(r * 0.8, r, h, 8), c, x, y, z, 0, angle);
}
function finish() {
  const m = new T.Mesh(
    mergeGeometries(parts),
    new T.MeshStandardMaterial({
      vertexColors: true,
      flatShading: true,
      roughness: 0.78,
      side: T.DoubleSide,
    }),
  );
  parts = [];
  return m;
}
function yacht(b) {
  const d = catalog[b.id],
    k = d.type,
    sail = k === "Sailing" || k === "Catamaran",
    levels = sail || k === "Sport" ? 1 : d.length > 39 ? 3 : 2;
  const paint = b.color || white;
  const trim = [
    "#102e43",
    "#22566c",
    "#d34930",
    "#07314d",
    "#207a72",
    "#364160",
  ][b.id % 6];
  function layer(x, y, l, h, w, c, point = 0, taper = 0.96) {
    const ring = (l, w) => [
      [-l, -w * 0.86],
      [-l * 0.93, -w],
      [l * 0.32, -w],
      [l * 0.7, -w * 0.82],
      [l, -w * (1 - point) * 0.65],
      [l, w * (1 - point) * 0.65],
      [l * 0.7, w * 0.82],
      [l * 0.32, w],
      [-l * 0.93, w],
      [-l, w * 0.86],
    ];
    const bot = ring(l, w),
      top = ring(l * taper, w * taper),
      v = [];
    for (let i = 0; i < 10; i++) {
      const j = (i + 1) % 10,
        A = [bot[i][0], 0, bot[i][1]],
        B = [bot[j][0], 0, bot[j][1]],
        C = [top[i][0], h, top[i][1]],
        D = [top[j][0], h, top[j][1]];
      v.push(...A, ...C, ...B, ...C, ...D, ...B, 0, h, 0, ...C, ...D);
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(v, 3));
    add(g, c, x, y, 0);
  }
  layer(0, -0.2, 4.62, 0.42, 1.08, trim, 1, 1.05);
  layer(0, 0.21, 4.86, 0.94, 1.14, paint, 1, 1.066);
  layer(0, 1.15, 5.18, 0.07, 1.22, white, 1, 1);
  layer(0, 1.22, 5.03, 0.025, 1.14, teak, 1, 1);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 6; i++)
      box(-3.85 + i * 0.83, 0.75, 1.19 * s, 0.66, 0.22, 0.04, dark);
    for (let i = 0; i < 10; i++)
      rod(-4.7 + i * 0.68, 1.42, s * 1.16, 0.39, 0.018, white);
    box(-1.64, 1.62, 1.16 * s, 6.22, 0.035, 0.035, white);
    box(3.45, 1.62, 0.58 * s, 3.25, 0.035, 0.035, white, s * 0.36);
    for (let i = 1; i <= 4; i++)
      rod(1.45 + i * 0.74, 1.42, (1.16 - i * 0.272) * s, 0.38, 0.018, white);
  }
  box(-5.18, 0.31, 0, 1, 0.14, 2.03, teak);
  for (let i = 0; i < 5; i++)
    box(-5.09 + i * 0.16, 0.46 + i * 0.16, 0, 0.24, 0.17, 1.4, white);
  for (let i = 0; i < levels; i++) {
    const x = -0.55 - i * 0.34,
      y = 1.24 + i * 0.98,
      l = 2.95 - i * 0.76 + (b.id % 4) * 0.09;
    layer(x, y, l, 0.27, 1.08 - i * 0.09, white);
    layer(x, y + 0.27, l * 0.97, 0.59, 1.04 - i * 0.09, trim, 0.18, 0.84);
    layer(x - 0.39, y + 0.86, l + 0.18, 0.13, 1.08 - i * 0.09, white);
    for (const s of [-1, 1])
      for (let j = 0; j < 4; j++)
        box(
          x - l * 0.77 + j * l * 0.34,
          y + 0.55,
          s * (0.963 - i * 0.084),
          0.085,
          0.63,
          0.085,
          white,
          0,
          -0.22,
        );
  }
  const y = 1.24 + levels * 0.98;
  box(-1.55, y + 0.05, 0, 1.95, 0.08, 1.4, teak);
  for (const s of [-1, 1]) {
    box(3.04, 1.35, s * 0.37, 1.4, 0.19, 0.64, white);
    box(2.49, 1.49, s * 0.37, 0.31, 0.16, 0.64, "#38bfcd");
    box(-1.8, y + 0.5, 0.66 * s, 0.13, 1.13, 0.12, white, 0, 0.32);
    rock(-1.78, y + 1.31, 0.45 * s, 0.23, 0.24, 0.23, white);
  }
  box(-1.53, y + 1, 0, 2.21, 0.12, 1.77, white);
  rod(-1.66, y + 1.65, 0, 1.4, 0.05, dark);
  box(-1.66, y + 1.78, 0, 0.16, 0.08, 0.97, white);
  rod(-4.98, 1.82, 0, 1.35, 0.033, white);
  box(-5.33, 2.22, 0, 0.7, 0.39, 0.04, "#fa5546");
  if (sail) {
    rod(0, 6, 0, 10, 0.055, dark);
    for (const sign of [-1, 1]) {
      const g = new T.BufferGeometry();
      g.setAttribute(
        "position",
        new T.Float32BufferAttribute(
          [0, 10, 0, sign * 4, 2.5, 0, sign * 0.22, 2.5, 0.35],
          3,
        ),
      );
      add(g, sign === 1 ? white : "#ffc969", 0, 0, 0);
    }
  }
  if (d.length > 39) {
    box(2.97, 1.51, 0, 1.85, 0.1, 1.32, "#40ced6");
    box(-4.32, 1.42, 0, 1.25, 0.23, 1.7, white);
  }
  if (b.end)
    for (let i = 0; i < 80; i++) {
      const x = Math.random() * 10;
      box(
        -5 - x,
        0.18,
        (i % 2 ? 1 : -1) * (1 + x * 0.28 + Math.random() * 0.5),
        Math.random() * 1.2,
        0.03,
        0.08,
        "#d7fffb",
      );
    }
  const model = finish();
  model.scale.set(
    1,
    k === "Sport" ? 0.7 : d.length > 40 ? 0.88 : 1,
    0.82 + (b.id % 5) * 0.07,
  );
  return model;
}
function harbor(seed) {
  let n = seed + 23;
  const r = () => (n = (n * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 38; i++) {
    const x = r() * 190 - 95;
    rock(
      x,
      -3,
      -69 - r() * 22,
      13 + r() * 24,
      10 + r() * 24,
      16,
      r() < 0.5 ? "#7ba3ba" : "#92b5cc",
    );
  }
  for (let i = 0; i < 45; i++) {
    const x = r() * 125 - 62;
    rock(
      x,
      -3,
      -44 - r() * 10,
      7 + r() * 12,
      7 + r() * 14,
      10,
      r() < 0.5 ? "#568f80" : "#79a67f",
    );
  }
  for (let j = 0; j < 4; j++) {
    const z = -19 - j * 5;
    box(0, j * 0.85 - 1, z - 2, 120, 2.6, 5, "#d7c8aa");
    for (let i = -10; i < 11; i++) {
      const x = i * 3.15 + r(),
        h = 1.3 + r() * 4 + j * r() * 2 + (seed === 4 ? 5 : 0),
        w = 1.6 + r() * 1.4,
        y = j * 0.85 + 0.3;
      box(
        x,
        y + h / 2,
        z,
        w,
        h,
        2,
        ["#ffc898", "#fff0cf", "#ffe0b9", "#f5a983", "#fff8e7"][
          Math.floor(r() * 5)
        ],
      );
      if (r() < 0.68)
        add(
          new T.CylinderGeometry(0.28, 1, 0.72, 4)
            .rotateY(0.785)
            .scale(w * 0.8, 1, 1.55),
          "#da7350",
          x,
          y + h + 0.35,
          z,
        );
      else box(x, y + h, z, w + 0.15, 0.19, 2.16, white);
      for (let f = 0.53; f < h; f += 0.83) {
        for (let l = -1; l <= 1; l++)
          box(x + l * w * 0.28, y + f, z + 1.01, 0.27, 0.43, 0.06, "#577789");
        if (h > 4) box(x, y + f - 0.25, z + 1.1, w, 0.095, 0.35, white);
      }
      for (let t = 0; t < 2; t++) {
        const tx = x - 1 + r() * 2,
          tz = z + 1.65;
        rod(tx, y + 0.7, tz, 1.7, 0.078, teak);
        rock(
          tx,
          y + 1.69,
          tz,
          0.33 + r() * 0.6,
          0.7 + r(),
          0.5,
          r() < 0.5 ? "#318468" : "#699d48",
        );
      }
    }
  }
  for (let i = -8; i <= 8; i++) {
    const x = i * 5.6,
      z = -14 - r() * 2;
    box(x, 0.36, z, 3.9, 0.64, 1.19, white);
    box(x, 0.84, z, 2.3, 0.47, 1, dark);
    box(x, 1.15, z, 2.58, 0.14, 1.1, white);
    rod(x, 3, z, 4 + r() * 4, 0.039, white);
  }
  for (let i = 0; i < 26; i++)
    rock(
      r() * 170 - 85,
      13 + r() * 12,
      -65,
      4 + r() * 7,
      1 + r() * 2,
      3,
      white,
    );
  return finish();
}
function globe() {
  const canvas = document.createElement("canvas");
  canvas.width = 2048;
  canvas.height = 1024;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#197eaa";
  ctx.fillRect(0, 0, 2048, 1024);
  ctx.fillStyle = "#89c79c";
  ctx.beginPath();
  geoPath(
    geoEquirectangular()
      .scale(1024 / Math.PI)
      .translate([1024, 512]),
    ctx,
  )(feature(land, land.objects.land));
  ctx.fill();
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  return new T.Mesh(
    new T.SphereGeometry(6, 96, 64),
    new T.MeshBasicMaterial({ map }),
  );
}
export function render(el, b, world, point, markers, controls) {
  const renderer = new T.WebGLRenderer({ antialias: false, alpha: true });
  el.replaceChildren(renderer.domElement);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(38, 1, 0.1, 250);
  const sun = new T.DirectionalLight("#fff3d8", 2.25);
  sun.position.set(-12, 19, 6);
  scene.add(sun, new T.HemisphereLight("#ffffff", "#9ed1ea", 1.95));
  let boat, water, earth;
  if (world) {
    earth = globe();
    scene.add(earth);
    if (b.path) {
      const points = [];
      for (let i = 1; i < b.path.length; i++) {
        const interp = geoInterpolate(b.path[i - 1], b.path[i]);
        for (let j = 0; j <= 32; j++) {
          const [lon, lat] = interp(j / 32).map((v) => (v * Math.PI) / 180);
          points.push(
            new T.Vector3().setFromSphericalCoords(
              6.025,
              Math.PI / 2 - lat,
              lon,
            ),
          );
        }
      }
      scene.add(
        new T.Line(
          new T.BufferGeometry().setFromPoints(points),
          new T.LineBasicMaterial({ color: 0xfff590 }),
        ),
      );
    }
  } else {
    scene.fog = new T.FogExp2("#caebff", 0.011);
    boat = yacht(b);
    scene.add(boat);
    if (!b.end) {
      const coast = harbor(Object.keys(ports).indexOf(b.to));
      coast.scale.set(1.35, 0.76, 1.6);
      scene.add(coast);
    }
    const shadow = new T.Mesh(
      new T.CircleGeometry(1, 32).rotateX(-Math.PI / 2).scale(5.8, 1, 1.85),
      new T.MeshBasicMaterial({
        color: 0x00566d,
        transparent: true,
        opacity: 0.43,
      }),
    );
    shadow.position.set(0.12, 0.15, -0.18);
    shadow.rotation.y = -0.51;
    scene.add(shadow);
    const g = new T.PlaneGeometry(180, 160, 112, 108).rotateX(-Math.PI / 2),
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      p.setY(i, Math.random() * 0.132);
      p.setX(i, p.getX(i) + Math.random() * 0.72);
    }
    const flat = g.toNonIndexed();
    flat.computeVertexNormals();
    const colors = [];
    for (let i = 0; i < flat.attributes.position.count; i += 3) {
      const c = new T.Color("#009abe").lerp(
        new T.Color("#40ebdf"),
        Math.random() * 0.35 +
          Math.max(0, -flat.attributes.position.getZ(i) / 32),
      );
      for (let j = 0; j < 3; j++) colors.push(c.r, c.g, c.b);
    }
    flat.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    water = new T.Mesh(
      flat,
      new T.MeshPhongMaterial({
        vertexColors: true,
        flatShading: true,
        shininess: 55,
        specular: 0x83caca,
      }),
    );
    scene.add(water);
    for (let i = 0; i < 300; i++)
      box(
        Math.random() * 72 - 36,
        0.133,
        Math.random() * 32 - 17,
        0.05 + Math.random() * 0.36,
        0.01,
        0.044,
        "#9ffaff",
      );
    scene.add(finish());
  }
  let yaw = world ? (point[0] * Math.PI) / 180 : 0,
    pitch = world ? (point[1] * Math.PI) / 180 : 0.165,
    zoom = 1,
    spin = false,
    drag,
    frame;
  controls.current = {
    zoom: (f) => (zoom = T.MathUtils.clamp(zoom * f, world ? 0.18 : 0.55, 2)),
    reset: () => {
      yaw = world ? (point[0] * Math.PI) / 180 : 0;
      pitch = world ? (point[1] * Math.PI) / 180 : 0.165;
      zoom = 1;
      spin = false;
    },
    spin: () => (spin = !spin),
  };
  el.onpointerdown = (e) => {
    drag = e;
    el.setPointerCapture(e.pointerId);
    spin = false;
  };
  el.onpointermove = (e) => {
    if (drag) {
      yaw -= (e.clientX - drag.clientX) * 0.006;
      pitch = T.MathUtils.clamp(
        pitch + (e.clientY - drag.clientY) * 0.005,
        world ? -1.51 : 0.08,
        1.51,
      );
      drag = e;
    }
  };
  el.onpointerup = el.onpointercancel = () => (drag = null);
  el.onwheel = (e) => controls.current.zoom(Math.exp(e.deltaY * 0.001));
  const vec = new T.Vector3();
  const gl = renderer.getContext(),
    ext = gl.getExtension("WEBGL_debug_renderer_info");
  const slow =
    ext &&
    /swiftshader|llvmpipe/i.test(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL));
  if (slow) renderer.setPixelRatio(0.9);
  let last = -1000;
  function draw(t) {
    if (t - last < (slow && !drag && !spin ? 1500 : 33)) {
      frame = requestAnimationFrame(draw);
      return;
    }
    last = t;
    const w = el.clientWidth,
      h = el.clientHeight;
    if (
      renderer.domElement.style.width !== w + "px" ||
      renderer.domElement.style.height !== h + "px" ||
      !frame
    ) {
      renderer.setSize(w, h);
      cam.aspect = w / h;
      cam.updateProjectionMatrix();
    }
    if (spin) yaw += 0.002;
    const d = Math.max(
      world ? 7 : 0,
      (world ? 21 : 20) * zoom * Math.max(1, 1.09 / cam.aspect),
    );
    const center = world ? 0 : 1.8;
    const solar = Date.now() / 3600000 + point[0] / 15;
    const night = world ? 0 : Math.max(0, Math.cos((solar * Math.PI) / 12));
    el.style.filter = night
      ? "brightness(" +
        (1 - night * 0.45) +
        ") hue-rotate(" +
        night * 24 +
        "deg)"
      : "none";
    el.style.background = night
      ? "linear-gradient(#28477f, #d597a3 35%,#347da0)"
      : "none";
    sun.intensity = 2.25 - night * 1.65;
    const panel = el.parentNode.querySelector("aside");
    const offset = world
      ? 0
      : w >= 880
        ? panel
          ? Math.min(170, w * 0.16)
          : w < 1180
            ? -w * 0.065
            : 0
        : 0;
    cam.setViewOffset(w, h, offset, panel && w < 880 ? h * 0.15 : 0, w, h);
    cam.position.set(
      Math.sin(yaw) * Math.cos(pitch) * d,
      center + Math.sin(pitch) * d,
      Math.cos(yaw) * Math.cos(pitch) * d,
    );
    cam.lookAt(0, center, 0);
    if (boat) {
      boat.rotation.y = -0.51;
      boat.position.y = 0.09 + Math.sin(t * 0.0013) * 0.05;
      boat.rotation.z = 0.009 * Math.sin(t * 0.001);
      water.position.y = 0.024 * Math.sin(t * 0.001);
    }
    renderer.render(scene, cam);
    const labels = [];
    if (world)
      for (const m of [...markers.current.children].sort(
        (a, b) => Number(b.dataset.priority) - Number(a.dataset.priority),
      )) {
        const [lon, lat] = m.dataset.pos
          .split(",")
          .map((x) => (Number(x) * Math.PI) / 180);
        vec.setFromSphericalCoords(6.04, Math.PI / 2 - lat, lon);
        m.hidden = vec.dot(cam.position) < 36;
        if (m.hidden) continue;
        vec.project(cam);
        const x = ((vec.x + 1) * w) / 2,
          y = ((1 - vec.y) * h) / 2;
        const vessel = m.dataset.priority !== "0",
          cy = y + (vessel ? 18 : -16);
        const overlaps = labels.some(
          ([a, b]) => Math.abs(a - x) < 116 && Math.abs(b - cy) < 34,
        );
        if (overlaps && vessel) {
          m.hidden = true;
          continue;
        }
        m.classList.toggle("dot", overlaps || x < 48 || x > w - 48);
        if (!overlaps) labels.push([x, cy]);
        m.style.left = x + "px";
        m.style.top = y + "px";
      }
    frame = requestAnimationFrame(draw);
  }
  draw(0);
  return () => {
    cancelAnimationFrame(frame);
    scene.traverse((m) => {
      m.geometry?.dispose();
      m.material?.map?.dispose();
      m.material?.dispose();
    });
    renderer.dispose();
    renderer.forceContextLoss();
    el.replaceChildren();
  };
}
