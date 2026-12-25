export const SPRITE_WIDTH=1920, SPRITE_HEIGHT=3840;

// Only character art uses the fixed vertical frame. Covers and thumbnails
// supply their own limits and retain the source aspect ratio.
export const toOptimizedSprite = (file,width=SPRITE_WIDTH,height=SPRITE_HEIGHT,vertical=width===SPRITE_WIDTH && height===SPRITE_HEIGHT) => new Promise((resolve, reject) => {
  const image = new window.Image(), source = URL.createObjectURL(file);
  image.onload = () => {
    URL.revokeObjectURL(source);
    const scale = Math.min(vertical?Infinity:1, width / image.naturalWidth, height / image.naturalHeight);
    const canvas = document.createElement("canvas");
    const w=Math.max(1,Math.round(image.naturalWidth*scale));
    const h=Math.max(1,Math.round(image.naturalHeight*scale));
    canvas.width=vertical?width:w;
    canvas.height=vertical?height:h;
    const ctx=canvas.getContext("2d");
    ctx.imageSmoothingQuality="high";
    ctx.drawImage(image,Math.floor((canvas.width-w)/2),Math.floor((canvas.height-h)/2),w,h);
    let dataUrl;
    for (const quality of [0.96,0.93,0.9,0.85,0.8,0.75,0.7]) {
      dataUrl = canvas.toDataURL("image/webp", quality);
      if (dataUrl.length <= 680000) break;
    }
    if (dataUrl.length > 680000 && width>600) {
      const nextWidth=Math.round(width*.8);
      resolve(toOptimizedSprite(file,nextWidth,vertical?nextWidth*2:Math.round(height*.8),vertical));
      return;
    }
    if (!dataUrl.startsWith("data:image/webp;base64,")) reject(new Error("Este navegador não conseguiu otimizar a imagem em WebP."));
    else if (dataUrl.length > 680000) reject(new Error(file.name + " ficou grande demais depois da otimização.")); else resolve(dataUrl);
  };
  image.onerror = () => { URL.revokeObjectURL(source); reject(new Error("Não foi possível ler " + file.name + ".")); };
  image.src = source;
});
