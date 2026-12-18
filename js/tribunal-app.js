import React, { useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { Canvas, useFrame, useLoader, useThree } from "@react-three/fiber";
import { Billboard, Html, Image, OrbitControls, Sparkles } from "@react-three/drei";
import * as THREE from "three";
import { MTLLoader } from "three/addons/loaders/MTLLoader.js";
import { OBJLoader } from "three/addons/loaders/OBJLoader.js";
import { Bloom, EffectComposer } from "@react-three/postprocessing";
import { configured, db, doc, collection, query, where, getDoc, getDocs, setDoc, updateDoc, deleteDoc, onSnapshot, arrayUnion } from "./firebase/firebase.js?v=20261130-2";
import { watchAuth, loginGoogle, logout, isGM } from "./firebase/auth.js?v=20261130-2";

const h = React.createElement;
const params = new URLSearchParams(location.search);
const campaignId = params.get("campaign") || "";
const sessionId = params.get("session") || "";
const palette = ["#f04b68", "#32d4d7", "#edb83f", "#a77bfa", "#78d18b", "#ff8a43", "#58a7ef", "#ed78ce"];
const initials = text => String(text || "?").trim().split(/\s+/).slice(0, 2).map(v => v[0] || "").join("").toUpperCase();
const esc = text => String(text ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const phaseName = phase => ({ preparacao: "Preparação", debate: "Debate", votacao: "Votação", encerrado: "Encerrado" }[phase] || phase || "Carregando");
const EXPRESSIONS = ["idle", "talking", "thinking", "point", "happy", "angry", "sad", "shock", "despair", "hurt"];
const EXPRESSION_LABELS = { idle: "Normal", talking: "Falando", thinking: "Pensando", point: "Apontando", happy: "Feliz", angry: "Bravo", sad: "Triste", shock: "Surpreso", despair: "Desespero", hurt: "Ferido" };
const expressionFromFile = name => {
  const key = String(name || "").split(/[\\/]/).pop().replace(/\.[^.]+$/, "").toLowerCase().replace(/[ _-]/g, "");
  const aliases = { normal: "idle", idle: "idle", talking: "talking", falando: "talking", speaking: "talking", thinking: "thinking", think: "thinking", pensando: "thinking", point: "point", apontando: "point", happy: "happy", feliz: "happy", angry: "angry", bravo: "angry", sad: "sad", triste: "sad", shock: "shock", surprised: "shock", surpreso: "shock", despair: "despair", desespero: "despair", desesperado: "despair", hurt: "hurt", ferido: "hurt" };
  return aliases[key] || "";
};
const fileLooksLikeImage = file => !!file && (String(file.type || "").startsWith("image/") || /\.(png|jpe?g|webp|gif)$/i.test(file.name || ""));
const toOptimizedSprite = file => new Promise((resolve, reject) => {
  const image = new window.Image(), source = URL.createObjectURL(file);
  image.onload = () => {
    URL.revokeObjectURL(source);
    const scale = Math.min(1, 512 / image.naturalWidth, 768 / image.naturalHeight);
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale)); canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL("image/webp", 0.76);
    if (!dataUrl.startsWith("data:image/webp;base64,")) reject(new Error("Este navegador não conseguiu otimizar a imagem em WebP."));
    else if (dataUrl.length > 680000) reject(new Error(file.name + " ficou grande demais depois da otimização.")); else resolve(dataUrl);
  };
  image.onerror = () => { URL.revokeObjectURL(source); reject(new Error("Não foi possível ler " + file.name + ".")); };
  image.src = source;
});
const avatarSprite = (person, color) => person.avatar || "data:image/svg+xml;charset=utf-8," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 330"><defs><linearGradient id="g" x2="0" y2="1"><stop stop-color="' + color + '"/><stop offset="1" stop-color="#11131c"/></linearGradient></defs><path fill="url(#g)" d="M0 0h240v330H0z"/><path fill="#101116" stroke="#fff" stroke-opacity=".82" stroke-width="5" d="M120 42c-42 0-67 34-67 82 0 45 28 77 67 77s67-32 67-77c0-48-25-82-67-82zm-84 251c13-49 48-72 84-72s71 23 84 72v37H36z"/><circle cx="97" cy="116" r="7" fill="#fff"/><circle cx="143" cy="116" r="7" fill="#fff"/><path d="M101 151q19 15 38 0" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/><text x="120" y="319" text-anchor="middle" font-family="Arial" font-weight="bold" font-size="22" fill="#fff">' + initials(person.name) + '</text></svg>');

function AnimatedLights() {
  const group = useRef(null);
  useFrame(({ clock }) => { if (group.current) group.current.rotation.y = Math.sin(clock.elapsedTime * 0.16) * 0.5; });
  return h("group", { ref: group },
    h("pointLight", { color: "#ff365b", intensity: 34, distance: 14, position: [6, 6, 0], castShadow: false }),
    h("pointLight", { color: "#33cde2", intensity: 38, distance: 16, position: [-6, 5, 1], castShadow: false }),
    h("spotLight", { color: "#ffffff", intensity: 65, distance: 24, angle: 0.58, penumbra: 0.7, position: [0, 12, 5], castShadow: true }));
}
const TRIAL_GROUNDS_ASSETS = "assets/trial-grounds/";
const PODIUM_COUNT = 16;
// The supplied room's gold railing sits at roughly this radius after fitting the map.
const PODIUM_RADIUS = 4.8;
const podiumAngle = i => (i / PODIUM_COUNT) * Math.PI * 2;
const podiumPosition = i => [Math.sin(podiumAngle(i)) * PODIUM_RADIUS, 0, Math.cos(podiumAngle(i)) * PODIUM_RADIUS];

function fitTrialGrounds(object) {
  const root = object.clone(true);
  const box = new THREE.Box3().setFromObject(root);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  root.position.x += -center.x;
  root.position.z += -center.z;
  root.position.y += -box.min.y;
  root.updateMatrixWorld(true);
  const maxXZ = Math.max(size.x, size.z) || 1;
  const scale = 16.4 / maxXZ;
  root.scale.setScalar(scale);
  root.updateMatrixWorld(true);
  const box2 = new THREE.Box3().setFromObject(root);
  root.position.y += -box2.min.y;
  return root;
}

function TrialGroundsModel({ wireframe }) {
  const materials = useLoader(MTLLoader, TRIAL_GROUNDS_ASSETS + "trial-grounds.mtl", loader => loader.setResourcePath(TRIAL_GROUNDS_ASSETS));
  materials.preload();
  const object = useLoader(OBJLoader, TRIAL_GROUNDS_ASSETS + "trial-grounds.obj", loader => loader.setMaterials(materials));
  const room = useMemo(() => {
    const fitted = fitTrialGrounds(object);
    fitted.traverse(node => {
      if (!node.isMesh) return;
      node.castShadow = true;
      node.receiveShadow = true;
      const mats = Array.isArray(node.material) ? node.material : [node.material];
      mats.forEach(mat => {
        if (!mat) return;
        mat.side = THREE.DoubleSide;
        if (mat.map) { mat.map.colorSpace = THREE.SRGBColorSpace; mat.map.needsUpdate = true; }
        if (mat.alphaMap || mat.transparent || (mat.opacity != null && mat.opacity < 1)) {
          mat.transparent = true; mat.alphaTest = 0.18; mat.depthWrite = true;
        }
        mat.needsUpdate = true;
      });
    });
    return fitted;
  }, [object]);
  useEffect(() => {
    room.traverse(node => {
      if (!node.isMesh) return;
      const mats = Array.isArray(node.material) ? node.material : [node.material];
      mats.forEach(mat => { if (mat) mat.wireframe = !!wireframe; });
    });
  }, [room, wireframe]);
  return h("primitive", { object: room, position: [0, 0, 0] });
}

function Podium({ index, active }) {
  const a = podiumAngle(index);
  const [x, , z] = podiumPosition(index);
  const rot = -a + Math.PI;
  const accent = active ? "#f35f7a" : "#6f7688";
  return h("group", { position: [x, 0, z], rotation: [0, rot, 0] },
    h("mesh", { position: [0, 0.62, 0], castShadow: true, receiveShadow: true }, h("cylinderGeometry", { args: [0.62, 0.78, 1.24, 8] }), h("meshStandardMaterial", { color: "#2a2f3a", metalness: 0.35, roughness: 0.55 })),
    h("mesh", { position: [0, 1.26, 0], castShadow: true, receiveShadow: true }, h("cylinderGeometry", { args: [0.78, 0.66, 0.1, 8] }), h("meshStandardMaterial", { color: "#3a4150", metalness: 0.45, roughness: 0.4 })),
    h("mesh", { position: [0, 1.36, 0.05], castShadow: true }, h("boxGeometry", { args: [0.86, 0.82, 0.34] }), h("meshStandardMaterial", { color: "#1a1f2a", metalness: 0.25, roughness: 0.7 })),
    h("mesh", { position: [0, 0.08, 0], receiveShadow: true }, h("cylinderGeometry", { args: [0.92, 0.96, 0.16, 8] }), h("meshStandardMaterial", { color: "#1a1d26", metalness: 0.2, roughness: 0.8 })),
    h("mesh", { position: [0, 1.77, 0.2] }, h("boxGeometry", { args: [0.9, 0.05, 0.06] }), h("meshBasicMaterial", { color: accent, toneMapped: false })),
  );
}

function Podiums({ people, turnUid, show }) {
  if (!show) return null;
  const active = new Set();
  people.slice(0, PODIUM_COUNT).forEach((p, i) => { if (p.id === turnUid || (p.ownerUid && p.ownerUid === turnUid)) active.add(i); });
  return h("group", null, ...Array.from({ length: PODIUM_COUNT }, (_, i) => h(Podium, { key: i, index: i, active: active.has(i) })));
}

function CourtroomCenter() {
  return h("group", { position: [0, 0, 0] },
    h("mesh", { position: [0, 0.03, 0], receiveShadow: true }, h("cylinderGeometry", { args: [1.7, 1.7, 0.06, 24] }), h("meshStandardMaterial", { color: "#1b1f2a", metalness: 0.2, roughness: 0.75 })),
    h("mesh", { position: [0, 0.07, 0], receiveShadow: true }, h("cylinderGeometry", { args: [0.35, 0.35, 0.08, 20] }), h("meshStandardMaterial", { color: "#6a2a38", metalness: 0.25, roughness: 0.6 })),
  );
}

function SpriteCharacter({ person, index, count, turnUid }) {
  const color = palette[index % palette.length];
  const tint = person.trialProfile?.color || color;
  const imageUrl = person.spritePack?.[person.trialProfile?.expression] || person.spritePack?.idle || person.sprite;
  const [x, , z] = podiumPosition(index);
  const position = [x, 1.88, z];
  const isTurn = person.id === turnUid || (person.ownerUid && person.ownerUid === turnUid);
  return h(Billboard, { position, follow: true, lockX: false, lockY: false, lockZ: false },
    h(Image, { url: imageUrl || avatarSprite(person, tint), position: [0, 1.05, 0.04], scale: [1.18, 1.72], transparent: true, toneMapped: false }),
    h("mesh", { position: [0, -0.02, 0.01] }, h("boxGeometry", { args: [1.3, 0.04, 0.06] }), h("meshBasicMaterial", { color: isTurn ? "#ffffff" : tint, toneMapped: false })),
    h(Html, { position: [0, -0.48, 0.08], center: true, distanceFactor: 9, occlude: false },
      h("div", { className: "trial-sprite-label", style: { "--sprite-accent": isTurn ? "#fff" : color } },
        h("b", null, person.name || person.player || "Estudante"),
        h("small", { style: { color: person.trialProfile?.speaking ? "#fb647e" : tint } }, person.trialProfile?.speaking ? "● FALANDO" : (person.trialProfile?.ultimate || (isTurn ? "EM PAUTA" : "ESTUDANTE"))),
        person.player && person.player !== person.name && h("small", { className: "trial-player-name" }, person.player))));
}
function Room({ people, turnUid, wireframe, showPodiums }) {
  return h(React.Fragment, null,
    h("color", { attach: "background", args: ["#070910"] }),
    h("fog", { attach: "fog", args: ["#070910", 18, 42] }),
    h("ambientLight", { intensity: 0.72, color: "#a8b8d0" }),
    h("hemisphereLight", { intensity: 0.55, color: "#ccd9ff", groundColor: "#11131b" }),
    h("directionalLight", { position: [-4, 10, 7], intensity: 1.25, color: "#e8efff", castShadow: true }),
    h(AnimatedLights),
    h(TrialGroundsModel, { wireframe }),
    h(CourtroomCenter),
    h(Podiums, { people, turnUid, show: showPodiums }),
    ...people.slice(0, PODIUM_COUNT).map((person, i) => h(SpriteCharacter, { key: person.id || i, person, index: i, count: Math.min(people.length, PODIUM_COUNT), turnUid })),
    h(Sparkles, { count: 55, scale: [18, 8, 18], size: 2.2, speed: 0.18, opacity: 0.28, color: "#8ea2c8" }));
}
function CameraRig({ controlsRef, resetSignal }) {
  const { camera } = useThree();
  useEffect(() => {
    camera.position.set(0, 11.8, 20.5);
    camera.lookAt(0, 1.0, 0);
    camera.updateProjectionMatrix();
    if (controlsRef.current) { controlsRef.current.target.set(0, 1.0, 0); controlsRef.current.update(); }
  }, [resetSignal]);
  return null;
}

function TrialGroundsLoadingScreen() {
  return h(Html, { center: true },
    h("div", { className: "trial-loading", style: { position: "relative", inset: "auto", minWidth: 260, minHeight: 180, background: "transparent" } },
      h("div", { className: "trial-loading-ring", "aria-hidden": "true" }),
      h("p", null, "CARREGANDO TRIBUNAL..."),
      h("small", null, "Montando o mapa completo do julgamento")));
}

class SceneErrorBoundary extends React.Component {
  constructor(props) { super(props); this.state = { error: null }; }
  static getDerivedStateFromError(error) { return { error }; }
  componentDidCatch(error, info) { console.error("Tribunal 3D error", error, info); }
  render() {
    if (this.state.error) {
      return h("div", { className: "trial-loading", role: "alert" },
        h("div", { className: "trial-error-card" },
          h("b", null, "FALHA AO CARREGAR O MAPA 3D"),
          h("p", null, "Nǜo foi poss��vel carregar o Trial Grounds. Recarregue a pǭgina."),
          h("p", { style: { marginTop: 10, fontSize: 10, color: "#a7aab3" } }, String(this.state.error?.message || this.state.error || "Erro desconhecido"))));
    }
    return this.props.children;
  }
}
function Arena({ people, turnUid, wireframe, showPodiums, autoRotate, resetSignal }) {
  const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const controlsRef = useRef(null);

  return h(Canvas, { dpr: [0.8, 1.35], shadows: true, camera: { position: [0, 11.8, 20.5], fov: 43, near: 0.1, far: 80 }, gl: { antialias: true, powerPreference: "high-performance", alpha: false }, frameloop: (reducedMotion && !autoRotate) ? "demand" : "always", onCreated: ({ gl }) => { gl.setClearColor("#070910", 1); } },
    h(React.Suspense, { fallback: h(TrialGroundsLoadingScreen) },
      h(CameraRig, { controlsRef, resetSignal }),
      h(Room, { people, turnUid, wireframe, showPodiums }),
      h(OrbitControls, { ref: controlsRef, makeDefault: true, target: [0, 1.0, 0], enablePan: false, minDistance: 8, maxDistance: 30, minPolarAngle: 0.25, maxPolarAngle: 1.48, dampingFactor: 0.08, enableDamping: true, autoRotate: !!autoRotate && !reducedMotion, autoRotateSpeed: 0.55 }),
      h(EffectComposer, { multisampling: 0 }, h(Bloom, { intensity: 0.62, luminanceThreshold: 0.66, luminanceSmoothing: 0.28, mipmapBlur: true }))));
}

function App() {
  const [user, setUser] = useState(null), [gm, setGm] = useState(false), [campaign, setCampaign] = useState(null), [session, setSession] = useState(null);
  const [autoRotate, setAutoRotate] = useState(true), [wireframe, setWireframe] = useState(false), [showPodiums, setShowPodiums] = useState(true), [resetSignal, setResetSignal] = useState(0);
  const [people, setPeople] = useState([]), [votes, setVotes] = useState([]), [myVote, setMyVote] = useState(null);
  const [loading, setLoading] = useState(true), [error, setError] = useState(""), [message, setMessage] = useState(""), [busy, setBusy] = useState(false);
  const [presence, setPresence] = useState({}), [spritePack, setSpritePack] = useState({}), [profileDraft, setProfileDraft] = useState({}), [myCards, setMyCards] = useState([]), [selectedCardId, setSelectedCardId] = useState(""), [spriteBusy, setSpriteBusy] = useState(false), [spriteNote, setSpriteNote] = useState("");
  const bottom = useRef(null);
  useEffect(() => watchAuth(async nextUser => {
    setUser(nextUser || null);
    if (!nextUser) { setGm(false); setLoading(false); return; }
    setLoading(true); setError("");
    try { setGm(await isGM(nextUser.uid)); } catch { setGm(false); }
    setLoading(false);
  }), []);
  useEffect(() => {
    if (!user || !campaignId || !sessionId) return;
    let active = true; const unsubs = [];
    setLoading(true); setError("");
    const campaignRef = doc(db, "campaigns", campaignId), sessionRef = doc(db, "campaigns", campaignId, "tribunals", sessionId);
    getDoc(campaignRef).then(snap => {
      if (!active) return;
      if (!snap.exists()) throw new Error("Esta campanha não existe.");
      const data = { id: snap.id, ...snap.data() };
      if (data.ownerUid !== user.uid && !(data.members || []).includes(user.uid)) throw new Error("Sua conta não participa desta campanha.");
      if (data.ownerUid !== user.uid && !data.tribunalEnabled) throw new Error("O Mestre ainda não liberou o Tribunal.");
      setCampaign(data);
      return Promise.all([
        getDoc(sessionRef),
        getDocs(query(collection(db, "pub"), where("camp", "==", campaignId))).then(rows => rows.docs.map(x => ({ id: x.id, ...x.data() }))),
        getDocs(query(collection(db, "cards"), where("ownerUid", "==", user.uid))).then(rows => rows.docs.map(x => ({ id: x.id, ...x.data() })).filter(card => card.character?.camp === campaignId))
      ]);
    }).then(result => {
      if (!active || !result) return;
      const [sessionSnap, cards, ownCards] = result;
      if (!sessionSnap.exists()) throw new Error("Esta sala do Tribunal não existe mais.");
      setSession({ id: sessionSnap.id, ...sessionSnap.data() }); setPeople(cards); setMyCards(ownCards);
      unsubs.push(onSnapshot(campaignRef, snap => {
        if (!snap.exists()) { setError("Esta campanha não existe mais."); setSession(null); return; }
        const updated = { id: snap.id, ...snap.data() }; setCampaign(updated);
        if (updated.ownerUid !== user.uid && !updated.tribunalEnabled) { setError("O Mestre encerrou o acesso ao Tribunal."); setSession(null); }
      }, err => setError(err.message || "O acesso à campanha foi encerrado.")));
      unsubs.push(onSnapshot(sessionRef, snap => { if (!snap.exists()) { setError("Esta sala foi encerrada ou removida."); setSession(null); return; } setSession({ id: snap.id, ...snap.data() }); }, err => setError(err.message || "O acesso a esta sala foi encerrado.")));
      unsubs.push(onSnapshot(query(collection(db, "pub"), where("camp", "==", campaignId)), rows => setPeople(rows.docs.map(x => ({ id: x.id, ...x.data() })))));
      unsubs.push(onSnapshot(collection(sessionRef, "presence"), rows => {
        const profiles = Object.fromEntries(rows.docs.map(x => [x.id, x.data()])); setPresence(profiles);
        setSelectedCardId(current => {
          if (current) return current;
          const saved = rows.docs.map(x => x.data()).filter(x => x.uid === user.uid && x.characterId && ownCards.some(card => card.id === x.characterId)).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))[0];
          return saved?.characterId || ownCards[0]?.id || "";
        });
      }, err => setError(err.message || "Não foi possível sincronizar os personagens.")));
      setLoading(false);
    }).catch(err => { if (active) { setError(err.message || "Não foi possível abrir o Tribunal."); setLoading(false); } });
    return () => { active = false; unsubs.forEach(off => off()); };
  }, [user]);
  useEffect(() => {
    if (!user || !campaignId || !sessionId || !people.length) return;
    const unsubs = [], requested = new Set();
    people.forEach(person => {
      const characterId = person.id;
      [presence[characterId]?.expression || "idle", "idle"].forEach(expression => {
        const key = characterId + "--" + expression;
        if (requested.has(key)) return;
        requested.add(key);
        const ref = doc(db, "campaigns", campaignId, "tribunals", sessionId, "sprites", key);
        unsubs.push(onSnapshot(ref, snap => setSpritePack(old => {
          const next = { ...old, [characterId]: { ...(old[characterId] || {}) } };
          if (snap.exists()) next[characterId][expression] = snap.data().dataUrl;
          else delete next[characterId][expression];
          if (!Object.keys(next[characterId]).length) delete next[characterId];
          return next;
        }), err => setError(err.message || "Não foi possível carregar o sprite atual.")));
      });
    });
    return () => { unsubs.forEach(off => off()); setSpritePack({}); };
  }, [user, people, presence]);
  useEffect(() => {
    if (!user || !session) return;
    const votesRef = collection(db, "campaigns", campaignId, "tribunals", sessionId, "votes");
    const isOwner = campaign?.ownerUid === user.uid && gm;
    if (isOwner || session.phase === "encerrado") return onSnapshot(votesRef, snap => setVotes(snap.docs.map(x => x.data())), err => console.warn("tribunal-votes", err));
    setVotes([]);
    if (session.phase === "votacao") getDoc(doc(db, "campaigns", campaignId, "tribunals", sessionId, "votes", user.uid)).then(s => setMyVote(s.exists() ? s.data() : null)).catch(() => setMyVote(null));
    else setMyVote(null);
  }, [user, session?.phase, campaign?.ownerUid, gm]);
  const colorFor = uid => palette[Math.abs(String(uid || "").split("").reduce((n, c) => n + c.charCodeAt(0), 0)) % palette.length];
  const isMaster = !!user && !!campaign && campaign.ownerUid === user.uid && gm;
  const turnUid = session && "currentSpeakerId" in session ? session.currentSpeakerId : (session && "currentSpeakerUid" in session ? session.currentSpeakerUid : (session?.messages?.length ? session.messages[session.messages.length - 1].uid : ""));
  const selectedCard = myCards.find(card => card.id === selectedCardId);
  const selectedCharacter = selectedCard?.character || {};
  const selectedPublicCard = people.find(card => card.id === selectedCardId);
  const myProfile = presence[selectedCardId] || {};
  const myExpression = myProfile.expression || "idle";
  const displayProfile = {
    name: selectedCharacter.name || "Ficha sem nome",
    player: selectedCard?.ownerName || selectedPublicCard?.player || user?.displayName || "Jogador",
    ultimate: selectedCharacter.ultimate?.name || "",
    color: profileDraft.color ?? myProfile.color ?? colorFor(user?.uid),
  };
  const persistPresence = async (changes = {}) => {
    if (!user || !selectedCard) return;
    const value = { uid: user.uid, characterId: selectedCard.id, name: String(selectedCharacter.name || "").slice(0, 80), ultimate: String(selectedCharacter.ultimate?.name || "").slice(0, 128), color: displayProfile.color, expression: myExpression, speaking: !!myProfile.speaking, updatedAt: Date.now(), ...changes };
    setPresence(old => ({ ...old, [selectedCard.id]: { ...(old[selectedCard.id] || {}), ...value } }));
    try { await setDoc(doc(db, "campaigns", campaignId, "tribunals", sessionId, "presence", selectedCard.id), value, { merge: true }); }
    catch (err) { setError(err.message || "Não foi possível atualizar seu personagem."); }
  };
  const chooseCard = async event => {
    const id = event.target.value, card = myCards.find(item => item.id === id);
    if (!card || !user) return;
    setSelectedCardId(id); setProfileDraft({});
    const existing = presence[id] || {}, character = card.character || {};
    const value = { uid: user.uid, characterId: id, name: String(character.name || ""), ultimate: String(character.ultimate?.name || ""), color: existing.color || colorFor(user.uid), expression: existing.expression || "idle", speaking: false, updatedAt: Date.now() };
    setPresence(old => ({ ...old, [id]: { ...existing, ...value } }));
    try { await setDoc(doc(db, "campaigns", campaignId, "tribunals", sessionId, "presence", id), value, { merge: true }); }
    catch (err) { setError(err.message || "Não foi possível selecionar esta ficha."); }
  };
  useEffect(() => {
    if (!user || !selectedCard || !selectedCardId) return;
    if (myProfile.characterId === selectedCardId && myProfile.name === displayProfile.name && myProfile.ultimate === displayProfile.ultimate) return;
    persistPresence();
  }, [user?.uid, selectedCardId, selectedCard, myProfile.characterId, myProfile.name, myProfile.ultimate]);
  const changeExpression = async expression => { if (!EXPRESSIONS.includes(expression)) return; await persistPresence({ expression }); };
  const setSpeaking = value => { if (user) persistPresence({ speaking: value }).catch(() => {}); };
  const uploadSprites = async event => {
    const files = Array.from(event.target.files || []); event.target.value = "";
    const selected = files.map(file => ({ file, expression: expressionFromFile(file.name) })).filter(x => x.expression && fileLooksLikeImage(x.file));
    if (!selected.length) { setSpriteNote("Use arquivos com nomes como idle.png, talking.png, point.png ou feliz.png."); return; }
    setSpriteBusy(true); setSpriteNote(""); setError("");
    try {
      for (const { file, expression } of selected.slice(0, 10)) {
        const dataUrl = await toOptimizedSprite(file);
        await setDoc(doc(db, "campaigns", campaignId, "tribunals", sessionId, "sprites", selectedCardId + "--" + expression), { uid: user.uid, characterId: selectedCardId, expression, dataUrl, updatedAt: Date.now() });
      }
      setSpriteNote(selected.length > 10 ? "As primeiras 10 expressões foram enviadas." : selected.length + " expressão(ões) sincronizada(s) com a sala.");
    } catch (err) { setError(err.message || "Falha ao enviar os sprites."); }
    finally { setSpriteBusy(false); }
  };
  const removeSprite = async expression => {
    try { await deleteDoc(doc(db, "campaigns", campaignId, "tribunals", sessionId, "sprites", selectedCardId + "--" + expression)); setSpriteNote(EXPRESSION_LABELS[expression] + " removida. O personagem usará o retrato padrão."); }
    catch (err) { setError(err.message || "Não foi possível remover o sprite."); }
  };
  useEffect(() => { bottom.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [session?.messages?.length]);
  const send = async event => {
    event.preventDefault(); const body = message.trim();
    if (!body || !session || session.phase !== "debate" || busy) return;
    setBusy(true); setError("");
    try { const post = { uid: user.uid, text: body.slice(0, 500), createdAt: Date.now() }; if (selectedCard) post.characterId = selectedCard.id; await updateDoc(doc(db, "campaigns", campaignId, "tribunals", sessionId), { messages: arrayUnion(post) }); setMessage(""); }
    catch (err) { setError(err.message || "Falha ao enviar argumento."); } finally { setBusy(false); }
  };
  const setPhase = async phase => {
    if (!isMaster || busy) return;
    setBusy(true); setError("");
    try { await updateDoc(doc(db, "campaigns", campaignId, "tribunals", sessionId), { phase, updatedAt: Date.now() }); }
    catch (err) { setError(err.message || "Falha ao mudar a fase."); } finally { setBusy(false); }
  };
  const setCurrentSpeaker = async uid => {
    if (!isMaster || busy) return;
    setBusy(true); setError("");
    try { await updateDoc(doc(db, "campaigns", campaignId, "tribunals", sessionId), { currentSpeakerId: uid, updatedAt: Date.now() }); }
    catch (err) { setError(err.message || "Falha ao atualizar a fala em pauta."); } finally { setBusy(false); }
  };
  const castVote = async suspectId => {
    if (!user || !session || session.phase !== "votacao" || busy) return;
    setBusy(true); setError("");
    try { const ballot = { uid: user.uid, suspectId, createdAt: Date.now() }; await setDoc(doc(db, "campaigns", campaignId, "tribunals", sessionId, "votes", user.uid), ballot); setMyVote(ballot); }
    catch (err) { setError(err.message || "Falha ao registrar voto."); } finally { setBusy(false); }
  };
  const counts = useMemo(() => votes.reduce((out, vote) => ({ ...out, [vote.suspectId]: (out[vote.suspectId] || 0) + 1 }), {}), [votes]);
  const backUrl = campaignId ? "./?v=20261212-7#campanha-" + encodeURIComponent(campaignId) : "./";
  if (!configured) return h("main", { className: "trial-gate" }, h("h1", null, "Tribunal indisponível"), h("p", null, "A configuração do Firebase não foi carregada."));
  if (loading && !campaign) return h("main", { className: "trial-gate" }, h("div", { className: "trial-loader" }), h("p", null, "Preparando a sala do Tribunal…"));
  if (!user) return h("main", { className: "trial-gate" }, h("p", { className: "trial-kicker" }, "A.C.A.D. · SALA DO TRIBUNAL"), h("h1", null, "Entre no Tribunal"), h("p", null, "Use a conta que participa da campanha para acessar esta sala."), h("button", { className: "trial-button bright", onClick: () => loginGoogle().catch(err => setError(err.message)) }, "Entrar com Google"), error && h("p", { className: "trial-error" }, error));
  if (!campaignId || !sessionId) return h("main", { className: "trial-gate" }, h("h1", null, "Sala não selecionada"), h("p", null, "Abra o Tribunal a partir da campanha ou da ficha do jogador."), h("a", { className: "trial-button bright", href: backUrl }, "Voltar ao sistema de fichas"));
  if (error && (!campaign || !session)) return h("main", { className: "trial-gate" }, h("h1", null, "Acesso ao Tribunal"), h("p", { className: "trial-error" }, error), h("a", { className: "trial-button", href: backUrl }, "Voltar à campanha"));
  return h("main", { className: "tribunal-app" },
    h("header", { className: "trial-header" },
      h("a", { className: "trial-brand", href: backUrl }, h("span", null, "A.C.A.D."), h("small", null, "TRIBUNAL")),
      h("div", { className: "trial-context" }, h("b", null, campaign?.name || "Campanha"), h("span", null, session?.title || "Sala")),
      h("div", { className: "trial-account" }, h("span", null, user.displayName || user.email), isMaster && h("b", { className: "trial-master-badge" }, "MESTRE"), h("button", { title: "Sair", onClick: () => logout().catch(err => setError(err.message)) }, "Sair")),
    ),
    h("div", { className: "trial-layout" },
      h("section", { className: "trial-arena" },
        h("div", { className: "trial-view-controls", "aria-label": "Controles da cena" },
          h("button", { className: "trial-view-btn" + (autoRotate ? " is-on" : ""), onClick: () => setAutoRotate(v => !v), "aria-pressed": autoRotate, title: "Girar câmera automaticamente" }, autoRotate ? "Auto-rotação: ON" : "Auto-rotação: OFF"),
          h("button", { className: "trial-view-btn", onClick: () => setResetSignal(n => n + 1), title: "Resetar posição da câmera" }, "Reset câmera"),
          h("button", { className: "trial-view-btn" + (wireframe ? " is-on" : ""), onClick: () => setWireframe(v => !v), "aria-pressed": wireframe, title: "Alternar wireframe do mapa" }, wireframe ? "Wireframe: ON" : "Wireframe: OFF"),
          h("button", { className: "trial-view-btn" + (showPodiums ? " is-on" : ""), onClick: () => setShowPodiums(v => !v), "aria-pressed": showPodiums, title: "Mostrar/ocultar pódios" }, showPodiums ? "Pódios: ON" : "Pódios: OFF")),
        h(SceneErrorBoundary, null,
          h(Arena, { people: people.map(p => { const ownerUid = p.ownerUid || p.id, trialProfile = presence[p.id]?.characterId === p.id ? presence[p.id] : {}; return { ...p, ownerUid, name: trialProfile.name || p.name || p.player || "Estudante", trialProfile, spritePack: spritePack[p.id] || {}, sprite: avatarSprite(p, trialProfile.color || colorFor(ownerUid)) }; }), turnUid, wireframe, showPodiums, autoRotate, resetSignal })),
        h("div", { className: "trial-overlay trial-overlay-top" }, h("span", { className: "trial-phase-mark" }, phaseName(session?.phase)), h("span", null, "CÂMERA LIVRE · ARRASTE PARA GIRAR")),
        h("div", { className: "trial-overlay trial-overlay-bottom" }, h("span", null, "FICHAS NA CAMPANHA"), h("b", null, String(people.length).padStart(2, "0"))),
      ),
      h("aside", { className: "trial-side" },
        h("div", { className: "trial-room-head" }, h("span", { className: "trial-kicker" }, "SESSÃO AO VIVO"), h("h1", null, session?.title || "Tribunal"), h("p", null, campaign?.name || "")),
        h("section", { className: "trial-character-controls" },
        h("div", { className: "trial-section-head" }, h("h2", null, "Sua ficha no Tribunal"), h("span", null, selectedCard && spritePack[selectedCardId]?.[myExpression] ? "EXPRESSÃO ATIVA" : "SPRITE PADRÃO")),
          h("div", { className: "trial-profile-fields" },
            h("label", { className: "trial-card-select" }, "Ficha ativa", h("select", { value: selectedCardId, onChange: chooseCard, disabled: !myCards.length }, myCards.length ? myCards.map(card => h("option", { key: card.id, value: card.id }, (card.ownerName || "Jogador") + " · " + (card.character?.name || "Ficha sem nome"))) : h("option", { value: "" }, "Nenhuma ficha nesta campanha"))),
            h("label", null, "Personagem", h("input", { value: displayProfile.name, readOnly: true, title: "Nome lido da ficha" })),
            h("label", null, "Ultimate", h("input", { value: displayProfile.ultimate || "—", readOnly: true, title: "Ultimate lido da ficha" })),
            h("label", { className: "trial-player-field" }, "Jogador", h("input", { value: displayProfile.player, readOnly: true, title: "Nome da conta que criou a ficha" })),
            h("label", { className: "trial-color-field" }, "Cor", h("input", { type: "color", value: /^#[0-9a-f]{6}$/i.test(displayProfile.color) ? displayProfile.color : "#32d4d7", onChange: e => setProfileDraft(old => ({ ...old, color: e.target.value })) })),
          ),
          h("div", { className: "trial-expression-grid", "aria-label": "Expressão do personagem" }, ...EXPRESSIONS.map(expression => h("button", { key: expression, type: "button", disabled: !selectedCard, className: "trial-expression" + (myExpression === expression ? " active" : "") + (spritePack[selectedCardId]?.[expression] ? " has-sprite" : ""), onClick: () => changeExpression(expression), title: spritePack[selectedCardId]?.[expression] ? "Sprite personalizado" : "Usar sprite padrão" }, h("span", null, EXPRESSION_LABELS[expression]), h("small", null, spritePack[selectedCardId]?.[expression] ? "●" : "○")))),
          h("div", { className: "trial-sprite-actions" },
          h("label", { className: "trial-upload-button" }, spriteBusy ? "Otimizando sprites…" : "Enviar pasta de expressões", h("input", { type: "file", accept: "image/*", multiple: true, ref: input => { if (input) input.webkitdirectory = true; }, disabled: spriteBusy || !selectedCard, onChange: uploadSprites, "aria-label": "Selecionar pasta de expressões" })),
            h("button", { type: "button", className: "trial-save-profile", disabled: !selectedCard, onClick: () => persistPresence() }, "Salvar perfil"),
          ),
          !myCards.length && h("p", { className: "trial-hint" }, "Esta conta ainda não tem uma ficha própria nesta campanha. Entre em uma ficha ou crie uma para aparecer como personagem no cenário."),
          h("p", { className: "trial-hint" }, "Os dados do personagem e do Ultimate vêm da ficha selecionada. Nomeie os sprites idle, talking, thinking, point, happy, angry, sad, shock, despair e hurt."),
          h("button", { type: "button", disabled: !selectedCard, className: "trial-speaking-button" + (myProfile.speaking ? " speaking" : ""), onPointerDown: e => { e.currentTarget.setPointerCapture?.(e.pointerId); setSpeaking(true); }, onPointerUp: () => setSpeaking(false), onPointerCancel: () => setSpeaking(false), onPointerLeave: () => setSpeaking(false), onBlur: () => setSpeaking(false), onKeyDown: e => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); setSpeaking(true); } }, onKeyUp: e => { if (e.key === " " || e.key === "Enter") setSpeaking(false); } }, myProfile.speaking ? "● FALANDO" : "Segure para indicar fala"),
          spriteNote && h("p", { className: "trial-hint trial-sprite-note" }, spriteNote),
          Object.keys(spritePack[selectedCardId] || {}).includes(myExpression) && h("button", { className: "trial-remove-sprite", type: "button", onClick: () => removeSprite(myExpression) }, "Remover sprite “" + EXPRESSION_LABELS[myExpression] + "”"),
        ),
        isMaster && h("section", { className: "trial-host-controls" }, h("span", { className: "trial-kicker" }, "CONTROLE DO MESTRE"),
          h("label", { className: "trial-turn-field" }, "FALA EM PAUTA", h("select", { value: session?.currentSpeakerId || session?.currentSpeakerUid || "", disabled: busy, onChange: e => setCurrentSpeaker(e.target.value) }, h("option", { value: "" }, "Sem turno fixo"), ...people.map(p => h("option", { key: p.id, value: p.id }, p.name || p.player || "Estudante")))),
          h("div", { className: "trial-phase-actions" },
            h("button", { disabled: busy, className: session?.phase === "debate" ? "selected" : "", onClick: () => setPhase("debate") }, "Abrir debate"),
            h("button", { disabled: busy, className: session?.phase === "votacao" ? "selected" : "", onClick: () => setPhase("votacao") }, "Abrir votação"),
            h("button", { disabled: busy, className: session?.phase === "encerrado" ? "selected" : "", onClick: () => setPhase("encerrado") }, "Encerrar"),
          )),
        h("section", { className: "trial-activity" }, h("div", { className: "trial-section-head" }, h("h2", null, session?.phase === "votacao" ? "Votação" : session?.phase === "encerrado" ? "Resultado" : "Debate"), h("span", null, String(session?.messages?.length || 0) + " mensagens")),
          h("div", { className: "trial-messages" }, ...(session?.messages || []).slice(-80).map((item, i) => {
            const person = people.find(p => item.characterId ? p.id === item.characterId : (p.ownerUid || p.id) === item.uid);
            return h("article", { className: "trial-message", key: item.createdAt + "-" + i, style: { "--message-accent": colorFor(item.uid) } },
              h("b", null, person?.name || person?.player || "Participante"),
              h("p", null, item.text),
              h("time", null, new Date(item.createdAt || Date.now()).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })));
          }), h("div", { ref: bottom })),
          session?.phase === "debate" && h("form", { className: "trial-compose", onSubmit: send }, h("textarea", { maxLength: 500, value: message, onChange: e => setMessage(e.target.value), placeholder: "Escreva seu argumento…", "aria-label": "Argumento do debate" }), h("button", { disabled: busy || !message.trim() }, busy ? "Enviando…" : "Enviar")),
          session?.phase === "votacao" && h("div", { className: "trial-ballot" }, h("h3", null, "Quem você considera culpado?"), ...people.map(p => {
            const id = p.id, voted = myVote?.suspectId === id;
            return h("button", { key: id, className: "trial-candidate" + (voted ? " voted" : ""), disabled: busy, onClick: () => castVote(id) }, h("span", null, h("b", null, p.name || p.player), h("small", null, p.player || "Estudante")), h("strong", null, voted ? "SEU VOTO" : "VOTAR"));
          })),
          (session?.phase === "encerrado" || isMaster) && h("div", { className: "trial-results" }, h("h3", null, session?.phase === "encerrado" ? "Votação encerrada" : "Votos recebidos"), ...(people.map(p => ({ p, n: counts[p.id] || 0 })).filter(x => x.n > 0).sort((a, b) => b.n - a.n).map(({ p, n }) => h("div", { key: p.id }, h("span", null, p.name || p.player), h("b", null, n + " voto(s)")))), votes.length === 0 && h("p", null, session?.phase === "encerrado" ? "Nenhum voto registrado." : "Os votos dos jogadores ficam ocultos durante a votação.")),
        error && h("p", { className: "trial-error" }, error),
        h("footer", { className: "trial-foot" }, h("span", null, "SALA PROTEGIDA PELA CAMPANHA"), h("button", { onClick: () => logout().catch(() => {}) }, "Sair da conta")),
      ),
    ),
    ),
  );
}

const root = createRoot(document.getElementById("tribunal-root"));
root.render(h(App));

