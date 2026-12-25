// Shared virtual frames. These are never uploaded or counted as user artwork.
export const labels={idle:"Parado",talking:"Falando",thinking:"Pensando",point:"Apontando",
  happy:"Feliz",angry:"Bravo",confused:"Confuso",sad:"Triste",shock:"Surpreso",
  despair:"Desespero",hurt:"Ferido",dead:"Morto"};
const frames=new Map();
const rest="M73 128 Q55 186 58 242";
const raised="M73 128 L44 174 24 104";
const fist="M73 128 L38 168 44 119";
const head="M73 128 L26 133 68 57";
const hip="M73 128 L35 172 77 202";
const eye="M-24 0v10";
const mouth="M-11 22h22";
// Accent, left eye (mirrored), mouth, left and right arm paths, head angle.
const poses={
  idle:["#9fe1ff",eye,mouth,rest,rest,0],
  talking:["#58e8ff",eye,"M-9 19Q0 13 9 19Q6 36-9 19","M73 128L36 176 19 135",rest,-4],
  happy:["#fadb55","M-32 6q8-14 16 0","M-17 17Q0 41 17 17","M73 128L32 88 20 35",raised,6],
  angry:["#ff5246","M-34 -5l19 9M-21 3v6","M-15 25Q0 10 15 25",fist,fist,0],
  thinking:["#55e2b6","M-32 1h16","M-10 23l18-3","M73 128L42 154 87 98",hip,-8],
  point:["#ffad48","M-33 -4l17 6M-21 4v5","M-12 19h24",hip,"M73 128L36 122 19 98",4],
  confused:["#cc99ff","M-33 -3l14 3M-25 7v2","M-12 20l7-3 7 6 9-6",raised,head,12],
  sad:["#7aafff","M-33 3l16-7M-26 10v6","M-12 26Q0 12 12 26",rest,"M73 128L72 192 84 234",-8],
  shock:["#ff91d1","M-24 -5a7 10 0 1 1-.1 0","M0 15a7 8 0 1 1-.1 0",raised,raised,-3],
  despair:["#ff477f","M-34 -7l16 9-16 8M-23 13v7","M-11 26Q0 6 11 26Z",head,head,-5],
  hurt:["#ff8565","M-34 -5l15 7-15 6","M-15 23l8-6 7 6 7-6 8 6",head,rest,10],
  dead:["#dedde3","M-31 -4l14 14m0-14-14 14",mouth,rest,rest,0]
};

export function testSprite(key){
  if(!Object.hasOwn(poses,key))key="idle";
  if(frames.has(key))return frames.get(key);
  const [accent,eyes,lips,left,right,angle]=poses[key];
  const arm=path=>`<path d="${path}" stroke="#101421" stroke-width="31"/>
    <path d="${path}" stroke="url(#shell)" stroke-width="23"/>
    <path d="${path}" stroke="${accent}" stroke-width="4" stroke-dasharray="7 45"/>`;
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="3840" viewBox="0 0 240 480">
    <defs><linearGradient id="shell" x2=".32" y2="1">
      <stop stop-color="#fff"/><stop offset=".48" stop-color="#e0e5ec"/><stop offset="1" stop-color="#8894ac"/>
    </linearGradient></defs>
    <g stroke="#101421" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" fill="url(#shell)">
      <path fill="#293140" d="M96 84h48v45H96zM86 183h68l10 79H76z"/>
      <path stroke="${accent}" d="M97 206h46M97 219h46"/>
      ${[false,true].map(flip=>`<g transform="${flip?"translate(240 0) scale(-1 1)":""}">
        <path d="M79 244l36 7-10 83H74z"/>
        <circle cx="88" cy="342" r="15" fill="#3f475c"/>
        <path d="M72 350l32 2-8 96H70z"/>
        <path fill="#212737" d="M70 441h27l2 29H44q0-18 26-29z"/>
        <path stroke="${accent}" d="M53 463h36M81 365v23"/>
        ${arm(flip?right:left)}
      </g>`).join("")}
      <path d="M63 129l28-21h58l28 21-20 66H83zM75 242l12-12h66l12 12-26 29h-38z"/>
      <path fill="#212737" d="M61 122h118l-6 55-14 8H81l-14-8z"/>
      <g transform="translate(120 54) rotate(${angle})">
        <rect x="-47" y="-45" width="94" height="92" rx="37"/>
        <path fill="${accent}" stroke="none" d="M-7-42h14l-3 16h-8z"/>
        <rect x="-40" y="-21" width="80" height="56" rx="22" fill="#121929"/>
        <g stroke="${accent}" fill="none" stroke-width="5">
          <path d="${eyes}"/><path transform="scale(-1 1)" d="${eyes}"/><path d="${lips}" stroke-width="4"/>
        </g>
      </g>
      ${key==="point"?'<path d="M221 98l15-16" stroke-width="8"/>':""}
    </g>
    <g font-family="Arial,sans-serif" font-weight="900" text-anchor="middle">
      <text x="120" y="141" font-size="11" fill="#fff">BONECO TESTE</text>
      <text x="120" y="164" font-size="${labels[key].length>7?15:18}" fill="${accent}">${labels[key].toUpperCase()}</text>
    </g>
  </svg>`;
  const url="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(svg);
  frames.set(key,url);
  return url;
}

export function playerSprite(pack,pose){
  const key=Object.hasOwn(labels,pose)?pose:"idle";
  return pack?.[key] || testSprite(key);
}
