/** Thu nhỏ ảnh trên điện thoại (cạnh dài `max` px, JPEG) để gửi nhanh qua mạng 3G/4G. Chỉ chạy trên trình duyệt. */
export async function shrinkImage(file: File, max = 1280, quality = 0.82): Promise<Blob> {
  const img = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(img.width, img.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.width * scale);
  canvas.height = Math.round(img.height * scale);
  canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
  img.close();
  return new Promise((ok, fail) => canvas.toBlob((b) => (b ? ok(b) : fail(new Error("toBlob"))), "image/jpeg", quality));
}
