import { academy } from "./academy.js";
import { fixtureType, detailHeader, detailVertex, detailSurface } from "./residence-devices.js";
import { stairRise } from "./stair-height.js";
import { plates } from "./residence-plates.js";
import { fixtures } from "./residence-actions.js";
import * as T from "three";
import { hingedDoors } from "./residence-doors.js";

// A continuous field rendered through the glazing. Sample it in world space,
// so the view follows the eye rather than sticking to individual panes.
const common = `
uniform float level;
uniform float tick;
varying vec3 world;
float hash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx)*.1031);
  p3 += dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}
float noise2(vec2 p) {
  vec2 f=fract(p),i=floor(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
}
`;
const sky = `
void main(){
 vec3 ray=isOrthographic ? vec3(0.,.15,1.) : normalize(world-cameraPosition);
 vec2 uv=ray.xz/max(.03,abs(ray.y));
 float t=level>=30.?0.:tick;
 float cloud=noise2(uv*.42+vec2(t*.021,0.))*.66+noise2(uv*1.3+t*.016)*.22+noise2(uv*3.1)*.12;
 vec3 air=mix(vec3(.72,.93,1.),vec3(.07,.39,.99),smoothstep(0.,.38,ray.y));
 air=mix(air,vec3(1.),smoothstep(.52,.67,cloud)*smoothstep(.025,.10,ray.y));
 vec2 g=cameraPosition.xz+uv*max(.2,cameraPosition.y);
 float grain=noise2(g*vec2(47.,18.)+sin(t*1.4+g.x*1.8)*.7);
 vec3 grass=mix(vec3(.019,.16,.015),vec3(.32,.79,.056),.63*noise2(g*.36)+.37*grain);
 grass=mix(grass,vec3(.46,.78,.25),smoothstep(-.28,0.,ray.y));
 vec3 rgb=mix(grass,air,smoothstep(-.002,.002,ray.y+.014));
 vec2 cell=vec2(atan(ray.z,ray.x),ray.y)*15.;
 float broken=hash(floor(cell));
 if(level>=75. && (level>=100. || (ray.y<0. && broken>.53))){
   vec2 lines=step(vec2(.94),fract(cell));
   rgb=mix(vec3(.014,.008,.039),vec3(1.,.02,.29),max(lines.x,lines.y));
   if(level>=100. && broken>.67)rgb=air.bgr*vec3(.75,.04,.31);
 }
 gl_FragColor=vec4(rgb,1.);
 #include <colorspace_fragment>
}
`;
const interior = `
${detailHeader}
uniform sampler2D proximity;
uniform sampler2D irradiance;
uniform bool baked;
uniform sampler2D lightVolume;
uniform bool volumeReady;
vec3 lightAt(vec3 pos){
  vec2 xy=clamp(pos.xz/vec2(71.68,40.96)+.5,vec2(.002),vec2(.998));
  float f=clamp((pos.y*25.-1.)/5.4,0.,15.);
  vec2 slices=vec2(floor(f),min(15.,floor(f)+1.));
  vec2 u=mod(slices,4.),v=floor(slices*.25);
  vec3 a=texture2D(lightVolume,(xy+vec2(u.x,v.x))*.25).rgb;
  vec3 b=texture2D(lightVolume,(xy+vec2(u.y,v.y))*.25).rgb;
  return mix(a,b,fract(f));
}
#ifdef READING_ROOM
 uniform vec2 roomCenter;
 uniform float roomOff;
 uniform vec2 roomAxis;
 float poolAt(vec2 delta, vec2 radius){
    vec2 unit=delta/radius;
    return exp(-dot(unit,unit));
 }
#endif
uniform mat4 floorInverse;
uniform vec4 dining;

varying vec3 tint;
varying vec3 local;
#ifdef SCHOOL_MAP
 varying vec2 texCoord;
 uniform sampler2D schoolMap;
#endif
void main(){

 vec3 c=tint;
 #ifdef SCHOOL_MAP
   vec4 surface=texture2D(schoolMap,texCoord);
   if(surface.a<.42)discard;
   #ifdef SURFACE_SHEET
     c*=clamp(surface.rgb*1.68,.31,1.57);
   #elif defined(ENAMEL)
     c*=mix(vec3(1.),surface.rgb*1.48,.7);
   #else
     c*=surface.rgb;
   #endif
 #endif
 float h=local.y;
 vec3 n=normalize(cross(dFdx(world),dFdy(world)));
 vec3 sight=normalize(world-cameraPosition);
 float dist=isOrthographic ? 0. : length(world-cameraPosition);
 // Top half stores traced visibility, sun through the glazing and short-range
 // occlusion. Lower half stores light falloff, colour temperature and emitters.
 vec2 p=local.xz/vec2(71.68,40.96)+.5;
 vec2 uv=clamp(p,vec2(.001),vec2(.999))*vec2(1.,.5);
 vec3 shadow=texture2D(irradiance,uv).rgb;
 vec3 lamp=texture2D(irradiance,uv+vec2(0.,.5)).rgb;
 if(!baked){
   shadow=vec3(1.,0.,1.);
   lamp=vec3(.68,.36,0.);
 }
 float edge=texture2D(proximity,.5+local.xz/68.32).r;
 float hub=1.-smoothstep(3.,5.88,length(local.xz-vec2(.24,-.50)));
 float warm=lamp.g;
 float falloff=lamp.r;
 float contact=smoothstep(.03,.65,h);
 float raised=smoothstep(.06,.34,h);
 float ambient= mix(.21+.79*shadow.b,1.,contact)*mix(.38+.62*edge,1.,contact);
 float exposed=mix(shadow.r,1.,raised);
 float pool=pow(max(falloff,.0),2.08);
 vec3 key=mix(vec3(.30,.84,1.23),vec3(1.38,.82,.51),warm);
 vec3 shade=mix(vec3(.057,.038,.126),vec3(.13,.063,.135),warm);
 vec3 bounce=textureLod(irradiance,uv,4.).rgb;
 float floorLight=mix(.17+.83*exposed,1.,raised);
 float wall=1.-smoothstep(.45,.9,abs(n.y));
 float crown=smoothstep(2.53,3.32,h);
 float high=1.-.52*crown;
 float vertical=smoothstep(.0,.85,h)*(1.-.64*crown);
 float light=(.09+pool*1.13)*floorLight*high;
 light*=mix(1.,.54+.79*vertical,wall);
 // Coloured penumbra and cool fluorescent shafts on the corridor walls.
 vec3 lighting=shade+key*light;
 lighting+=wall*vec3(.085,.119,.159)*vertical*(.27+.73*falloff);
 lighting+=vec3(.14,.054,.095)*hub*(1.-pool);
 lighting+=vec3(.70,.72,.78)*bounce.g*raised;
 lighting*=ambient;
 vec3 reflectedLight=vec3(0.);
 if(h<.06){
   // Mirror the actual ceiling strips in floor space, even on rotated maps.
   vec3 ray=normalize(mat3(floorInverse)*sight);
   vec2 reflected=local.xz+ray.xz*3.08/max(.12,-ray.y);
   vec2 samplePos=reflected/vec2(71.68,40.96)+.5;
   float inside=step(max(abs(samplePos.x-.5),abs(samplePos.y-.5)),.496);
   vec2 a=clamp(samplePos,vec2(.005),vec2(.995))*vec2(1.,.5)+vec2(.0,.5);
   float bar=textureLod(irradiance,a,1.6).b;
   float halo=textureLod(irradiance,a,3.7).b;
   float grain=noise2(local.xz*27.);
   #ifdef TILE
     // Amber streaks come from the real light field at the sconce height.
     if(volumeReady && !isOrthographic){
       vec3 mirror=vec3(local.x,2.22,local.z);
       mirror.xz+=ray.xz*(2.22+grain*.12)/max(.16,-ray.y);
       float lampImage=lightAt(mirror).b;
       reflectedLight+=vec3(1.,.39,.069)*.24*lampImage*lampImage*ambient;
     }
   #endif
   float gloss=(.26+.74*pow(1.-abs(ray.y),2.))*(.6+.4*grain);
   reflectedLight+=key*(.79*bar+.77*halo)*inside*ambient*gloss*exposed;
   reflectedLight+=key*.033*pool*gloss*ambient;
   reflectedLight*=isOrthographic ? 0. : 1.-.89*smoothstep(.005,.008,h);
 }
 // Keep the furniture's shaded side cool while catching light on the edges.
 float side=dot(n,normalize(vec3(-.46,.8,.38)));
 float rim=1.-abs(dot(n,-sight));
 #if !defined(SCHOOL_MAP) || defined(ENAMEL) || defined(SURFACE_SHEET)
 if(h>.06){
    lighting*=.78+.26*smoothstep(-.1,.1,side)+.13*smoothstep(.64,.69,side);
    reflectedLight+=vec3(.069,.048,.025)*smoothstep(.82,.97,rim)*max(side,0.)*falloff;
 }
 #endif
 #ifndef SCHOOL_MAP
   // Backlit lettering. Wallpaper and painted ceilings stay in shadow.
   if(tint.r>.95 && tint.g>.66)
     lighting=mix(lighting,max(lighting,vec3(1.15,.94,.81)),smoothstep(2.25,2.5,h));
   if(h>3.31 && n.y<-.9)lighting*=vec3(.62,.69,.97);
 #endif
 #ifdef LIGHT_SOURCE
    lighting=key*1.95;
    reflectedLight=key*.22;
 #endif
 // Subtle spill near ceiling fixtures and warm central rotunda.
 float bloom=textureLod(irradiance,uv+vec2(0.,.5),4.).b;
 reflectedLight+=key*(.58*bloom+.13*pool*pool)*crown*crown;
 // Glow only where the sightline reaches the luminaire before the surface.
 vec3 viewRay=mat3(floorInverse)*(world-cameraPosition);
 float reach=1.-(h-3.119)/max(.01,viewRay.y);
 if(viewRay.y>.01 && reach>0. && reach<1.09 && h>2.8){
   vec2 tubeUV=(local.xz-viewRay.xz*(1.-reach))/vec2(71.68,40.96)+.5;
   float glow=textureLod(irradiance,clamp(tubeUV,vec2(.01),vec2(.99))*vec2(1.,.5)+vec2(.0,.5),3.2).b;
   reflectedLight+=key*glow*.32*smoothstep(2.8,3.12,h);
 }
 #ifdef READING_ROOM
 // Furniture positions in the same plan coordinates as the Blender drawing.
 // Keep the desk pool low, with just a little bounce on the nearby panelling.
 mat2 toRoom=mat2(roomAxis.x,-roomAxis.y,roomAxis.y,roomAxis.x);
 vec2 room=toRoom*(local.xz-roomCenter)*25.;
 float z=h*25.;
 vec2 lampOffset=room-vec2(40.55,-47.61);
 float beam=poolAt(lampOffset+vec2(4.,-1.5),vec2(14.,10.))*
            smoothstep(13.,19.,z)*(1.-smoothstep(28.,34.,z));
 float glow3=poolAt(lampOffset,vec2(12.,10.))*exp(-pow(abs(z-30.)*.078,2.));
 #ifdef SURFACE_SHEET
 // Texture quadrants: walnut, twill, brushed brass, enamel. Keep broad
 // reflections on varnish and sharper highlights on the turned hardware.
 vec3 toLamp=normalize(vec3(7.-room.x,56.-z,3.-room.y));
 toLamp.xz=transpose(toRoom)*toLamp.xz;
 vec3 halfVector=normalize(toLamp-mat3(floorInverse)*sight);
 float shine=max(dot(normalize(mat3(floorInverse)*n),halfVector),0.);
 bool alloy=texCoord.y>.5 && texCoord.x<.5;
 bool timber=texCoord.y<.5 && texCoord.x<.5;
 float sheen=alloy ? .19*pow(shine,19.) : timber ? .054*pow(shine,9.) : .0;
 reflectedLight+=vec3(1.,.73,.43)*sheen*surface.r;
 #ifdef QUILT
   vec2 fold=vec2(room.x+room.y,room.x-room.y)/6.;
   vec2 seam=abs(fract(fold+.5)-.5);
   float d=min(seam.x,seam.y);
   float aa=max(.009,max(fwidth(fold.x),fwidth(fold.y)));
   c*=vec3(.96,1.,1.07)*(.86+.22*smoothstep(.0,.32,d));
   c*=1.-.25*(1.-smoothstep(.012,.012+aa,d));
 #endif
 #endif
 float trimShade=smoothstep(42.,59.,max(abs(room.x),abs(room.y)));
 lighting*=1.-.22*trimShade;
 lighting+=vec3(1.1,.61,.18)*beam+vec3(.38,.24,.096)*glow3;
 reflectedLight+=vec3(.063,.04,.009)*glow3;
 // Cool window fill and gentle contact shadows at the two tabletops.
 lighting+=vec3(.19,.27,.39)*poolAt(room-vec2(0.,-53.),vec2(27.,26.))*smoothstep(9.,26.,z);
 if(z>19.3 && z<19.58 && abs(room.x-24.)<23.5 && abs(room.y+45.)<9.){
   lighting*=1.-.62*poolAt(lampOffset,vec2(5.1,4.3));
   lighting*=1.-.56*poolAt(room-vec2(8.9,-48.4),vec2(8.2,4.));
 }
 float teaTable=length(room-vec2(28.,10.));
 if(z>16.9 && z<17.02 && teaTable<13.4){
   room=mat2(.71791,.69614,-.69614,.71791)*(room-vec2(28.,10.))+vec2(28.,10.);
   lighting*=1.-.65*poolAt(room-vec2(34.2,7.62),vec2(4.7));
   lighting*=1.-.48*poolAt(room-vec2(25.7,11.57),vec2(5.9,7.));
 }
 if(teaTable<13.7 && z>16. && z<21.)lighting+=vec3(.19,.12,.058);
 #endif
 #ifdef GALLERY
   float spill=smoothstep(.31,.96,warm)*exp(-pow(abs(h-2.22)*1.63,2.));
   lighting+=vec3(.44,.13,.031)*spill;
   reflectedLight+=vec3(.09,.035,.009)*spill;
   #ifdef LANTERN
     if(h>2.0456 && h<2.396 && tint.b>.052 && tint.r>.32){
       lighting=vec3(1.76,1.4,.96);
       reflectedLight+=vec3(.82,.36,.072);
     }
   #endif
   #ifdef READER
     if(tint.g>tint.r*2. && tint.g>.21)reflectedLight+=vec3(.012,.56,.38);
   #endif
   #ifdef HALL_CEILING
     vec2 tiles=local.xz/1.18;
     vec2 joint=abs(fract(tiles+.5)-.5);
     vec2 seam=smoothstep(vec2(.003),vec2(.003)+fwidth(tiles),joint);
     float speckle=noise2(local.xz*94.);
     c*=mix(.63,1.,min(seam.x,seam.y))*(.90+.17*speckle);
   #endif
   #ifdef TILE
     vec2 xy=local.xz;
     float veins=noise2(xy*3.6)+noise2(xy*13.)*.21;
     float streak=sin(veins*9.+dot(xy,vec2(3.,5.)));
     c*=.91+.12*veins-.065*smoothstep(.93,1.,streak);
     reflectedLight+=vec3(.037,.082,.105)*pool*ambient*exposed;
   #endif
 #endif
 // Probe from the visible side of the surface to avoid self-shadow.
 vec3 normalLocal=normalize(mat3(floorInverse)*n);
 vec3 probe=volumeReady?lightAt(local+normalLocal*.129):vec3(0.,1.,0.);
 // Wall faces run diagonally across voxels. Sample into the hall rather
 // than mixing visibility from inside a neighbouring room.
 float direct=mix(exposed,mix(probe.g,1.,.55*wall),raised);
 vec2 plan=local.xz*25.+vec2(909.,630.5);
 float daylightPass=1.;
 if(plan.x>1382. && plan.x<1584. && plan.y>160. && plan.y<346.){
   float opening=1.-smoothstep(.0,1.,dining.w);
   daylightPass=mix(.065,1.,opening);
 }
 float sun=mix(shadow.g,probe.r,raised)*daylightPass;
 vec2 centerDelta=local.xz-vec2(.24,-.50);
 float radial=length(centerDelta);
 float angle=atan(centerDelta.y,centerDelta.x+.00001);
 // The sign ring acts like an eight-sided theatre light over the seal.
 float spokes=pow(max(0.,.5+.5*cos(angle*8.)),4.);
 float proscenium=exp(-pow(abs(radial-2.67)*.94,2.));
 vec3 footlights=vec3(1.,.31,.071)*proscenium*(.17+.58*spokes);
 #ifndef LIGHT_SOURCE
   lighting*=mix(vec3(.55,.57,.77),vec3(.96,1.,1.01),direct);
   lighting+=footlights*hub*ambient;
   // Pick up the octagonal marquee in the lacquer, including the gaps
   // between the eight strips. Evaluate the reflected ray in floor space.
   if(!isOrthographic && h<.045 && hub>.001){
     vec3 down=normalize(mat3(floorInverse)*sight);
     vec2 hit=centerDelta+down.xz*2.36/max(.08,-down.y);
     vec2 fold=abs(hit);
     float border=max(max(fold.x,fold.y),.707107*(fold.x+fold.y));
     float smear=abs(border-2.72);
     float glint=.18*exp(-smear*9.)+.06*exp(-smear*2.7);
     reflectedLight+=vec3(1.,.57,.17)*glint*hub*ambient;
   }
   lighting+=vec3(.78,.32,.085)*exp(-radial*radial*.39)*ambient;
   lighting+=vec3(.36,.015,.062)*hub*wall*(1.-pool);
   lighting+=vec3(1.45,.51,.095)*probe.b;
   lighting+=vec3(1.72,1.32,.79)*sun*ambient;
   reflectedLight+=vec3(.13,.041,.005)*probe.b;
   // A narrow veil at the luminaire height, framed by darker wainscoting.
   float slit=1.-smoothstep(.0,.145,abs(h-2.22));
   reflectedLight+=vec3(.145,.047,.006)*slit*probe.b*probe.b;
   // Glancing amber reflections pick out varnish and brushed metal.
   float brassMask=smoothstep(.025,.18,c.r-c.b)*smoothstep(.04,.32,c.g);
   reflectedLight+=vec3(1.,.52,.13)*brassMask*(.02+.48*rim*rim)*(probe.b+hub*.56+sun);
 #endif
 // Integrate only illuminated portions of the ray up to the visible surface.
 // Fixed midpoints keep the shafts steady when the camera stops.
 if(volumeReady && !isOrthographic && dist>.15 && h<3.35){
   vec3 path=mat3(floorInverse)*(world-cameraPosition);
   float span=min(length(path),8.);
   vec3 stepRay=normalize(path)*(span/8.);
   vec3 origin=local-path+stepRay*.5;
   vec2 scatter=vec2(0.);
   for(int i=0;i<8;i++){
     vec3 sampleAt=origin+stepRay*float(i);
     if(sampleAt.y>.0 && sampleAt.y<3.32)
       scatter+=lightAt(sampleAt).rb;
   }
   scatter*=span/8.;
   reflectedLight+=vec3(.047,.036,.019)*scatter.x*daylightPass+vec3(.052,.013,.002)*scatter.y;
 }
 // Cool strips over the gym aisle and amber bounce from the stock shelves.
 if(plan.x>526. && plan.x<762. && plan.y>367. && plan.y<510. && plan.x-plan.y<359.){
   vec2 strip=vec2(abs(plan.x-644.)-67.5,plan.y-447.);
   vec2 crossbar=plan-vec2(644.,452.);
   float shine=min(dot(strip,strip),dot(crossbar,crossbar));
   lighting+=vec3(.14,.22,.29)*exp(-shine*.0008);
   lighting+=vec3(.38,.18,.05)*smoothstep(454.,491.,plan.y);
   if(h>2.6 && h<2.72 && shine<282. && c.g>.36)
     lighting+=vec3(1.38,1.74,1.91);
 }
 // Pool the utility strips over the tank and the two open shelf bays.
 if(plan.x>1390. && plan.x<1558. && plan.y>662. && plan.y<878. && plan.x+plan.y<2398.){
   vec2 delta=plan.y<760. ? vec2(abs(plan.x-1471.)-38.,plan.y-711.) :
                           vec2(abs(plan.x-1471.)-29.,plan.y-809.);
   float reach=dot(delta,delta);
   lighting+=vec3(.11,.24,.27)*exp(-reach*.00063);
   lighting+=vec3(.28,.18,.09)*(1.-smoothstep(681.,717.,plan.y));
   if(h>2.6 && h<2.72 && reach<310. && c.g>.35)
     lighting+=vec3(1.42,1.68,1.76);
 }
 if(plan.x>819. && plan.x<1011. && plan.y>166. && plan.y<302. &&
    abs(plan.x-915.)+abs(plan.y-234.)<142.){
   float aisle=abs(abs(plan.x-915.)-27.);
   lighting+=vec3(.35,.18,.06)*exp(-aisle*aisle*.003);
   reflectedLight+=vec3(.065,.008,.017)*smoothstep(65.,91.,abs(plan.x-915.));
 }
 // Light from the rotunda crown and the two beacons on the sealed gate.
 if(radial<3.05 && h>2.26){
   if(radial<1.05 && h>2.68 && h<2.98 && c.g>.38)
      lighting+=vec3(1.85,1.31,.55);
   if(radial>2.48 && h>2.39 && h<3.01 && c.g>.41)
      lighting=max(lighting,vec3(1.58,1.39,1.14));
 }
 if(plan.x>828. && plan.x<1002. && plan.y>834. && plan.y<960.){
   vec2 beacon=vec2(abs(plan.x-915.)-42.,plan.y-942.);
   float power=exp(-dot(beacon,beacon)*.0034-abs(h-2.32)*2.);
   lighting+=vec3(.12,.19,.34)*smoothstep(858.,919.,plan.y);
   reflectedLight+=vec3(.8,.025,.036)*power;
   if(plan.y>934. && c.b>.58 && c.g>.49 && c.r<.29)
      lighting+=vec3(.27,1.19,1.63);
 }
 // Stairwell: second tier extends beyond the downstairs light volume.
 if(plan.x>1154. && plan.x<1342. && plan.y>662. && plan.y<870.){
   float landing=exp(-abs(plan.y-836.)*.018);
   float upper=smoothstep(2.35,3.42,h);
   float along=abs(plan.x-1248.);
   float warm=exp(-abs(along-87.)*.06)*(.6+.4*cos((plan.y-692.)*.1282));
   lighting=mix(lighting,vec3(.47,.33,.49)+vec3(.34,.17,.07)*landing,upper);
   lighting+=vec3(.51,.28,.09)*warm+vec3(.21,.13,.08)*landing;
   if(along>83. && c.g>.55 && c.r>.72)lighting+=vec3(1.65,.95,.37);
   if(plan.y>862. && c.g>.44)lighting+=vec3(.67,.34,.12);
 }
 // Water depth fades toward the lip. Ripples travel across both baths.
 if(abs(h-.4184)<.001 && abs(plan.y-989.)<21.6 && abs(abs(plan.x-333.)-178.)<37.6){
   vec2 poolPoint=vec2(plan.x-(plan.x>333.?511.:155.),plan.y-989.);
   vec2 q=poolPoint/vec2(37.5,21.5);
   float lightwell=max(0.,1.-pow(max(abs(q.x),abs(q.y)),4.));
   vec2 drift=vec2(.16,-.11)*tick;
   float ripple=noise2(poolPoint*.17+drift)+.35*noise2(poolPoint*.32-drift);
   float sunbeam=pow(.5+.5*cos(14.*ripple+q.y*7.),9.);
   float glint=pow(max(0.,rim+.12*ripple),4.);
   c=mix(vec3(.034,.091,.128),vec3(.018,.39,.414),lightwell)*(.8+.26*ripple);
   reflectedLight=vec3(.033,.19,.18)*sunbeam*lightwell+vec3(.26,.41,.52)*glint;
   reflectedLight+=vec3(.079,.14,.18)*exp(-abs(q.y+.18*normalLocal.x-.33*ripple)*12.);
 }
 // Interior club. Amber pendants over the seating and baize, cool cabinet glow.
 if(plan.y>430. && plan.y<578. && plan.x+plan.y>1649. &&
    plan.x<1558. && plan.x-plan.y<1098.){
   if(abs(h-.004)<.001){
     // Staggered walnut planks, with the old scuffed floor used only for wear.
     vec2 u=(plan-vec2(1320.,504.))/vec2(57.,8.8);
     u.x+=.5*mod(floor(u.y),2.);
     vec2 plank=floor(u);
     float grain=noise2(u*vec2(1.8,25.))+.32*noise2(u*vec2(6.,105.));
     vec2 joint=abs(fract(u+.5)-.5);
     vec2 seam=smoothstep(vec2(.0015,.006),vec2(.0015,.006)+fwidth(u),joint);
     c=vec3(.221,.067,.042)*(.54+.28*grain+.24*hash(plank))*(.43+.57*min(seam.x,seam.y))+.083*c;
   }
   vec2 d=plan-vec2(1320.,504.);
   vec2 game=vec2(plan.x-1470.,abs(plan.y-505.)-20.);
   vec2 entry=plan-vec2(1197.,513.);
   float r2=min(dot(d,d),min(dot(game,game),dot(entry,entry)));
   float poolLight=exp(-r2*.00076);
   lighting*=vec3(.91,.84,.94);
   if(abs(game.x)<25. && abs(plan.y-505.)<43. && h<.85)lighting*=.58;
   lighting+=poolLight*vec3(.46,.26,.10);
   vec2 play=vec2(plan.x-1163.,plan.y-534.);
   float cabinet=exp(-dot(play,play)*.0014-abs(h-1.35)*1.2);
   reflectedLight+=cabinet*vec3(.016,.12,.16);
   if(h>2.31 && h<2.71 && r2<106. && c.g>.24)
     lighting+=vec3(1.65,1.01,.44);
 }
 // Dining salon. Keep the two windows independent of the pendant circuit.

 if(plan.x>1075. && plan.x<1374. && plan.y>160. && plan.y<346. && plan.x+plan.y>1292.){
   float daylight=max((1.-dining.y)*exp(-(plan.y-160.)*.013),
                      (1.-dining.z)*exp(-(plan.x-1075.)*.016));
   float lamp=1.-dining.x;
   vec2 axis=vec2(clamp(round((plan.x-1126.)/91.),0.,2.)*91.+1126.,242.);
   vec2 delta=plan-axis;
   float cone=exp(-dot(delta/vec2(43.,33.),delta/vec2(43.,33.)));
   float sky=daylight*(.62+.38*max(0.,-normalLocal.z));
   lighting*=vec3(.16,.2,.37)+lamp*vec3(.68,.51,.39)+sky*vec3(.54,.64,.74);
   lighting+=sky*vec3(.14,.21,.29)+cone*lamp*vec3(.62,.32,.13);
   reflectedLight*=.11+.49*lamp+.4*sky;
   if(h>2.31 && h<2.71 && length(delta)<10.4 && c.g>.24)
     lighting+=lamp*vec3(1.65,1.01,.44);
 }
 #ifdef READING_ROOM
   float windowSpill=1.-smoothstep(-58.,23.,room.y);
   lighting=mix(lighting,vec3(.12,.15,.26)+vec3(.27,.39,.53)*windowSpill,roomOff);
   reflectedLight*=1.-roomOff*.92;
 #endif
 #ifdef SWITCH_LED
   #ifdef READING_ROOM
     float offState=roomOff;
   #else
     float offState=dining.x;
   #endif
   if(tint.g>tint.r*2. && tint.b>tint.r*2.)
     reflectedLight+=mix(vec3(.015,.42,.31),vec3(1.,.28,.025),offState);
 #endif
 // Satin highlights follow the finish tile and the actual viewpoint.
 #ifdef SURFACE_SHEET
   bool metalTile=texCoord.x<.5 && texCoord.y>.5;
   bool lacquerTile=texCoord.x<.5 && texCoord.y<.5;
   bool wovenTile=texCoord.x>.5 && texCoord.y<.5;
   vec3 viewLocal=normalize(mat3(floorInverse)*sight);
   vec3 rayReflect=reflect(viewLocal,normalLocal);
   float strip=pow(max(0.,1.-abs(rayReflect.y-.68)*2.3),6.);
   float kick=pow(max(0.,dot(rayReflect,normalize(vec3(-.5,.63,.4)))),18.);
   float glancing=pow(max(0.,rim),3.);
   vec3 glossTint=metalTile?mix(vec3(1.,.78,.51),vec3(.71,.88,1.),step(tint.r,tint.b)):vec3(.83,.87,1.);
   float strength=metalTile?.32:lacquerTile?.106:wovenTile?.015:.146;
   reflectedLight+=glossTint*strength*(.61*strip+.68*kick+.37*glancing)*
      (.21+min(1.,dot(lighting,vec3(.25,.49,.26))))*surface.r;
   lighting*=.87+.16*max(0.,normalLocal.y)+.073*max(0.,normalLocal.x);
 #endif
 ${detailSurface}
 if(isOrthographic)lighting=mix(lighting,vec3(.89),.42);
 // Keep violet in the unlit recesses and cyan under the strips.
 float low=1.-smoothstep(.12,.75,dot(lighting,vec3(.25,.64,.11)));
 lighting*=mix(vec3(1.),vec3(.86,.73,1.08),low);
 c=c*lighting+reflectedLight;
 // Compress highlights while preserving the hue of the golden trim.
 vec3 over=max(c-.65,vec3(0.));
 c=min(c,vec3(.65))+over/(1.+over*2.75);
 float band=floor(local.y*19.);
 float pulse=hash(vec2(floor(tick*2.),46.));
 if(level>=15.)c*=1.-step(.84,pulse)*.18;
 if(level>=30.)c*=.88;
 c=mix(vec3(dot(c,vec3(.21,.72,.07))),c,1.15);
 c=pow(max(c,vec3(0.)),vec3(1.04));
 c+=vec3(.006,.003,.014)*(1.-min(1.,light));
 if(level>=50.){
   float mask=hash(vec2(band,floor(tick*2.)));
   c=mix(c,c.brg*vec3(.2,1.,1.4),step(.945,mask)*.83);
   c.r+=step(.965,mask)*.32;
 }
 if(level>=75.)c=mix(c,vec3(dot(c,vec3(.32,.6,.08)))*vec3(1.1,.32,.49),.5);
 if(level>=100.){
   vec3 f=fract(local*2.);
   float chunkId=hash(floor(local.xz*2.)+floor(h*2.));
   if(chunkId>.68)c=vec3(.018,.003,.046)+vec3(1.,.01,.26)*step(.96,max(f.x,max(f.y,f.z)));
 }
 c=mix(c,vec3(.048,.024,.074),smoothstep(4.,26.,dist)*.68);
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
}
`;
// Rasterize the same contours used for walking into one contact-shadow mask.
function buildOcclusion(lines) {
  const canvas = document.createElement("canvas");
  const size = 1536;
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, size, size);
  ctx.beginPath();
  for (const [[u, v], [x, y]] of lines) {
    ctx.moveTo((0.5 + u) * size, (0.5 + v) * size);
    ctx.lineTo((0.5 + x) * size, (0.5 + y) * size);
  }
  ctx.lineCap = "round";
  for (const [width, blur, amount] of [
    [32, 13, 0.45],
    [10, 4, 0.72],
    [3, 1, 1],
  ]) {
    ctx.lineWidth = width;
    ctx.filter = "blur(" + blur + "px)";
    ctx.globalAlpha = amount;
    ctx.stroke();
  }
  const texture = new T.CanvasTexture(canvas);
  texture.flipY = false;
  return texture;
}
export function residence(invalidate, actions, warp, notify) {
  const upper=academy(actions,invalidate,warp,notify);
  const dining = new T.Vector4(0, 0, 0, 0);
  const directory = plates(actions, invalidate);
  let floorFile, floorRoot;
  const localFoot = new T.Vector3();
  const floorScale = new T.Vector3();
  function rise(position, smooth) {
    localFoot.copy(position).applyMatrix4(uniforms.floorInverse.value);
    return .04 * stairRise(localFoot.x * 25 + 909, localFoot.z * 25 + 630.5, smooth);
  }
  const uniforms = {
    dining: { value: dining },
    floorInverse: { value: new T.Matrix4() },
    proximity: { value: null },
    irradiance: { value: null },
    baked: { value: false },
    lightVolume: { value: null },
    volumeReady: { value: false },
    level: { value: 0 },
    tick: { value: 0 },
    clockTime: {value:0},
  };
  const controls = fixtures(actions, dining, invalidate, uniforms.tick);
  const shader = (fragmentShader, map) =>
    new T.ShaderMaterial({
      uniforms: map ? { ...uniforms, schoolMap: { value: map } } : uniforms,
      defines: map ? { SCHOOL_MAP: 1 } : {},
      side: T.DoubleSide,
      vertexColors: true,
      vertexShader: `
 uniform mat4 floorInverse;
 varying vec3 tint;
 varying vec2 texCoord;
 varying vec3 world;
 varying vec3 local;
 #ifdef LIVING
 varying vec3 fixturePoint;
 uniform float tick;
 uniform int kind;
 #endif
 void main(){
    vec3 pos=position;
    ${detailVertex}
    texCoord=uv;
    local=(floorInverse*modelMatrix*vec4(pos,1.)).xyz;
    tint=color.rgb;
    world=(modelMatrix*vec4(pos,1.)).xyz;
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
 }`,
      fragmentShader: common + fragmentShader,
    });
  const materials = new Map();
  function release() {
    for (const material of materials.values()) material.dispose();
    materials.clear();
    uniforms.proximity.value?.dispose();
    uniforms.proximity.value = null;
    uniforms.irradiance.value?.dispose();
    uniforms.irradiance.value = null;
    uniforms.baked.value = false;
    uniforms.lightVolume.value?.dispose();
    uniforms.lightVolume.value = null;
    uniforms.volumeReady.value = false;
    floorFile = null;
  }
  function galleryFinish(o) {
    if (o.userData.fixture === "Solid_service") return "switch";
    if (o.userData.lantern) return "lamp";
    if (o.userData.fixture === "Solid_casing") return "reader";
    if (o.name === "GaleriaCobertura") return "ceiling";
    if (o.name.startsWith("Galeria__001_22")) return "tile";
    return /^(Galeria|Atrio|Portais_surround|Ceiling_lightbox)/.test(o.name)
      ? "hall"
      : "";
  }
  function textured(
    map,
    enamel,
    center,
    sheet,
    quilt,
    angle = 0,
    gallery = "",
    mesh,
  ) {
    const kind=fixtureType(mesh);
    const interactive=[3,4,5,6].includes(kind);
    const key = [map?.uuid, enamel, center, sheet, quilt, angle, gallery, kind, interactive?mesh.name:""].join(
      ":",
    );
    if (!materials.has(key)) {
      if (map) map.anisotropy = 4;
      const mat = shader(interior, map);
      if (gallery === "switch") mat.defines.SWITCH_LED = 1;
      else if (gallery) mat.defines.GALLERY = 1;
      if (gallery === "lamp") mat.defines.LANTERN = 1;
      if (gallery === "reader") mat.defines.READER = 1;
      if (gallery === "ceiling") mat.defines.HALL_CEILING = 1;
      if (gallery === "tile") mat.defines.TILE = 1;
      if (quilt) mat.defines.QUILT = 1;
      if (sheet) mat.defines.SURFACE_SHEET = 1;
      else if (enamel) mat.defines.ENAMEL = 1;
      if (center) {
        mat.defines.READING_ROOM = 1;
        mat.uniforms = {
          ...mat.uniforms,
          roomOff: { value: 0 },
          roomCenter: { value: new T.Vector2(...center) },
          roomAxis: { value: new T.Vector2(Math.cos(angle), Math.sin(angle)) },
        };
      }
      if(kind){
        mat.defines.LIVING=1;
        mat.uniforms={...mat.uniforms,kind:{value:kind},device:{value:new T.Vector4()}};
      }
      materials.set(key, mat);
    }
    return materials.get(key);
  }
  const field = shader(sky),
    wall = shader(interior),
    emit = shader(interior);
  emit.defines.LIGHT_SOURCE = 1;
  let animateDoors,
    roofs = [],
    count = 0;

  const systemMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const choice=document.getElementById("mapMotion");
  const reduced = {get matches(){return choice?.value==="off" || (choice?.value!=="on" && systemMotion.matches)}};
  return {
    reset(retainFloor = false) {
      if (!retainFloor) release();
      upper.reset();
      directory.reset();
      controls.reset();
      animateDoors = undefined;
      roofs = [];
      floorRoot = null;
      count = 0;
    },
    walkHeight(position) {
      if (!floorRoot || !animateDoors?.openings.has("32")) return 0;
      return rise(position, true) * floorScale.setFromMatrixScale(floorRoot.matrixWorld).y;
    },
    get active() {
      return count > 0;
    },
    install(root, piece) {
      if (floorFile !== piece.file) {
        release();
        uniforms.proximity.value = buildOcclusion(piece.barriers || []);
        const atlas = new T.TextureLoader().load(
          new URL(
            "../assets/school/1F-light.png?v=" +
              encodeURIComponent(piece.revision || "hinge1"),
            import.meta.url,
          ).href,
          (loaded) => {
            if (loaded !== uniforms.irradiance.value) return;
            uniforms.baked.value = true;
            invalidate();
          },
        );
        atlas.flipY = false;
        atlas.colorSpace = T.NoColorSpace;
        uniforms.irradiance.value = atlas;
        const volume = new T.TextureLoader().load(
          new URL(
            "../assets/school/1F-volume.png?v=light1-" +
              encodeURIComponent(piece.revision || "floor"),
            import.meta.url,
          ).href,
          (loaded) => {
            if (loaded !== uniforms.lightVolume.value) return;
            uniforms.volumeReady.value = true;
            invalidate();
          },
        );
        volume.flipY = false;
        volume.generateMipmaps = false;
        volume.minFilter = T.LinearFilter;
        volume.colorSpace = T.NoColorSpace;
        uniforms.lightVolume.value = volume;
        floorFile = piece.file;
      }
      // The loader wraps the GLB in a size-normalized group. The child carries
      // the centering offset (including small details below floor level).
      // Measure from that child's origin, the same origin as Blender's plan.
      floorRoot = root.children.length===1 && root.children[0].isGroup ? root.children[0] : root;
      count++;
      const devices = [];
      root.traverse((o) => {
        if (!o.isMesh) return;

        o.material =
          o.name === "Lights"
            ? emit
            : o.name === "Horizon"
              ? field
              : o.material.map || o.userData.readingRoom
                ? textured(
                    o.material.map,
                    o.userData.enamel,
                    o.userData.readingRoom,
                    o.userData.surfaceSheet,
                    o.userData.quilt,
                    o.userData.roomAngle,
                    galleryFinish(o),
                    o,
                  )
                : wall;
        devices.push(o);
        if (
          o.name === "Ceiling" ||
          o.name === "Lights" ||
          o.userData.roomCeiling
        )
          roofs.push(o);
      });
      for (const mesh of devices) controls.register(mesh);
      directory.install(root);
      animateDoors = hingedDoors(root);
      upper.install(floorRoot);
    },
    draw(camera, actors, level, time, baseY) {
      // Linked Blender meshes have their own transforms, but lighting,
      // corruption and ambient occlusion are anchored to the whole floor.
      if (floorRoot) {
        floorRoot.updateWorldMatrix(true, false);
        uniforms.floorInverse.value.copy(floorRoot.matrixWorld).invert();
        if (animateDoors?.openings.has("32")) {
          const scale = floorScale.setFromMatrixScale(floorRoot.matrixWorld).y;
          if (baseY != null && camera.isPerspectiveCamera) {
            camera.position.y = baseY + rise(camera.position, true) * scale;
            camera.updateMatrixWorld();
          }
          for (const actor of actors) actor.y = .012 + rise(actor, false) * scale;
        }
      }
      directory.update();
      const now = new Date();
      uniforms.clockTime.value = (now.getHours()%12)*60+now.getMinutes();
      uniforms.level.value = level;
      uniforms.tick.value = reduced.matches ? 0 : time * 0.001;
      const inside = camera.isPerspectiveCamera === true;
      for (const o of roofs) o.visible = inside;
      const moving = animateDoors?.(
        inside ? camera.position : null,
        actors,
        time,
        reduced.matches,
        actions?.values,
      );
      const choices = animateDoors && controls.frame(
          camera,
          uniforms.floorInverse.value,
          animateDoors.openings,
          time,
          reduced.matches,
        );
      const upstairs = upper.frame(camera, uniforms.floorInverse.value, time, reduced.matches, level);
      actions?.show(upstairs ?? (choices || []));
      if (moving) {
        invalidate();
        return false;
      }
      return !reduced.matches;
    },
  };
}
