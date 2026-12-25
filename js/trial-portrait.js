export function spriteBounds(image, standing=false) {
  if(image?.naturalWidth)image={width:image.naturalWidth,height:image.naturalHeight,element:image};
  const full = {width:1,height:1,x:0,y:0};
  if (!image?.width || !image?.height) return full;
  const canvas=document.createElement("canvas");
  const scale=Math.min(1,(standing?512:256)/Math.max(image.width,image.height));
  const w=canvas.width=Math.max(1,Math.round(image.width*scale));
  const h=canvas.height=Math.max(1,Math.round(image.height*scale));
  try {
    const ctx=canvas.getContext("2d");
    ctx.drawImage(image.element||image,0,0,w,h);
    const rgba=ctx.getImageData(0,0,w,h).data;
    let l=w,t=h,r=0,b=0;
    for(let y=0;y<h;y++) for(let x=0;x<w;x++){
      if(rgba[4*(y*w+x)+3]<35) continue;
      l=Math.min(l,x);r=Math.max(r,x+1);t=Math.min(t,y);b=Math.max(b,y+1);
    }
    if (standing) {
      if (b-t<4 || r-l<2) return full;
      // Anchor the torso, so an outstretched arm does not move the feet sideways.
      const centers=[];
      for(let y=t+Math.floor((b-t)*.35);y<t+(b-t)*.68;y++){
        let run=0,longest=0,mid=0;
        for(let x=l;x<r;x++){
          run=rgba[4*(y*w+x)+3]>=35?run+1:0;
          if(run>longest){longest=run;mid=x+1-run/2}
        }
        if(longest)centers.push(mid);
      }
      centers.sort((a,b)=>a-b);
      const axis=centers[Math.floor(centers.length/2)]??(l+r)/2;
      return {width:(r-l)/w,height:(b-t)/h,x:.5-axis/w,y:(b+t)/(2*h)-.5};
    }
    if (b-t<.25*h || r-l<.08*w) return full;
    return {width:(r-l)/w,height:(b-t)/h,x:.5-(l+r)/(2*w),y:(b+t)/(2*h)-.5};
  } catch {return full}
}

// Square crop in normalized image coordinates. Preserve square portraits and
// frame the upper body of tall sprites, ignoring transparent padding.
export function portraitCrop(image){
  const b=spriteBounds(image);
  const aspect=(image.naturalWidth||image.width)/(image.naturalHeight||image.height);
  const tall=aspect<.78 && b.height>1.35*b.width*aspect;
  const h=Math.min(1,aspect,b.height*(tall ? .38 : 1.05));
  const w=h/aspect;
  const x=Math.max(0,Math.min(1-w,.5-b.x-w/2));
  const y=Math.max(0,Math.min(1-h,.5+b.y-(tall?b.height*.515:h/2)));
  return {x,y,w,h};
}

// Vertical 1:2 frame for both 1920 × 3840 and legacy 1890 × 3780 art.
// Full figures share the same floor and crown. Portraits fill the upper slot.
export const STAND_HEIGHT=1.22;
export const STAND_WIDTH=STAND_HEIGHT/2;
export function standLayout(aspect,bounds){
  const ratio=aspect*bounds.width/bounds.height;
  const portrait=ratio>=.9;
  const visible=portrait?STAND_WIDTH/ratio:STAND_HEIGHT;
  const height=visible/bounds.height;
  const width=height*aspect;
  return {
    dimensions:[width,height],
    center:[bounds.x*width,STAND_HEIGHT-visible/2+bounds.y*height,0],
    framing:{centerY:STAND_HEIGHT-Math.min(STAND_HEIGHT*.12,visible/2),
      span:portrait?STAND_WIDTH:STAND_HEIGHT*.25}
  };
}
