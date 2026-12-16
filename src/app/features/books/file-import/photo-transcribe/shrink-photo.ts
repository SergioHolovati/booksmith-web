/** O lado maior que a IA aproveita (acima disso ela reduz do lado dela, e o envio só fica mais pesado). */
export const MAX_SIDE = 1568;

/** Quantas fotos vão em cada envio (o servidor aceita até 6). */
export const PHOTOS_PER_REQUEST = 6;

/** O tamanho da foto reduzida, mantendo a proporção. */
export function fitInside(
  width: number,
  height: number,
  max = MAX_SIDE,
): { width: number; height: number } {
  const scale = Math.min(1, max / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

/** As fotos em lotes de {@link PHOTOS_PER_REQUEST}, na ordem. */
export function batches<T>(items: T[], size = PHOTOS_PER_REQUEST): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    out.push(items.slice(i, i + size));
  }
  return out;
}

/**
 * A foto em JPEG, com o lado maior até {@link MAX_SIDE} px e girada como a câmera mandou (EXIF). Funciona com o que
 * o navegador abre: no iPhone, a foto HEIC chega como JPEG pelo seletor de arquivos.
 */
export async function shrinkPhoto(file: Blob): Promise<Blob> {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  try {
    const size = fitInside(bitmap.width, bitmap.height);
    const canvas = document.createElement('canvas');
    canvas.width = size.width;
    canvas.height = size.height;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('canvas');
    }
    context.drawImage(bitmap, 0, 0, size.width, size.height);
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error('jpeg'))),
        'image/jpeg',
        0.85,
      ),
    );
  } finally {
    bitmap.close();
  }
}
