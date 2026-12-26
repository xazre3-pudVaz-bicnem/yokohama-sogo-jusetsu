"use client";

import { PHOTO_RULES } from "@/lib/contact-fields";

/**
 * 写真を、送る前に画面側で縮めて JPEG にする（長い辺 1600px）。読めない形式のときは null。
 * 大きいままだと受け取れる上限を超えるため。縮めるときに、写真に入っている撮影場所などの付属の情報も取り除かれる
 * （新しい画像として描き直すため）。給湯器・太陽光発電の専門サイトのフォームと同じ処理。
 */
export async function shrinkPhoto(file: File): Promise<Blob | null> {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, PHOTO_RULES.maxEdge / Math.max(bitmap.width, bitmap.height));
    const w = Math.max(1, Math.round(bitmap.width * scale));
    const h = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    // 透明な部分のある PNG（画面の写しなど）が黒くならないよう、白で塗ってから描く
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(bitmap, 0, 0, w, h);
    bitmap.close();
    for (const quality of [0.82, 0.7, 0.55]) {
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
      if (blob && blob.size <= PHOTO_RULES.maxFileBytes) return blob;
    }
    return null;
  } catch {
    return null;
  }
}
