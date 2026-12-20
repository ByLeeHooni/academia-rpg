import {OPENING_MS} from "./trial-opening.js";
import {useEffect,useState} from "react";
import {db,doc,collection,onSnapshot,setDoc} from "./firebase/firebase.js?v=session2";
import {runTransaction,serverTimestamp,writeBatch} from "./transport.js";

export function balance(value,kind){
  const cost={agree:3,duel:6}[kind];
  if(!cost || !Number.isFinite(value) || value<cost) throw Error("Concentração insuficiente.");
  return value-cost;
}

export function useCourt({user,session,campaignId,sessionId,selectedCard,isMaster,setError,busy,setBusy}){
  const [stage,setStage]=useState(null), [players,setPlayers]=useState({});
  const [seconds,setSeconds]=useState(900);
  const room=db && doc(db,"campaigns",campaignId||"-","tribunals",sessionId||"-");
  const state=room && doc(room,"live","state");
  const uid=user?.uid;
  useEffect(()=>{
    if(!uid || !session?.id)return;
    const fail=e=>setError(e.message);
    const off=onSnapshot(state,s=>setStage(s.data({serverTimestamps:"estimate"})||null),fail);
    const stop=onSnapshot(collection(room,"participation"),rows=>setPlayers(Object.fromEntries(rows.docs.map(s=>[s.id,s.data()]))),fail);
    return ()=>{off();stop()};
  },[uid,session?.id]);
  const perform=async fn=>{
    if(busy)return;
    setBusy(true);setError("");
    try{await fn()}catch(e){setError(e.message)}finally{setBusy(false)}
  };
  function phase(next){
    if(!isMaster)return;
    return perform(async()=>{
      const batch=writeBatch(db);
      const opening=next==="debate";
      batch.update(room,{phase:next,updatedAt:Date.now(),
        currentSpeakerId:opening?(session.currentSpeakerId??session.currentSpeakerUid??""):"",
        debateOpenedAt:opening?serverTimestamp():null});
      batch.set(state,{introMs:opening?OPENING_MS:0,voteStart:next==="votacao"?serverTimestamp():stage?.voteStart||null,round:crypto.randomUUID(),start:serverTimestamp(),duration:next==="debate"?seconds:next==="encerrado"?0:30,kind:"phase"});
      await batch.commit();
    });
  }
  const duel=session?.phase==="debate" && stage?.kind==="duel";
  function react(kind,target){
    const actor=selectedCard?.id;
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
    const key=duel?stage.at:stage?.round||"initial";
    return perform(()=>setDoc(doc(room,"participation",uid),{choice,key}));
  }
  function finish(){
    if(!isMaster || !duel)return;
    return perform(()=>runTransaction(db,async tx=>{
      const s=(await tx.get(state)).data();
      if(s?.kind!=="duel" || !s.at.isEqual(stage.at))throw Error("Duelo já encerrado.");
      const elapsed=s.start?Math.max(0,(s.at.toMillis()-s.start.toMillis()-(s.introMs||0))/1000):0;
      tx.set(state,{round:crypto.randomUUID(),kind:"resume",start:serverTimestamp(),duration:Math.max(0,Math.ceil((s.duration??seconds)-elapsed))});
    }));
  }
  const key=duel?stage.at.toMillis():stage?.round||"initial";
  const entries=Object.values(players).filter(p=>(p.key?.toMillis?.()??p.key)===key);
  return {stage,seconds,setSeconds,phase,duel,react,participate,finish,choice:(players[uid]?.key?.toMillis?.()??players[uid]?.key)===key?players[uid].choice:"",count:c=>entries.filter(p=>p.choice===c).length};
}
