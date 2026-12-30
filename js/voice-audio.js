import React,{useState,useEffect,useRef} from "react";
import {joinVoice} from "./voice-room.js?v=call2";
const h=React.createElement;
const defaults={noise:true,echo:true,auto:false,filter:true,gain:100,gate:-48,mode:"auto",device:""};
const presets={
  Natural:[0,0,0,0],Narrador:[-3,-2,0,8],Mascote:[5,5,0,0],
  "Máquina":[-2,4,72,9],Sombra:[-6,-5,22,25],Fantasma:[3,-3,15,38],Rádio:[1,9,15,4]
};
const neutral={name:"Natural",pitch:0,tone:0,metal:0,delay:0};
function read(key){
  try{return JSON.parse(localStorage.getItem(key))||{}}catch{return {}}
}
export function useCourtAudio({uid,sessionId,campaignId,isMaster,session,npcId,selectedCard,seats,dummy}){
  const id="dsrf.voice.2."+uid;
  const [saved,save]=useState(()=>read(id)),[message,warn]=useState("");
  const [link,setLink]=useState(null),[status,setStatus]=useState("");
  const current=(!isMaster?"normal":npcId||"judge");
  const options={...defaults,...saved.mic};
  const voices=isMaster?saved.voices||{}:{};
  const cast=isMaster?[["judge","Monokuma"],...seats.filter(p=>p.ownerUid===uid&&!p.memorial).map(p=>[p.id,p.name]),...(dummy?[[dummy.id,dummy.name]]:[])]:[];
  function change(mic,key,patch){
    const next=key?{...saved,voices:{...voices,[key]:{...neutral,...voices[key],...patch}}}:{...saved,mic:{...options,...mic}};
    save(next);
    try{localStorage.setItem(id,JSON.stringify(next))}catch{warn("Ajustes temporários neste navegador.")}
  }
  function connect(){
    if(link){link.close();setLink(null);setStatus("");return}
    setStatus("Conectando…");
    try{
      const room=joinVoice("campaigns/"+campaignId+"/tribunals/"+sessionId,(n,failed,relay)=>{
        if(n===-2){setStatus("Reconectando ao áudio…");return}
        if(n<0){setLink(null);setStatus("Conexão encerrada. Entre novamente.");return}
        setStatus(n+" conectado"+(n===1?"":"s")+" além de você"+(relay?" · "+relay+" via servidor":"")+(failed?" · Falha de conexão com um participante":""));
      });
      setLink(room);
    }catch{setStatus("Áudio online indisponível neste navegador.")}
  }
  useEffect(()=>()=>link?.close(),[link]);
  useEffect(()=>{if(session.phase!=="debate" && link){link.close();setLink(null);setStatus("")}},[session.phase,link]);
  return {uid,options,change,voices,current,cast,fx:voices[current]||neutral,link,status,connect,message,isMaster};
}

export async function microphone(job,opt,fx,local,levels){
  const ctx=job.ctx=job.link?.ctx||new AudioContext();
  await ctx.resume();
  if(job.closed)return;
  const stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:opt.echo,noiseSuppression:opt.noise,
    autoGainControl:opt.auto,channelCount:1,...(opt.device?{deviceId:{exact:opt.device}}:{})}});
  if(job.closed){stream.getTracks().forEach(t=>t.stop());return}
  job.stream=stream;
  stream.getAudioTracks()[0].onended=job.stop;
  const source=ctx.createMediaStreamSource(stream);
  const high=ctx.createBiquadFilter(); high.type="highpass";
  const gain=ctx.createGain(),meter=ctx.createAnalyser();meter.fftSize=1024;
  const tone=ctx.createBiquadFilter();tone.type="highshelf";tone.frequency.value=1600;
  const wet=ctx.createGain(),delay=ctx.createDelay();delay.delayTime.value=.155;
  const limiter=ctx.createDynamicsCompressor();limiter.threshold.value=-10;limiter.ratio.value=8;
  const gate=ctx.createGain();gate.gain.value=0;
  job.gate=gate;
  // No direct microphone route to speakers. Local monitoring is explicitly enabled in settings.
  const nodes=job.nodes=[source,high,gain,meter,tone,wet,delay,limiter,gate];
  source.connect(high).connect(gain).connect(meter);
  let dsp;
  if(job.master)try{
    if(!ctx.courtModule)ctx.courtModule=ctx.audioWorklet.addModule(new URL("./voice-dsp.js",import.meta.url));
    await ctx.courtModule;
    if(job.closed)return;
    dsp=new AudioWorkletNode(ctx,"court-voice",{outputChannelCount:[1]});nodes.push(dsp);
    meter.connect(dsp).connect(tone);
  }catch{ctx.courtModule=null;dsp=null}
  if(!dsp&&!job.closed)meter.connect(tone);
  if(job.closed)return;
  tone.connect(limiter);tone.connect(delay).connect(wet).connect(limiter);
  // Keep the beginning of a word while the detector samples the mic.
  if(opt.mode==="auto"){
    const lead=ctx.createDelay(.1);lead.delayTime.value=.04;
    nodes.push(lead);limiter.connect(lead).connect(gate);
  }else limiter.connect(gate);
  if(local)gate.connect(ctx.destination);
  else if(job.link)gate.connect(job.link.output);
  job.adjust=(o,f)=>{
    opt=o;
    high.frequency.value=o.filter?95:15;
    gain.gain.setTargetAtTime(o.gain/100,ctx.currentTime,.015);
    tone.gain.value=f.tone;
    wet.gain.value=f.delay/100;
    dsp?.port.postMessage(f);
  };
  job.adjust(opt,fx);
  const buffer=new Float32Array(meter.fftSize);
  let last=-1000,active=false,passing=false;
  // Open push-to-talk on the input event, even during a slow render frame.
  job.updateGate=()=>{
    const pass=!!(local?active:job.manual||(opt.mode==="auto" && active));
    if(passing===pass)return;
    passing=pass;
    gate.gain.setTargetAtTime(pass?(local ? .52:1):0,ctx.currentTime,pass ? .004:.018);
  };
  job.updateGate();
  job.timer=setInterval(()=>{
    meter.getFloatTimeDomainData(buffer);
    let sum=0;
    for(const v of buffer)sum+=v*v;
    const db=10*Math.log10(sum/buffer.length+1e-10),now=performance.now();
    if(db>opt.gate-(active?4:0))last=now;
    active=now-last<620;
    levels(active,db);
    job.updateGate();
  },25);
}
export function disposeMic(job){
  if(!job)return;
  job.closed=true;clearInterval(job.timer);
  job.stream?.getTracks().forEach(t=>t.stop());
  for(const node of job.nodes||[])node.disconnect();
  if(!job.link)job.ctx?.close().catch(()=>{});
}

const icons={
  settings:"M3 6h4m4 0h10M3 12h11m4 0h3M3 18h2m4 0h12M7 4h4v4H7zM14 10h4v4h-4zM5 16h4v4H5z",
  close:"M5 5l14 14M19 5L5 19",
  video:"M2 4h20v13H2zM12 17v4m-5 0h10",
  voice:"M9 6a3 3 0 016 0v6a3 3 0 01-6 0zM5 11v1a7 7 0 0014 0v-1M12 19v3m-4 0h8",
  effects:"M2 10v4m4-8v12m4-15v18m4-13v8m4-11v14m4-9v4",
  phones:"M3 15v-3a9 9 0 0118 0v3M3 13h4v8H5a2 2 0 01-2-2zM21 13h-4v8h2a2 2 0 002-2z",
  stop:"M5 5h14v14H5z",
  reset:"M4 4v6h6M4 10a8 8 0 118 10 8 8 0 01-7-4",
  down:"M6 9l6 6 6-6",
  room:"M5 9v6M9 5v14m4-12v10m4-7v4m4-6v8"
};
export function icon(id){
  return h("svg",{width:19,height:19,viewBox:"0 0 24 24","aria-hidden":true,fill:"none",stroke:"currentColor",strokeWidth:1.8,strokeLinecap:"round",strokeLinejoin:"round"},h("path",{d:icons[id]}));
}
export function VoicePanel({audio:a,session,effects,canSpeak}){
  const opt=a.options,[key,select]=useState(a.current),fx=a.voices[key]||neutral;
  const [devices,list]=useState([]),[monitor,setMonitor]=useState(false),[error,fail]=useState("");
  const job=useRef(null),bar=useRef(null);
  const refresh=()=>navigator.mediaDevices?.enumerateDevices().then(d=>list(d.filter(x=>x.kind==="audioinput"))).catch(()=>{});
  function stop(){disposeMic(job.current);job.current=null;if(bar.current)bar.current.value=-75;setMonitor(false)}
  function test(){
    if(job.current)return stop();
    fail("");setMonitor(true);
    const j=job.current={master:a.isMaster,stop};
    microphone(j,opt,fx,true,(_,db)=>{if(bar.current)bar.current.value=db})
      .then(()=>{if(job.current===j)refresh()}).catch(()=>{if(job.current===j){stop();fail("Confira o dispositivo e a permissão de microfone.")}});
  }
  useEffect(()=>{refresh();const hide=()=>{if(document.hidden)stop()};
    document.addEventListener("visibilitychange",hide);
    return ()=>{document.removeEventListener("visibilitychange",hide);disposeMic(job.current)};
  },[]);
  useEffect(()=>{job.current?.adjust?.(opt,fx)},[opt.gain,opt.gate,opt.filter,fx,key]);
  const field=(name,control)=>h("label",{className:"audio-field"},name,control);
  const slider=(name,k,min,max,unit,effect=false)=>{
    const val=(effect?fx:opt)[k];
    return h("label",{className:"audio-range"},name,h("output",null,val+unit),
      h("input",{type:"range",name:k,min,max,value:val,style:{"--fill":100*(val-min)/(max-min)+"%"},"aria-label":name,onChange:e=>{
        const v=+e.target.value;
        if(effect)a.change(null,key,{[k]:v,name:"Personalizada"});else a.change({[k]:v});
      }}));
  };
  const check=(label,k)=>h("label",{className:"audio-check"},label,h("input",{type:"checkbox",role:"switch",name:k,checked:opt[k],
    onChange:e=>{if(k!=="filter")stop();a.change({[k]:e.target.checked})}}));
  const choices=(items,value,fn)=>h("span",{className:"select-wrap"},h("select",{value,onChange:e=>fn(e.target.value)},...items.map(([k,n])=>h("option",{value:k,key:k},n))),icon("down"));
  const reset=()=>{
    if(effects)a.change(null,key,neutral);
    else {stop();a.change(defaults)}
  };
  const heading=h("div",{className:"mix-heading"},h("h3",null,effects?"Voz do personagem":"Entrada"),
    h("button",{className:"mix-reset",onClick:reset,title:effects?"Restaurar voz natural":"Restaurar padrões do microfone"},icon("reset"),"Restaurar"));
  return h(React.Fragment,null,
    h("div",{key:effects?"fx":"mic",className:"mix-body"},
      !effects && session.phase==="debate" && h("section",{className:"voice-join","data-live":!!a.link},
        h("div",null,icon("room"),h("strong",null,"Áudio da sala"),
          h("button",{className:"join-audio",onClick:()=>{stop();a.connect()}},a.link?"Sair":"Entrar no áudio")),
        h("small",{role:"status"},a.status||(a.link?"Conectando…":"Você entra com o microfone desligado.")),
        h("p",null,a.link?(canSpeak?"Ative o microfone na barra de fala para transmitir.":"Você está apenas ouvindo."):"Conexão direta entre participantes, com endereço de rede visível. Se falhar, o servidor da campanha retransmite a voz sem gravar.")),
      heading,
      !effects?h(React.Fragment,null,
        field("Microfone",choices([["","Padrão do sistema"],...devices.filter(d=>d.deviceId && d.deviceId!=="default").map((d,i)=>[d.deviceId,d.label||"Microfone "+(i+1)])],opt.device,v=>{stop();a.change({device:v})})),
        field("Modo de fala",choices([["auto","Ativação por voz"],["ptt","Pressione para falar · Espaço"]],opt.mode,mode=>a.change({mode}))),
        slider("Ganho","gain",0,250,"%"),slider("Limiar de ruído","gate",-65,-12," dB"),
        h("h3",null,"Tratamento de áudio"),
        h("div",{className:"mix-switches"},check("Reduzir ruído","noise"),check("Cancelar eco","echo"),check("Filtro de graves","filter"),check("Ganho auto.","auto"))
      ):a.isMaster && h("section",{className:"voice-fx"},
        field("Personagem",choices(a.cast,key,select)),
        field("Estilo",choices([...Object.keys(presets).map(n=>[n,n]),...(fx.name==="Personalizada"?[[fx.name,fx.name]]:[])],fx.name,name=>{
          if(!presets[name])return;
          const [pitch,tone,metal,delay]=presets[name];a.change(null,key,{name,pitch,tone,metal,delay});
        })),
        slider("Altura","pitch",-9,9," st",true),slider("Brilho","tone",-12,12," dB",true),
        slider("Robô","metal",0,100,"%",true),slider("Eco","delay",0,50,"%",true),
        h("small",null,"Os ajustes ficam salvos neste navegador. Assuma o personagem no painel de NPCs para usar a voz."))),
    h("footer",{className:"monitor-strip"},
      h("div",null,h("strong",null,"Nível de entrada"),h("meter",{ref:bar,min:-75,max:0,low:-55,high:-5,optimum:-18,value:-75,"aria-label":"Volume de entrada"})),
      h("button",{className:"monitor-voice","aria-pressed":monitor,onClick:test},icon(monitor?"stop":"phones"),monitor?"Parar teste":"Ouvir minha voz"),
      h("small",{role:"status"},error||a.message||"Use fones. Só você ouve o teste.")));
}
