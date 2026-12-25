export function spriteBounds(image) {
  if(image.naturalWidth)image={width:image.naturalWidth,height:image.naturalHeight,element:image};
  const full = {width:1,height:1,x:0,y:0};
  if (!image?.width || !image?.height) return full;
  const canvas=document.createElement("canvas");
  const scale=Math.min(1,256/Math.max(image.width,image.height));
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
  const h=Math.min(1,aspect,b.height*(tall?.38:1.05));
  const w=h/aspect;
  const x=Math.max(0,Math.min(1-w,.5-b.x-w/2));
  const y=Math.max(0,Math.min(1-h,.5+b.y-(tall?b.height*.515:h/2)));
  return {x,y,w,h};
}

export function framePhoto({currentTarget:image}){
  const {x,y,w,h}=portraitCrop(image);
  Object.assign(image.style,{position:"absolute",objectFit:"fill",maxWidth:"none",maxHeight:"none",
    left:-100*x/w+"%",top:-100*y/h+"%",width:100/w+"%",height:100/h+"%"});
}
