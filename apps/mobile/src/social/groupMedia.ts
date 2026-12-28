export async function prepareGroupImage(file: File, size: 48 | 240) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 8 * 1024 * 1024) {
    throw Error('Escolha uma imagem JPEG, PNG ou WebP de até 8 MB.');
  }
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    if (!image.width || !image.height || image.width * image.height > 20_000_000)
      throw Error('Imagem inválida ou muito grande.');
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw Error('Não foi possível preparar a imagem.');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, size, size);
    const side = Math.min(image.width, image.height);
    ctx.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, size, size);
    const rgba = ctx.getImageData(0, 0, size, size).data;
    let rgb = '';
    for (let i = 0; i < rgba.length; i += 4) {
      rgb += String.fromCharCode(rgba[i]!, rgba[i + 1]!, rgba[i + 2]!);
    }
    return btoa(rgb);
  } finally {
    URL.revokeObjectURL(url);
  }
}

