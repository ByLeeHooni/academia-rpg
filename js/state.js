/* Estado, persistência, versões, migrações, log de atividades e regras de acesso. */
/* Estado em memória. Os dados vêm da API Rust (js/firebase/database.js). */
const LIB_SEED=()=>{const L=Object.assign({powers:[{name:"Contra-argumento",cat:"Tribunal",cost:"5 Concentração",cd:"1 turno",lvl:1,desc:"Anula uma afirmação falsa durante o Tribunal."}],rit:[{name:"Cartucho de bala",cat:"Pista",loc:"Ginásio",rel:"Vítima",desc:"Encontrado perto do corpo. Calibre incompatível com a arma do suspeito."}],inv:[{name:"E-Handbook",cat:"Geral",qty:1,weight:1,desc:"Terminal de estudante da Academia."},{name:"Faca antiga",cat:"Arma",dmg:"1d4",crit:"x2",qty:1,weight:1}]},{ult:[{name:"Detetive",desc:"Enxerga o que os outros deixam passar."},{name:"Hacker",desc:"Invade qualquer sistema da Academia."},{name:"Médico",desc:"Cuida dos feridos e lê o corpo como um livro."}]});for(const k in L)L[k].forEach(o=>o.id=uid());return L};
let S={chars:[],camps:[],threats:[],lib:{powers:[],rit:[],inv:[],ult:[]},pend:[],log:[],pub:{},tribunals:[],tribunalVotes:{},tribunalMyVotes:{},activeTribunal:null};
const card=id=>S.chars.find(x=>x.id===id)||S.pub[id];
const allCards=()=>{const m=new Map();Object.values(S.pub).forEach(p=>m.set(p.id,p));S.chars.forEach(c=>m.set(c.id,c));return[...m.values()]};
let lf="todos",SN={},pulse="",fresh=0,rolled=0,tabanim=0,aed=false,lk="",mod=null,lt="powers",ct="idc",fsh=false,rt="powers",pendingCardEdit=false,cnt=0,tm,q="";
const isM=()=>!!(window.AC&&AC.gm&&!AC.asPlayer),hit=o=>!q||JSON.stringify(o).toLowerCase().includes(q.toLowerCase());
let saving=Promise.resolve();
function flushCardChanges(){
  if(tm==null)return saving;
  clearTimeout(tm);tm=null;
  const edited=pendingCardEdit;
  pendingCardEdit=false;
  try{diffLog()}catch(e){}
  saving=saving.catch(()=>{}).then(()=>window.AC?AC.persist():undefined);
  const current=saving;
  current.then(()=>{
    if(current===saving&&tm==null){
      $("#sv").textContent="salvo ✓";
      if(edited && window.AC)DsrfSound.play("salvar");
    }
  },e=>{console.error(e);$("#sv").textContent="⚠ erro ao salvar"});
  return current;
}
const save=()=>{clearTimeout(tm);$("#sv").textContent="salvando…";tm=setTimeout(flushCardChanges,400)};

const cur=()=>{const id=location.hash.slice(7);const i=S.chars.findIndex(c=>c.id===id);return i}
const arr=(ci,k)=>ci==="lib"?S.lib[k]:(S.chars[ci][k]=S.chars[ci][k]||[]);
function lg(ci,type,key,text,grp,val){const c=S.chars[ci];if(!c||!c.camp)return;const who=((window.AC&&AC.name)||c.player||c.name)+(isM()?" · Mestre":""),now=Date.now(),L=S.log=S.log||[],l=L[L.length-1];
 if(l&&l.camp===c.camp&&l.who===who&&l.type===type&&l.key===key){l.n++;l.t1=now;l.text=text;l.vals.push(val)}else L.push({id:uid(),uid:(window.AC&&AC.uid)||"",t0:now,t1:now,who,camp:c.camp,type,key,text,grp,n:1,vals:[val]});
 if(L.length>800)L.splice(0,L.length-800)}
function snapC(c){return{vit:(c.vit||[]).map(v=>({n:v.n,c:v.c,m:v.m})),sk:(c.skills||[]).map(k=>({n:k.n,a:k.a,t:k.t,o:k.o})),at:(c.attrs||[]).map(a=>({n:a.n,v:a.v})),pw:(c.powers||[]).map(x=>x.name||""),inv:(c.inv||[]).map(x=>x.name||""),tx:{hist:c.hist||"",notes:c.notes||"",look:c.look||"",pers:c.pers||"",obj:c.obj||""},bd:Object.fromEntries((c.bonds||[]).map(b=>[b.id,b.hearts]))}}
function snapAll(){SN={};S.chars.forEach(c=>SN[c.id]=snapC(c))}
function diffLog(){const TL={hist:"o Histórico",notes:"as Anotações",look:"a Aparência",pers:"a Personalidade",obj:"o Objetivo"};S.chars.forEach((c,ci)=>{const p=SN[c.id],n=snapC(c);SN[c.id]=n;if(!p)return;
 n.vit.forEach((v,j)=>{const o=p.vit[j];if(!o||o.n!==v.n)return;if(v.c!==o.c){const d=v.c-o.c;lg(ci,d>0?"vida":"dano","v:"+v.n+(d>0?"+":"-"),`${d>0?"recuperou":"perdeu"} ${Math.abs(d)} de ${v.n} (${o.c} → ${v.c})`,`${d>0?"recuperou":"perdeu"} ${v.n}`,d)}if(v.m!==o.m)lg(ci,"vida","m:"+v.n,`${v.n} máximo ${o.m} → ${v.m}`,`ajustou o máximo de ${v.n}`,v.m-o.m)});
 n.sk.forEach((k,j)=>{const o=p.sk[j];if(!o){if(k.n)lg(ci,"pericia","sn","adicionou a perícia “"+k.n+"”","adicionou perícias",k.n);return}if(o.t!==k.t||o.o!==k.o||o.a!==k.a||o.n!==k.n)lg(ci,"pericia","s:"+k.n,`alterou a perícia ${k.n} (treino ${o.t} → ${k.t}, outros ${o.o} → ${k.o})`,`alterou ${k.n}`,`${o.t}→${k.t}`)});
 n.at.forEach((a,j)=>{const o=p.at[j];if(o&&o.v!==a.v)lg(ci,"pericia","a:"+a.n,`alterou o atributo ${a.n} (${o.v} → ${a.v})`,`alterou o atributo ${a.n}`,`${o.v}→${a.v}`)});
 n.pw.filter(x=>x&&!p.pw.includes(x)).forEach(x=>lg(ci,"talento","pw:"+x,`adicionou o talento “${x}”`,"adicionou talentos",x));
 n.inv.filter(x=>x&&!p.inv.includes(x)).forEach(x=>lg(ci,"item","iv:"+x,`adicionou o item “${x}”`,"adicionou itens",x));
 for(const k in TL)if(n.tx[k]!==p.tx[k])lg(ci,"historia","h:"+k,`editou ${TL[k]}`,`editou ${TL[k]}`,n.tx[k].length+" car.");
 for(const id in n.bd){const f=card(id),fn=f?f.name:"?";if(p.bd[id]===undefined)lg(ci,"amizade","nb:"+id,`iniciou amizade com ${fn}`,"iniciou amizade",fn);else if(p.bd[id]!==n.bd[id])lg(ci,"amizade","b:"+id,`amizade com ${fn}: ♥ ${p.bd[id]} → ${n.bd[id]}`,`mudou a amizade com ${fn}`,`${p.bd[id]}→${n.bd[id]}`)}})}
function hchk(c,b){const f=card(b.id);if(!f)return;b.lv=b.lv||{};b.claimed=b.claimed||[];S.pend=S.pend||[];
 [...new Set((f.rewards||[]).map(r=>+r.hearts))].forEach(L=>{const rc=b.hearts>=L,st=b.lv[L];
  if(rc&&!st){if(isM())b.lv[L]="ok";else{b.lv[L]="pending";S.pend.push({id:uid(),cid:c.id,uid:AC.uid,fid:f.id,lv:L})}}
  if(!rc&&st==="pending"){delete b.lv[L];S.pend=S.pend.filter(q=>!(q.cid===c.id&&q.fid===f.id&&+q.lv===L))}});
 (f.rewards||[]).forEach(r=>{if(b.hearts<r.hearts&&b.claimed.includes(r.id)){b.claimed=b.claimed.filter(x=>x!==r.id);fxRevoke(c,"rw:"+f.id+":"+r.id);toast(r.name||"Habilidade","Perdida: amizade com "+f.name+" abaixo de "+r.hearts+" ♥",null,0,null,"♥","PERDIDA")}})}
const ownsCard=c=>!!(window.AC&&AC.uid&&c&&c.uid===AC.uid);
const can=c=>ownsCard(c)||campaignAccess(c);
const personalCard=c=>ownsCard(c)||(!!window.AC&&!!AC.uid&&c&&Array.isArray(c.sharedWith)&&c.sharedWith.includes(AC.uid));
const campaignAccess=c=>!!(c && !c._pub && !AC.asPlayer && S.camps.some(o=>o.id===c.camp && o.ownerUid===AC.uid));
const canView=c=>personalCard(c)||campaignAccess(c);
const cidx=()=>{const h=location.hash,id=h.startsWith("#editar-")?h.slice(8):h.startsWith("#campanha-")?h.slice(10):"";return S.camps.findIndex(o=>o.id===id)};

/* Efeitos automáticos: aplicam-se à ficha e são revertidos pela origem (src) */
function fxApply(c,src,effs){c.fx=c.fx||[];c.vit=c.vit||[];c.attrs=c.attrs||[];c.skills=c.skills||[];(effs||[]).forEach(e=>{const v=+e.v||0,t=(e.t||"").trim(),lc=z=>String(z).toLowerCase()===t.toLowerCase();
 if(e.k==="vit"){const x=c.vit.find(z=>lc(z.n));if(x){x.m+=v;x.c=Math.max(0,Math.min(x.m,x.c+(v>0?v:0)));c.fx.push({src,k:"vit",t:x.n,v})}}
 else if(e.k==="attr"){const x=c.attrs.find(z=>lc(z.n));if(x){x.v+=v;c.fx.push({src,k:"attr",t:x.n,v})}}
 else if(e.k==="skb"){const x=c.skills.find(z=>lc(z.n));if(x){x.o=(+x.o||0)+v;c.fx.push({src,k:"skb",t:x.n,v})}}
 else if(e.k==="ska"&&t){const a=Math.max(0,c.attrs.findIndex(z=>String(z.n).toLowerCase()===(e.d||"").trim().toLowerCase()));c.skills.push({n:t,a,t:v,o:0,src})}
 else if(e.k==="item"&&t){const L=((S.lib||{}).inv||[]).find(o=>o.name===t)||{};(c.inv=c.inv||[]).push({...L,id:uid(),name:t,qty:v||+L.qty||1,desc:L.desc||e.d||"",cat:L.cat||"Geral",src})}
 else if(e.k==="tal"&&t){const L=((S.lib||{}).powers||[]).find(o=>o.name===t)||{};(c.powers=c.powers||[]).push({...L,id:uid(),name:t,desc:L.desc||e.d||"",cat:L.cat||"Efeito",src})}})}
function fxRevoke(c,src){(c.fx||[]).filter(z=>z.src===src).forEach(z=>{if(z.k==="vit"){const x=(c.vit||[]).find(y=>y.n===z.t);if(x){x.m-=z.v;x.c=Math.max(0,Math.min(x.m,x.c))}}else if(z.k==="attr"){const x=(c.attrs||[]).find(y=>y.n===z.t);if(x)x.v-=z.v}else if(z.k==="skb"){const x=(c.skills||[]).find(y=>y.n===z.t);if(x)x.o=(+x.o||0)-z.v}});
 c.fx=(c.fx||[]).filter(z=>z.src!==src);["skills","inv","powers","rewards"].forEach(k=>{if(c[k])c[k]=c[k].filter(z=>z.src!==src)})}

