import { contactPass } from "./residence-depth.js";
import { residence } from "./residence.js";
import * as T from "three";
import { createOutline } from "./table-outline.js";
import { hall } from "./table-hall.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";

const manager = new T.LoadingManager();
manager.setURLModifier((src) => {
  if (!src.startsWith("blob:") && !src.startsWith("data:"))
    throw Error("Arquivo externo");
  return src;
});
const loader = new GLTFLoader(manager);
const cache = new Map();
function model(file) {
  if (!cache.has(file))
    cache.set(
      file,
      file
        .arrayBuffer()
        .then((data) => loader.parseAsync(data, ""))
        .then(({ scene }) => {
          const box = new T.Box3().setFromObject(scene);
          const size = box.getSize(new T.Vector3()),
            center = box.getCenter(new T.Vector3());
          if (!Number.isFinite(size.length()) || !size.length())
            throw Error("Modelo vazio");
          scene.position.sub(new T.Vector3(center.x, box.min.y, center.z));
          const group = new T.Group();
          group.add(scene);
          group.scale.setScalar(1 / Math.max(size.x, size.z, size.y * 0.65));
          return group;
        }),
    );
  return cache.get(file);
}
function lights(scene) {
  scene.add(new T.HemisphereLight(0xf4f6ff, 0xb6a287, 1.7));
  const key = new T.DirectionalLight(0xffedce, 2.3);
  key.position.set(-6, 12, 5);
  scene.add(key);
  const edge = new T.DirectionalLight(0xaccaff, 1.4);
  edge.position.set(8, 4, -7);
  scene.add(edge);
}
export function releaseFiles(files) {
  for (const [file, promise] of cache)
    if (!files.has(file)) {
      cache.delete(file);
      promise
        .then((g) =>
          g.traverse((obj) => {
            obj.geometry?.dispose();
            for (const mat of [obj.material].flat())
              if (mat) {
                for (const tex of Object.values(mat))
                  if (tex?.isTexture) tex.dispose();
                mat.dispose();
              }
          }),
        )
        .catch(() => {});
    }
}

export function createVolume(view, url, notify, travel, actions) {
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio));
  const canvas = renderer.domElement;
  const outline = createOutline(renderer);
  const contacts = contactPass(renderer);
  const building = residence(() => invalidate(), actions, (pt, a, spot) => {
    eye.set(pt.x, 1.68, pt.z);
    heading = a;
    pitch = -0.045;
    actions.followStairs?.(800 + spot.x * 100, 450 + spot.z * 900 / depth);
    updateWalk();
  }, notify);
  let atmosphere = 0,
    actors = [],
    lastTime = 0;
  let selected = -1,
    hovered = -1;
  canvas.id = "volume";
  canvas.hidden = true;
  view.prepend(canvas);
  const scene = new T.Scene();
  lights(scene);
  let inHall = false,
    heading = 0,
    pitch = -0.18;
  let start;
  const eye = new T.Vector3();
  let flying = false;
  function resetWalk() {
    heading = inHall ? 0.58 : (start?.heading ?? 0);
    pitch = inHall ? -0.255 : start?.room ? -0.045 : -0.19;
    eye.set(
      inHall
        ? -1.66
        : start
          ? (start[0] - 800) / 100 + (start.offsetX || 0)
          : 0,
      inHall ? 1.92 : 1.68,
      inHall
        ? 1.58
        : (start?.offsetZ ?? 3.2) +
            (start ? ((start[1] - 450) * depth) / 900 : 0),
    );
    start = null;
  }
  function updateWalk() {
    camera.position.copy(eye);
    camera.rotation.set(pitch, -heading, 0, "YXZ");
    camera.updateMatrixWorld();

    invalidate();
  }
  const world = new T.Group();
  scene.add(world);
  const ray = new T.Raycaster(),
    floor = new T.Plane(new T.Vector3(0, 1, 0), 0);
  const ground = new T.Group();
  scene.add(ground);
  const groundBase = mesh(
    ground,
    new T.PlaneGeometry(1, 1),
    new T.MeshBasicMaterial({ color: 0x283045 }),
    -0.009,
  );
  groundBase.rotation.x = -Math.PI / 2;
  const grid = new T.GridHelper(256, 512, 0x9da5b7, 0x9da5b7);
  grid.material.transparent = true;
  grid.material.opacity = 0.38;
  grid.material.depthWrite = false;
  grid.renderOrder = -2;
  grid.position.y = 0.006;
  ground.add(grid);
  let camera,
    depth = 9,
    pieces = [],
    overlay,
    frame;
  const shade = document.createElement("canvas");
  shade.width = shade.height = 128;
  const brush = shade.getContext("2d"),
    radial = brush.createRadialGradient(64, 64, 0, 64, 64, 64);
  radial.addColorStop(0, "#03030bcc");
  radial.addColorStop(0.55, "#03030b66");
  radial.addColorStop(1, "#03030b00");
  brush.fillStyle = radial;
  brush.fillRect(0, 0, 128, 128);
  const invalidate = () => {
    if (frame || canvas.hidden) return;
    frame = requestAnimationFrame((now) => {
      frame = null;
      if (!canvas.hidden) {
        const span = camera.isOrthographicCamera
          ? Math.max(camera.right, camera.top) / camera.zoom
          : 120;
        groundBase.scale.setScalar(Math.max(512, span * 5));
        ground.position.set(
          Math.round(camera.position.x),
          0,
          Math.round(camera.position.z - camera.position.y / Math.tan(0.85)),
        );
        const animate =
          building.active && building.draw(camera, actors, atmosphere, now, flying ? null : eye.y);
        if(building.active && camera.isPerspectiveCamera) contacts.render(scene,camera);
        else renderer.render(scene, camera);
        if (animate) {
          clearTimeout(lastTime);
          lastTime = setTimeout(invalidate, 60);
        }
        outline(scene, camera, pieces, selected, hovered);
      }
    });
  };
  function resize(mode, aspect, zoom, dx, dy, hallEnabled) {
    const space = mode === "space";
    const reset =
      !camera?.isPerspectiveCamera ||
      inHall !== hallEnabled ||
      depth !== 16 / aspect;
    inHall = space && hallEnabled;
    depth = 16 / aspect;
    const width = view.clientWidth,
      height = view.clientHeight,
      r = width / height;
    if (
      canvas.width !== Math.floor(width * renderer.getPixelRatio()) ||
      canvas.height !== Math.floor(height * renderer.getPixelRatio())
    )
      renderer.setSize(width, height, false);
    if (space) {
      if (reset || start) resetWalk();
      scene.fog ??= new T.FogExp2(0x52434a, 0.047);
      camera = new T.PerspectiveCamera(55, r, 0.025, 120);
      camera.zoom = zoom;
      camera.setViewOffset(width, height, -dx, -dy, width, height);
      camera.updateProjectionMatrix();
      updateWalk();
      return;
    }
    const span = Math.max(16 / r, depth);
    scene.fog = null;
    camera = new T.OrthographicCamera(
      (-span * r) / 2,
      (span * r) / 2,
      span / 2,
      -span / 2,
      0.01,
      500,
    );
    camera.position.setFromSphericalCoords(
      Math.max(40, span * 2),
      Math.PI / 2 - 0.85,
      0,
    );
    camera.lookAt(0, 0, 0);
    camera.zoom = zoom * 0.9;
    const unit = span / (height * camera.zoom);
    camera.position.x -= dx * unit;
    camera.position.z -= (dy * unit) / Math.sin(0.85);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();

    invalidate();
  }
  function cast(e) {
    const rect = canvas.getBoundingClientRect();
    ray.setFromCamera(
      {
        x: ((e.clientX - rect.left) / rect.width) * 2 - 1,
        y: 1 - ((e.clientY - rect.top) / rect.height) * 2,
      },
      camera,
    );
  }
  function point(e) {
    cast(e);
    const pos =
      ray.ray.intersectPlane(floor, new T.Vector3()) ||
      ray.ray.at(200, new T.Vector3());
    return [800 + pos.x * 100, 450 + (pos.z * 900) / depth];
  }
  // Anchor the drag to the projected feet, even if the grab starts above the horizon.
  function footOffset(i, e) {
    const rect = canvas.getBoundingClientRect();
    const feet = pieces[i].position.clone();
    feet.y = 0;
    feet.project(camera);
    return {
      x: rect.left + ((feet.x + 1) * rect.width) / 2 - e.clientX,
      y: rect.top + ((1 - feet.y) * rect.height) / 2 - e.clientY,
    };
  }
  function pick(e, maps) {
    cast(e);
    const targets = pieces.filter(
      (g) => (g.userData.map || g.userData.room) === maps,
    );
    for (const hit of ray.intersectObjects(targets, true)) {
      let node = hit.object;
      while (node && !node.userData.tablePiece) node = node.parent;
      if (!node || (node.userData.map || node.userData.room) !== maps) continue;

      return pieces.indexOf(node);
    }
  }
  function mesh(parent, geometry, material, y = 0) {
    const obj = new T.Mesh(geometry, material);
    obj.position.y = y;
    parent.add(obj);
    return obj;
  }
  function texture(file) {
    const tex = new T.TextureLoader().load(
      url(file),
      invalidate,
      undefined,
      () => notify("Não foi possível carregar a imagem."),
    );
    tex.colorSpace = T.SRGBColorSpace;
    tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    return tex;
  }
  function cleanup(retainFloor = false) {
    for (const group of pieces)
      if (group.userData.model) group.remove(group.userData.model);
    world.traverse((o) => {
      o.geometry?.dispose();
      o.material?.map?.dispose();
      o.material?.dispose();
    });
    actions?.show([]);
    if (!retainFloor) contacts.release();
    building.reset(retainFloor);
    actors = [];
    clearTimeout(lastTime);
    hovered = -1;
    world.clear();
    pieces = [];
    overlay = null;
  }
  function hide() {
    canvas.hidden = true;
    camera = null;
    cleanup();
  }
  function draw(state, walls = [], preview) {
    if (!overlay) return;
    grid.visible = state.grid;
    for (const o of [...overlay.children]) {
      o.geometry.dispose();
      o.material.dispose();
    }
    overlay.clear();
    function strokes(lines, color, width, y) {
      const vertices = [];
      for (const points of lines)
        for (let i = 1; i < points.length; i++) {
          const a = (points[i - 1][0] - 800) / 100,
            b = ((points[i - 1][1] - 450) * depth) / 900;
          const c = (points[i][0] - 800) / 100,
            d = ((points[i][1] - 450) * depth) / 900;
          const size = Math.hypot(c - a, d - b);
          if (!size) continue;
          const x = (width * (b - d)) / size,
            z = (width * (c - a)) / size;
          vertices.push(
            a + x,
            y,
            b + z,
            a - x,
            y,
            b - z,
            c + x,
            y,
            d + z,
            c + x,
            y,
            d + z,
            a - x,
            y,
            b - z,
            c - x,
            y,
            d - z,
          );
        }
      if (vertices.length) {
        const geometry = new T.BufferGeometry();
        geometry.setAttribute(
          "position",
          new T.Float32BufferAttribute(vertices, 3),
        );
        mesh(
          overlay,
          geometry,
          new T.MeshBasicMaterial({ color, side: T.DoubleSide }),
        );
      }
    }
    strokes(
      preview ? [...state.lines, preview] : state.lines,
      0xffcf75,
      0.025,
      0.009,
    );
    strokes(walls, 0xff6579, 0.035, 0.011);
    invalidate();
  }
  // The piece owns both angles. Camera transforms must never rewrite its pose.
  function position(i, p) {
    const g = pieces[i];
    if (!g) return;
    g.position.set((p.x - 800) / 100, 0.012, ((p.y - 450) * depth) / 900);
    g.scale.setScalar(p.size * 0.16);
    const yaw = -T.MathUtils.degToRad(p.rotation || 0);
    const pitch = T.MathUtils.degToRad(p.pitch || 0);
    const { face, height, model } = g.userData;
    if (g.userData.map) {
      g.position.y = 0.003;
      face.rotation.set(-Math.PI / 2, yaw, 0, "YXZ");
    } else if (face) {
      face.rotation.set(pitch, yaw, 0, "YXZ");
      const offset = p.slot !== undefined ? 0.483 : 0.5;
      face.position.set(
        0,

        Math.abs(Math.cos(pitch)) * height * offset + 0.003,
        0,
      );
    } else if (model) {
      model.rotation.set(pitch, yaw, 0, "YXZ");
      model.position.y = 0;
      g.updateWorldMatrix(true, true);
      const bounds = new T.Box3().setFromObject(model);
      model.position.y = (g.position.y - bounds.min.y) / g.scale.y;
    }
    invalidate();
  }
  function highlight(i) {
    selected = i;
    invalidate();
  }
  function build(state) {
    cleanup(state.pieces.some((p) => p.assetId === "school-1F" && !p.custom));
    canvas.hidden = false;
    if (inHall) hall(world);
    overlay = new T.Group();
    world.add(overlay);
    state.pieces.forEach((p, i) => {
      const g = new T.Group();
      world.add(g);
      pieces.push(g);
      if (p.kind === "actor" || p.kind === "token") actors.push(g.position);
      g.userData.tablePiece = true;
      g.userData.map = p.kind === "map";
      g.userData.room = !!p.room;
      if (p.kind === "model") {
        if (!p.room) {
          const shadow = mesh(
            g,
            new T.PlaneGeometry(1.65, 1.18),
            new T.MeshBasicMaterial({
              map: new T.CanvasTexture(shade),
              transparent: true,
              depthWrite: false,
            }),
            0.002,
          );
          shadow.rotation.x = -Math.PI / 2;
          shadow.position.x = 0.1;
          shadow.raycast = () => {};
        }
        model(p.file)
          .then((original) => {
            if (!g.parent) return;
            const obj = clone(original);
            if (p.assetId === "school-1F" && !p.custom)
              building.install(obj, p);
            g.add(obj);
            g.userData.model = obj;
            position(i, p);
          })
          .catch(() => notify("Não foi possível ler o modelo."));
      } else {
        const token = p.kind === "token",
          height = token ? 1 : 1 / p.aspect;
        const face = mesh(
          g,
          token
            ? new T.CircleGeometry(0.5, 64)
            : new T.PlaneGeometry(1, height),
          new T.MeshBasicMaterial({
            map: texture(p.file),
            side: T.DoubleSide,
            transparent: true,
            alphaTest: 0.12,
          }),
          height / 2 + 0.08,
        );
        if (p.kind === "actor") {
          if (p.slot !== undefined) {
            const tex = face.material.map;
            tex.repeat.set(0.25, 1);
            tex.offset.x = p.slot * 0.25;
          }
          face.material.color.set(0xe5d8ce);
        }
        if (g.userData.map) {
          face.position.y = 0;
          face.renderOrder = -4 - 1 / (i + 1);
          face.material.depthWrite = false;
        }
        g.userData.face = face;
        g.userData.height = height;
        if (token) {
          const map = face.material.map;
          map.repeat.set(Math.min(1, 1 / p.aspect), Math.min(1, p.aspect));
          map.offset.set((1 - map.repeat.x) / 2, (1 - map.repeat.y) / 2);
          mesh(
            face,
            new T.TorusGeometry(0.51, 0.027, 8, 56),
            new T.MeshStandardMaterial({ color: 0xf7c572, metalness: 0.35 }),
          );
        }
      }
      position(i, p);
    });
    invalidate();
  }
  async function preview(file) {
    const s = new T.Scene();
    lights(s);
    const obj = clone(await model(file));
    s.add(obj);
    const c = new T.OrthographicCamera(-0.87, 0.87, 0.87, -0.87, 0.01, 12);
    c.position.set(2, 2.5, 3);
    c.lookAt(0, 0.52, 0);
    const size = renderer.getSize(new T.Vector2());
    renderer.setSize(384, 384, false);
    renderer.render(s, c);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve));
    renderer.setSize(size.x, size.y, false);
    invalidate();
    if (!blob) throw Error();
    return blob;
  }
  return {
    build,
    invalidate,
    setLevel(value) {
      atmosphere = value;
      invalidate();
    },
    resize,
    point,
    startAt(center) {
      start = center;
    },
    enterRoom(piece) {
      const [x, z, heading] = piece.spawn || [0, 0, 0];
      const a = T.MathUtils.degToRad(piece.rotation || 0),
        scale = piece.size / (piece.defaultSize || piece.size);
      start = {
        0: piece.x,
        1: piece.y,
        room: true,
        heading: heading + a,
        offsetX: (x * Math.cos(a) - z * Math.sin(a)) * scale,
        offsetZ: (z * Math.cos(a) + x * Math.sin(a)) * scale,
      };
    },
    placement() {
      // Put new pieces within reach even if the camera looks above the horizon.
      const distance = Math.min(3.2, eye.y / Math.max(0.01, -Math.tan(pitch)));
      return [
        800 + (eye.x + Math.sin(heading) * distance) * 100,
        450 + ((eye.z - Math.cos(heading) * distance) * 900) / depth,
      ];
    },
    pointerAt(e){
      if(!camera)return null;
      cast(e);
      const hit=ray.intersectObjects(pieces,true).find(h=>h.object.visible);
      const v=hit?.point || ray.ray.intersectPlane(floor,new T.Vector3());
      if(!v || v.distanceTo(ray.ray.origin)>camera.far)return null;
      return [800+v.x*100,450+v.z*900/depth,v.y];
    },
    projectPointer([x,y,z]){
      if(!camera)return null;
      const p=new T.Vector3((x-800)/100,z,(y-450)*depth/900).project(camera)
      if(!(Math.abs(p.z)<=1))return null;
      return [(1+p.x)*canvas.clientWidth/2,(1-p.y)*canvas.clientHeight/2]
    },
    footOffset,
    pick,
    draw,
    hide,
    position,
    highlight,
    hover(i) {
      if (hovered !== i) {
        hovered = i;
        invalidate();
      }
    },
    preview,
    resumeWalk() {
      if (flying) eye.y -= building.walkHeight(eye);
      flying = false;
      eye.y = T.MathUtils.clamp(eye.y, 0.42, 3.1);
      if (inHall) {
        eye.x = T.MathUtils.clamp(eye.x, -7.65, 7.65);
        eye.z = T.MathUtils.clamp(eye.z, -1.4, 1.62);
      }
      if (camera?.isPerspectiveCamera) updateWalk();
    },
    move(side, forward, vertical, dt, fast = false, fly = false) {
      if (!camera?.isPerspectiveCamera) return;
      const speed =
        (dt * (fast ? 5.3 : 2.65)) / Math.max(1, Math.hypot(side, forward));
      const destX =
        eye.x +
        (Math.cos(heading) * side + Math.sin(heading) * forward) * speed;
      const destZ =
        eye.z +
        (Math.sin(heading) * side - Math.cos(heading) * forward) * speed;
      if (fly && !flying) eye.y = camera.position.y;
      flying = fly;
      if (fly) {
        eye.set(destX, eye.y + vertical * speed * 0.65, destZ);
        updateWalk();
        return;
      }
      const [x, y] = travel(
        [800 + eye.x * 100, 450 + (eye.z * 900) / depth],
        [800 + destX * 100, 450 + (destZ * 900) / depth],
      );
      eye.x = (x - 800) / 100;
      eye.z = ((y - 450) * depth) / 900;
      if (inHall) {
        eye.x = T.MathUtils.clamp(eye.x, -7.65, 7.65);
        eye.z = T.MathUtils.clamp(eye.z, -1.4, 1.62);
      }
      eye.y = T.MathUtils.clamp(eye.y + vertical * speed * 0.65, 0.42, 3.1);
      updateWalk();
    },
    reset: resetWalk,
    look(x, y) {
      heading -= x * 0.005;
      pitch = T.MathUtils.clamp(pitch + y * 0.005, -1.45, 1.35);
      updateWalk();
    },
  };
}
