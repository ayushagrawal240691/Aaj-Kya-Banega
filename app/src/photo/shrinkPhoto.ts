// Phone photos are several MB. Shrinking to ~1280 px before sending makes reading the photo
// quicker and cheaper, and the AI still sees the food clearly.

const MAX_SIDE = 1280

/** The photo as a JPEG, at most MAX_SIDE pixels on its longest side, in base64 (without the "data:" prefix). */
export async function shrinkPhoto(file: File): Promise<{ image: string; mediaType: 'image/jpeg' }> {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  const context = canvas.getContext('2d')
  if (!context) throw new Error("This browser can't prepare photos")
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  const dataUrl = canvas.toDataURL('image/jpeg', 0.8)
  return { image: dataUrl.slice(dataUrl.indexOf(',') + 1), mediaType: 'image/jpeg' }
}
