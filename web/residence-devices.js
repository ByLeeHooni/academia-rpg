// Mesh coordinates stay attached to the fixture when a floor is moved or rotated.
const kinds = [
  "",
  "planter",
  "palm",
  "washer",
  "arcade",
  "nightstand",
  "monitor",
  "camera",
  "clock",
  "terminal",
  "billiard",
  "copperware",
  "lounge",
  "low_table",
  "bedside",
  "vault",
];
export function fixtureType(mesh) {
  const name = mesh.userData.fixture
    ?.slice(6)
    .replace(/^billiard_.+$/, "billiard");
  return Math.max(0, kinds.indexOf(name));
}

export const detailVertex = `
#ifdef LIVING
 fixturePoint=position.xzy*25.;
 if(kind==1 || kind==2) {
   // Keep soil and stems pinned. Each crown has its own phase and flex.
   vec2 shift=(modelMatrix*vec4(0.,0.,0.,1.)).xz;
   float phase=dot(shift,vec2(1.71,3.97))+.24*fixturePoint.x;
   float flex=smoothstep(11.6,33.,fixturePoint.z);
   pos.xz+=flex*vec2(.013*sin(tick*1.31+phase)+.005*sin(tick*2.24+phase),
                       .009*sin(tick*1.06+phase+1.9));
 }
#endif
`;

export const detailHeader = `
#ifdef LIVING
 varying vec3 fixturePoint;
 uniform int kind;
 uniform vec4 device;
 uniform float clockTime;
 float stripe(float x, float r) {
    return 1.-smoothstep(r,r+max(.002,fwidth(x)),abs(x));
 }
 float hand(vec2 p,float a,float r,float width){
   vec2 d=vec2(sin(a),cos(a));
   return stripe(length(p-d*clamp(dot(d,p),-.58,r)),width);
 }
#endif
`;

export const detailSurface = `
#ifdef LIVING
 vec3 f=fixturePoint;
 // +Y faces the observer in plan space, X increases to the observer's left.
 vec2 v=vec2(f.x,f.z);
 float fres=pow(max(0.,rim),3.);
 if(kind==1 || kind==2) {
   if(f.z>11.){
     lighting+=vec3(.14,.21,.078)*(.38+.62*abs(n.y));
     reflectedLight+=vec3(.018,.044,.009)*fres;
   }
 } else if(kind==3){
   // Cloth moving behind a stationary glass porthole, with fixed reflections.
   vec2 p=(v-vec2(0.,19.))/8.16;
   float r=length(p);
   if(f.y>17.92 && r<.99 && c.r<.19){
      float a=atan(p.y,p.x+.0001)+device.x;
      vec2 q=r*vec2(sin(a),cos(a));
      float folds=noise2(q*4.)+.27*noise2(q*9.);
      vec3 drum=mix(vec3(.016,.034,.081),vec3(.23,.42,.46),smoothstep(.43,.82,folds));
      c=mix(c,drum*(1.-.69*r*r),.33+.67*device.y);
      reflectedLight+=vec3(.12,.29,.38)*(.09+fres+.38*stripe(p.y-p.x*.4-.34,.054));
   }
   if(f.z>33.8 && f.z<35.55 && f.y>17.04 && f.x>5. && f.x<13.)
     reflectedLight+=vec3(.019,.75,.57)*device.y*step(f.x,5.9+device.x*1.14);
 } else if(kind==4){
   vec2 p=(v-vec2(0.,35.))/8.;
   if(f.y>2.07 && f.y<2.13 && max(abs(p.x),abs(p.y))<1.001){
     p*=1.+dot(p,p)*.042;
     float d=length(p);
     bool alt=plan.x>1153.;
     vec3 neon=alt ? vec3(1.,.103,.36) : vec3(.03,.93,.87);
     vec3 gold=vec3(1.,.59,.052);
     vec3 crt=vec3(.008,.009,.039)+neon*.047*(1.-smoothstep(.28,1.1,d));
     float grid=max(stripe(fract(p.x*5.+.5)-.5,.012),stripe(fract(p.y*5.+.5)-.5,.012));
     crt+=neon*grid*.065;
     float aim=alt ? max(abs(p.x),abs(p.y)) : d;
     crt+=neon*(stripe(aim-.52,.009)+.46*stripe(aim-.47,.006)+.42*stripe(aim-.31,.005));
     crt+=gold*stripe(aim-.136,.019);
     float bar=alt ? p.y : p.x;
     float along=alt ? p.x : p.y;
     crt+=gold*stripe(bar,.005)*step(.21,abs(along))*step(abs(along),.73);
     float delta=bar-device.x*.74;
     crt+=vec3(1.,.13,.085)*(.32*exp(-abs(delta)*29.)+stripe(delta,.014))*step(abs(along),.56);
     if(abs(p.y-.81)<.048 && abs(p.x)<.74) {
       float i=(p.x+.74)/.296;
       crt+=mix(neon*.16,gold,step(floor(i)+.5,device.y))*step(.09,fract(i));
     }
     if(abs(p.y+.81)<.032 && abs(p.x)<.75)
       crt+=neon*step(.3,fract(p.x*16.))*(.48+.43*sin(9.*p.x+tick*3.));
     crt+=abs(device.w)*(device.w>0. ? vec3(.045,.74,.32) : vec3(.59,.01,.036))*.49;
     float scan=.92+.08*cos(p.y*220.)*(1.-smoothstep(.005,.017,fwidth(p.y)));
     lighting=vec3(0.);
     reflectedLight=crt*scan*(1.-smoothstep(.84,1.26,d)*.68)+vec3(.055,.045,.096)*stripe(p.y-p.x*.52-.54,.16);
   }
   if(f.z>24.28 && f.z<25. && f.x>0. && f.y>6.) reflectedLight+=tint*(.54+.34*cos(tick*3.-f.x));
 } else if(kind==5){
    vec2 p=(v-vec2(1.74,17.04))/vec2(2.75,.765);
    if(f.y>2.34 && f.y<2.38 && max(abs(p.x),abs(p.y))<1.002){
      float scale=stripe(fract(p.x*10.+.5)-.5,.038)*step(.11,p.y)*step(p.y,.38+.4*step(.94,cos(p.x*15.708)));
      float dial=stripe(p.y+.08,.025)+scale;
      float needle=abs(p.x-(-.84+.49*device.x));
      reflectedLight=vec3(.67,.93,.78)*dial*(.34+.48*device.y)+
         vec3(.037,.33,.26)*device.y*(.9-.6*p.y*p.y)+vec3(.98,.025,.001)*stripe(needle,.022);
    }
    if(f.y>2.49 && abs(f.x-1.77)<1.25 && f.z<15.43 && f.z>14.86)
      reflectedLight+=vec3(.71,.26,.024)*step(abs(f.x-.91-(device.x-1.)*.86),.32)*device.y;
 } else if(kind==6){
    vec2 p=(v-vec2(0.,10.))/vec2(9.67,6.);
    if(f.y>6.65 && f.y<6.74 && max(abs(p.x),abs(p.y))<1.){
      float line=fract(p.y*.5+tick*.21);
      reflectedLight+=vec3(.04,.079,.12)*(.34+.42*fres+.29*exp(-line*24.));
      if(device.y>.5) {
        // A broadcast ident on the CRT glass. Per-monitor power is local.
        vec2 q=p*vec2(1.61,1.);
        float angle=atan(q.y,q.x+.0001);
        float r=length(q);
        float motif=max(0.,.57+.43*cos(angle*8.+tick*.34));
        float rays=smoothstep(.93,.994,cos(angle*48.+tick*.32));
        vec3 screen=mix(vec3(.022,.003,.021),vec3(.41,.009,.064),max(0.,1.-r*.58));
        screen+=vec3(.92,.49,.15)*(stripe(r-.71,.012)+stripe(r-.76,.006)
              +step(r,.16+.42*pow(motif,2.))*step(.11,r)+rays*.33*step(.81,r));
        screen+=vec3(.5,.28,.09)*stripe(abs(q.y)-.85,.009);
        screen*=.88+.09*cos(q.y*128.)+.04*cos(q.y*21.+tick*3.);
        lighting*=.33;
        reflectedLight+=screen;
      }
      if(level>=30.)reflectedLight+=vec3(.17,.04,.11)*hash(floor(p*124.)+floor(tick*15.));
    }
    if(f.y>7.32 && tint.r>.64 && device.y<.5)reflectedLight+=vec3(1.,.03,.067)*(.73+.23*sin(tick*2.));
 } else if(kind==7){
    if(f.x>2.27 && f.y>5. && tint.r>.7 && tint.b<.15)reflectedLight+=vec3(.94,.024,.04)*(.32+.68*smoothstep(.3,.56,sin(tick*2.4)));
    if(f.y>8.86)reflectedLight+=vec3(.066,.17,.24)*(.44+fres);
 } else if(kind==8){
    if(abs(f.y-1.6)<.012) {
       vec2 p=f.xz-vec2(0.,8.8);
       c=mix(c,vec3(.009,.006,.018),max(hand(p,clockTime*.008726646,4.1,.19),hand(p,clockTime*.10471976,6.2,.136)));
    }
 } else if(kind==9 || kind==14){
    if((kind==9 && f.y>1.21 && f.z>6.) || (kind==14 && f.y>2.24 && f.z>23.)) {
       float beat=fract((f.x+9.)/18.+tick*.83);
       reflectedLight+=tint*(.48+1.68*exp(-beat*9.));
    }
 } else if(kind==15){
    if(tint.r>tint.g*3. && tint.r>.4)reflectedLight+=vec3(.66,.006,.012)*(.37+.25*cos(tick*2.4));
 } else if(kind==10){
    vec3 bn=normalize(f.xzy);
    float spot=max(0.,dot(bn,normalize(vec3(.24,1.,.15)-sight)));
    c=mix(tint,c,.16);
    lighting*=.55;
    reflectedLight=.68*vec3(1.,.92,.76)*pow(spot,64.)+vec3(.095,.134,.19)*fres;
 } else if(kind==11){
    vec2 arm=f.x< -9. ? vec2(-18.,38.) : f.x>8. ? vec2(17.4,40.) : vec2(-.8,35.);
    vec2 u=f.xz-arm;
    if(length(u)<(arm.x< -9.?6.5:arm.x>8.?6.:8.1)){
      float brush=sin(length(u)*32.)*(1.-smoothstep(.025,.119,fwidth(length(u))));
      float shin=pow(abs(dot(normalize(u+.0001),normalize(vec2(.35,.71)+sight.xy))),11.);
      reflectedLight+=vec3(.28,.23,.175)*(.057+.42*shin+.04*brush+fres*.53);
    }
 } else if(kind==12 || kind==13){
    vec2 u=kind==12 ? f.xy-vec2(6.18,-2.38) : f.xy-vec2(f.x< -13.?-18.:-8.,1.);
    float z=f.z-(kind==12?17.02:11.08);
    if(length(u)<1.77 && abs(z-2.43)<.013){
      reflectedLight+=vec3(.33,.178,.062)*(.15+.83*stripe(length(u-vec2(.55,.0))-1.22,.028)+fres);
    }
 }
#endif
`;
