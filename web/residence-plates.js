import {
  CanvasTexture,
  MeshBasicMaterial,
  Mesh,
  PlaneGeometry,
  SRGBColorSpace,
} from "three";

// Engraved pictograms drawn at plaque resolution, independent of installed emoji fonts.
const glyphs = {
  REFEITÓRIO:
    "M-42 -78V-16Q-42 0 -23 0V78M-23 -78V0Q-4 0 -4 -16V-78M49 78V-77Q14 -50 15 14H49",
  COZINHA:
    "M-78 -18H78M-65 -16V38Q-65 60 -46 60H46Q65 60 65 38V-16M-56 -37Q0 -77 56 -37ZM0 -60V-73",
  ENFERMARIA: "M-22 -74H22V-22H74V22H22V74H-22V22H-74V-22H-22Z",
  DEPÓSITO:
    "M-68 -36L0 -71L68 -36V36L0 71L-68 36ZM-68 -36L0 0L68 -36M0 0V71M-35 -53L34 -18V8",
  SAÍDA: "M-4 -71H-65V71H-4M-32 0H74M35 -39L74 0L35 39",
  TRIBUNAL:
    "M0 -75V66M-50 66H50M-63 -45H63M-52 -45L-84 21H-20ZM52 -45L20 21H84ZM-84 21Q-52 62 -20 21M20 21Q52 62 84 21",
  LAVANDERIA:
    "M-60 -77H60V77H-60ZM-60 -43H60M-32 -60H-20M38 14A38 38 0 1 1 -38 14A38 38 0 1 1 38 14M-36 14Q-10 -6 0 14T36 14",
  BANHO:
    "M-75 0H75L57 51H-57ZM-56 0V-49Q-55 -89 -18 -62L-9 -52M-26 -39L4 -68M-43 51V68M43 51V68",
  CONVIVÊNCIA:
    "M-75 -35Q0 -110 75 -35V24L-28 24L-61 60V24H-75ZM-32 -8H-30M0 -8H2M32 -8H34",
  LIMPEZA:
    "M44 -74L-8 17M-8 17L19 33L4 79L-76 37L-37 0ZM-31 34L-49 51M-10 45L-23 66",
  WC: "M0 -46A15 15 0 1 1 0 -76A15 15 0 1 1 0 -46M-42 15V-21L0 -29L42 -21V15M-17 -24V74M17 -24V74",
  VESTIÁRIO:
    "M0 -19V-34Q46 -77 0 -78Q-19 -78 -21 -58M0 -19L-80 37Q-83 52 -67 52H67Q83 52 80 37Z",
  "02": "M-77 54H-39V18H0V-18H39V-54H77",
};
glyphs["DESPENSA"] = glyphs["DEPÓSITO"];

function paint(canvas, number, title, person) {
  const ctx = canvas.getContext("2d");
  const band = ctx.createLinearGradient(0, 0, 384, 480);
  band.addColorStop(0, "#233649");
  band.addColorStop(1, "#080910");
  ctx.fillStyle = band;
  ctx.fillRect(0, 0, 384, 480);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const gradient = ctx.createLinearGradient(24, 20, 336, 318);
  gradient.addColorStop(0, "#b8f5fa");
  gradient.addColorStop(0.5, "#48a5d2");
  gradient.addColorStop(1, "#225281");
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.roundRect(30, 14, 324, 324, 22);
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = "#101825";
  ctx.strokeStyle = "#101825";
  if (number <= 14) {
    ctx.font = "italic 800 165px Barlow Condensed, sans-serif";
    ctx.fillText(person ? person.name[0].toUpperCase() : title, 192, 175);
  } else {
    ctx.translate(192, 176);
    ctx.scale(1.46, 1.46);
    ctx.lineCap = ctx.lineJoin = "round";
    ctx.lineWidth = 11;
    ctx.stroke(new Path2D(glyphs[title.split(" ")[0]] || glyphs["DEPÓSITO"]));
  }
  ctx.restore();
  ctx.fillStyle = "#d6a451";
  ctx.fillRect(18, 359, 348, 4);
  ctx.fillStyle = "#ffe0a3";
  ctx.font = "italic 800 56px Barlow Condensed, sans-serif";
  ctx.fillText(
    number <= 14 ? person?.name || "Quarto " + title : title,
    192,
    418,
    355,
  );
}

export function plates(actions, invalidate) {
  const labels = [];
  // Repaint labels if the map finished loading before the typeface.
  document.fonts.load('italic 800 56px "Barlow Condensed"').then(() => {
    for (const label of labels) label.initialized = false;
    invalidate();
  }).catch(() => {});
  const shape = new PlaneGeometry(0.63, 0.8);
  function install(root) {
    const holders = [];
    root.traverse((o) => {
      if (Number.isInteger(o.userData.directory)) holders.push(o);
    });
    for (const holder of holders) {
      const canvas = document.createElement("canvas");
      canvas.width = 384;
      canvas.height = 480;
      const map = new CanvasTexture(canvas);
      map.colorSpace = SRGBColorSpace;
      map.anisotropy = 4;
      const mesh = new Mesh(shape, new MeshBasicMaterial({ map }));
      mesh.position.z = 0.229;
      holder.add(mesh);
      labels.push({
        canvas,
        map,
        index: holder.userData.directory + 1,
        title: holder.userData.caption,
        mesh,
      });
    }
  }
  function update() {
    for (const label of labels) {
      const { canvas, map, index, title } = label;
      const person = actions?.residents?.[index];
      if (
        label.initialized &&
        label.name === person?.name &&
        label.photo === person?.photo
      )
        continue;
      label.initialized = true;
      label.name = person?.name;
      label.photo = person?.photo;
      label.person = person;
      paint(canvas, index, title, person);
      map.needsUpdate = true;
      if (!person?.photo) continue;
      const img = new Image();
      img.onload = () => {
        if (label.person !== person) return;
        const ctx = canvas.getContext("2d"),
          s = Math.min(img.width, img.height);
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(30, 14, 324, 324, 22);
        ctx.clip();
        ctx.fillStyle = "#263449";
        ctx.fillRect(30, 14, 324, 324);
        ctx.drawImage(
          img,
          (img.width - s) / 2,
          (img.height - s) * 0.13,
          s,
          s,
          30,
          14,
          324,
          324,
        );
        ctx.restore();
        ctx.fillStyle = "#0e1423";
        ctx.fillRect(28, 15, 79, 51);
        ctx.fillStyle = "#ffdb94";
        ctx.font = "italic 800 41px Barlow Condensed, sans-serif";
        ctx.fillText(title, 67, 41);
        map.needsUpdate = true;
        invalidate();
      };
      img.src = person.photo;
    }
  }
  function reset() {
    for (const label of labels) {
      label.person = null;
      label.mesh.removeFromParent();
      label.map.dispose();
      label.mesh.material.dispose();
    }
    labels.length = 0;
  }
  return { install, update, reset };
}
