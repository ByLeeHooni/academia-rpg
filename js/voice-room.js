import {auth} from "./firebase/firebase.js?v=session2";

// The socket carries only connection metadata. Audio flows directly between participants.
export function joinVoice(room,notify){
  const ctx=new AudioContext(), output=ctx.createMediaStreamDestination();
  const peers=new Map();
  const socket=new WebSocket((location.protocol==="https:"?"wss://":"ws://")+location.host+"/api/live");
  let closed=false,ready=false;
  const send=p=>{if(socket.readyState===1)socket.send(JSON.stringify(p))};
  const status=()=>notify([...peers.values()].filter(p=>p.pc.connectionState==="connected").length,
    [...peers.values()].some(p=>p.pc.connectionState==="failed"));
  const drop=id=>{
    const p=peers.get(id);
    if(!p)return;
    peers.delete(id);
    p.source?.disconnect();
    if(p.audio)p.audio.srcObject=null;
    p.pc.onconnectionstatechange=null;
    p.pc.close();
    status();
  };
  function create(id){
    const pc=new RTCPeerConnection({iceServers:[{urls:"stun:stun.l.google.com:19302"}]});
    const peer={pc,pending:[]};
    peers.set(id,peer);
    pc.addTrack(output.stream.getAudioTracks()[0],output.stream);
    pc.onicecandidate=e=>{if(e.candidate)send({to:id,candidate:e.candidate})};
    pc.onconnectionstatechange=status;
    pc.ontrack=e=>{
      const stream=new MediaStream([e.track]);
      peer.audio=new Audio();
      peer.audio.muted=true;
      peer.audio.srcObject=stream;
      peer.audio.play().catch(()=>{});
      peer.source=ctx.createMediaStreamSource(stream);
      peer.source.connect(ctx.destination);
    };
    return peer;
  }
  socket.onopen=async()=>{
    try{
      const token=await auth.currentUser.getIdToken();
      if(!closed)socket.send(token);
    }catch{socket.close()}
  };
  socket.onmessage=async e=>{
    if(closed)return;
    const packet=JSON.parse(e.data);
    if(packet===null)return send({join:room});
    if(packet.joined){ready=true;status();return}
    if(packet.left)return drop(packet.left);
    if(!ready || Array.isArray(packet))return;
    const id=packet.offerTo||packet.from;
    if(!id)return;
    const peer=peers.get(id)||create(id),pc=peer.pc;
    try{
      if(packet.offerTo){
        await pc.setLocalDescription(await pc.createOffer());
        send({to:id,description:pc.localDescription});
      }else if(packet.description){
        await pc.setRemoteDescription(packet.description);
        for(const c of peer.pending.splice(0))await pc.addIceCandidate(c);
        if(packet.description.type==="offer"){
          await pc.setLocalDescription(await pc.createAnswer());
          send({to:id,description:pc.localDescription});
        }
      }else if(packet.candidate){
        if(!pc.remoteDescription)peer.pending.push(packet.candidate);
        else await pc.addIceCandidate(packet.candidate);
      }
    }catch{if(!closed){drop(id);notify(peers.size,true)}}
  };
  const timer=setInterval(()=>send({ping:true}),30000);
  function close(){
    if(closed)return;
    closed=true;
    clearInterval(timer);
    socket.close();
    for(const id of peers.keys())drop(id);
    output.stream.getTracks().forEach(t=>t.stop());
    ctx.close().catch(()=>{});
  }
  socket.onclose=()=>{if(!closed){close();notify(-1,true)}};
  ctx.resume().catch(close);
  return {ctx,output,close};
}