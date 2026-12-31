import {useEffect,useState} from "react";
import {db,doc,collection,onSnapshot,setDoc} from "./firebase/firebase.js?v=session2";
import {runTransaction,serverTimestamp} from "./transport.js";

export function balance(value,kind){
  const cost={agree:3,duel:6}[kind];
  if(!cost || !Number.isFinite(value) || value<cost) throw Error("Concentração insuficiente.");
  return value-cost;
}

function participants(cards, campaign) {
  const members = new Set([campaign?.ownerUid, ...(campaign?.members || [])]);
  const unique = new Map();
  for(const card of cards){
    if(card.memorial || !card.ownerUid || !members.has(card.ownerUid) || unique.has(card.ownerUid))continue;
    unique.set(card.ownerUid,card);
  }
  return [...unique.values()];
}

export function useCourt({spectator,user,seats,campaign,session,campaignId,sessionId,selectedCard,isMaster,setError,busy,setBusy}){
  const [stage,setStage]=useState(null), [players,setPlayers]=useState({});
  const [confirmations,setConfirmations]=useState(null);
  const room=db && doc(db,"campaigns",campaignId||"-","tribunals",sessionId||"-");
  const state=room && doc(room,"live","state");
  const uid=user?.uid;
  useEffect(()=>{
    if(!uid || !session?.id)return;
    const fail=e=>setError(e.message);
    const off=onSnapshot(state,s=>setStage(s.data({serverTimestamps:"estimate"})||null),fail);
    const stop=onSnapshot(collection(room,"participation"),rows=>setPlayers(Object.fromEntries(rows.docs.map(s=>[s.id,s.data()]))),fail);
    // The first snapshot is history. Later snapshots can repeat the same events.
    let seen;
    const unsubscribe=onSnapshot(doc(room,"live","affirmations"),snap=>{
      const data=snap.data()||null,events=data?.events||[];
      const ids=events.map(e=>[e.at,e.turn,e.actor,e.target].join("/"));
      if(seen && ids.some((id,i)=>!seen.has(id) && Date.now()-events[i].at<4500))
        window.DsrfSound.play("021","affirm");
      seen=new Set(ids);
      setConfirmations(data);
    },fail);
    return ()=>{off();stop();unsubscribe()};
  },[uid,session?.id]);
  const perform=async fn=>{
    if(busy)return;
    setBusy(true);setError("");
    try{await fn()}catch(e){setError(e.message)}finally{setBusy(false)}
  };
  const round=stage?.round || "initial";
  const readyForRound=entry=>entry?.key===round && entry.choice==="ready";
  const roster=participants(seats,campaign).map(card=>({
    ...card,ready:readyForRound(players[card.ownerUid]),master:card.ownerUid===campaign.ownerUid
  }));
  const readyCount=roster.filter(p=>p.ready).length;
  const allReady=roster.length>0 && readyCount===roster.length;
  const inRoster=!spectator && roster.some(p=>p.ownerUid===uid);
  const canStart=session?.phase==="preparacao" && (allReady || (isMaster && seats.length===0));
  function phase(next){
    if(!isMaster || (next==="debate" && !canStart))return;
    return perform(()=>runTransaction(db,async batch=>{
      const opening=next==="debate";
      if(opening){
        // Recheck the round and every confirmation in the same versioned commit.
        const [current,live,...votes]=await Promise.all([
          batch.get(room),batch.get(state),
          ...roster.map(p=>batch.get(doc(room,"participation",p.ownerUid)))
        ]);
        if(current.data()?.phase!=="preparacao" || (live.data()?.round||"initial")!==round ||
           votes.some(v=>!readyForRound(v.data())))
          throw Error("A lista de espera mudou. Confira as confirmações.");
      }
      batch.update(room,{phase:next,updatedAt:Date.now(),
        currentSpeakerId:opening?(session.currentSpeakerId??session.currentSpeakerUid??""):"",
        debateOpenedAt:opening?serverTimestamp():null});
      batch.set(state,{voteStart:next==="votacao"?serverTimestamp():stage?.voteStart||null,round:crypto.randomUUID(),start:serverTimestamp(),kind:"phase"});
    }));
  }
  const duel=session?.phase==="debate" && stage?.kind==="duel";
  function affirm(target,turn){
    if(spectator || !selectedCard || duel || session.phase!=="debate")return;
    if(!target || !turn)return setError("Aguarde alguém começar a falar.");
    if(target.ownerUid===uid)return setError("Escolha a fala de outro jogador.");
    if(!(selectedCard.character?.stamina?.value>=1))return setError("Você precisa de 1 ponto de Concentração.");
    return perform(async ()=>{
      try{
        await setDoc(doc(room,"live","affirmations"),{actor:selectedCard.id,target:target.id,turn});
      }catch{
        throw Error("Não foi possível afirmar. Confira a fala atual e sua Concentração.");
      }
    });
  }
  function react(kind,target){
    if(spectator || seats.find(p=>p.id===target)?.memorial)return;
    const actor=selectedCard?.id;
    const other=seats.find(p=>p.id===target);
    if(kind==="duel" && (!other?.ownerUid || other.ownerUid===uid || selectedCard?.ownerUid!==uid))
      return setError("Desafie uma ficha viva de outro jogador.");
    if(!actor)return setError("Escolha sua ficha antes de agir.");
    if(!target || actor===target)return setError("Selecione outro personagem nos pontos abaixo do nome.");
    return perform(()=>runTransaction(db,async tx=>{
      const card=doc(db,"cards",actor);
      const live=(await tx.get(state)).data();
      if(live?.kind==="duel" || live?.round!==stage?.round || (await tx.get(room)).data()?.phase!=="debate")throw Error("A etapa mudou. Confira a sala.");
      const data=(await tx.get(card)).data();
      if(data?.character?.camp!==campaignId)throw Error("Esta ficha saiu da campanha.");
      const value=balance(data?.character?.stamina?.value,kind);
      tx.update(card,{"character.stamina.value":value});
      tx.set(state,{actor,target,kind,at:serverTimestamp()},{merge:true});
    }));
  }
  function participate(choice){
    if(!inRoster || !selectedCard)return;
    const key=duel?stage.at:stage?.round||"initial";
    return perform(async()=>{
      await setDoc(doc(room,"participation",uid),{choice,key,characterId:selectedCard.id});
      if(choice==="ready" || choice==="wait")window.DsrfSound.play(choice==="ready"?"001":"004");
    });
  }
  function finish(){
    if(!isMaster || !duel)return;
    return perform(()=>runTransaction(db,async tx=>{
      const s=(await tx.get(state)).data();
      if(s?.kind!=="duel" || !s.at.isEqual(stage.at))throw Error("Duelo já encerrado.");
      tx.set(state,{round:crypto.randomUUID(),kind:"resume",start:serverTimestamp()});
    }));
  }
  const key=duel?stage.at.toMillis():stage?.round||"initial";
  const entries=Object.entries(players).flatMap(([owner,p])=>{
    if((p.key?.toMillis?.()??p.key)!==key)return [];
    const card=seats.find(s=>s.id===p.characterId && s.ownerUid===owner && !s.memorial);
    if(!card || seats.some(s=>s.ownerUid===owner && [stage?.actor,stage?.target].includes(s.id)))return [];
    return [{...p,name:card.name||card.player}];
  });
  return {entries,affirm,confirmations,spectator,roster,readyCount,canStart,inRoster,stage,phase,duel,react,participate,finish,choice:(players[uid]?.key?.toMillis?.()??players[uid]?.key)===key?players[uid].choice:"",count:c=>entries.filter(p=>p.choice===c).length};
}
