export const toOptimizedSprite = (file,width=1890,height=3780) => new Promise((resolve, reject) => {
  const image = new window.Image(), source = URL.createObjectURL(file);
  image.onload = () => {
    URL.revokeObjectURL(source);
    const scale = Math.min(1, width / image.naturalWidth, height / image.naturalHeight);
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale)); canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
    let dataUrl;
    for (const quality of [0.96,0.93,0.9,0.85,0.8,0.75,0.7]) {
      dataUrl = canvas.toDataURL("image/webp", quality);
      if (dataUrl.length <= 680000) break;
    }
    if (dataUrl.length > 680000 && width>600) {
      resolve(toOptimizedSprite(file,Math.round(width*.8),Math.round(height*.8)));
      return;
    }
    if (!dataUrl.startsWith("data:image/webp;base64,")) reject(new Error("Este navegador não conseguiu otimizar a imagem em WebP."));
    else if (dataUrl.length > 680000) reject(new Error(file.name + " ficou grande demais depois da otimização.")); else resolve(dataUrl);
  };
  image.onerror = () => { URL.revokeObjectURL(source); reject(new Error("Não foi possível ler " + file.name + ".")); };
  image.src = source;
});
