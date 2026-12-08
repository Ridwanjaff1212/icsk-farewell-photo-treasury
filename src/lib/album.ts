import { supabase } from "@/integrations/supabase/client";

export interface AlbumPhoto {
  id: string;
  guestName: string;
  guestRole: string | null;
  caption: string | null;
  hearts: number;
  createdAt: string;
  url: string;
  path: string;
}

const BUCKET = "photos";

export async function fetchPhotos(): Promise<Array<AlbumPhoto>> {
  const { data, error } = await supabase
    .from("photos")
    .select("*")
    .order("created_at", { ascending: false });
  if (error !== null) {
    throw new Error(error.message);
  }
  // Keep the current ZZ-named test uploads out of the public album and its totals.
  const albumRows = data.filter((row) => !/^zz(?:\s|[-_])/iu.test(row.guest_name.trim()));
  if (albumRows.length === 0) {
    return [];
  }
  const { data: signed, error: signError } = await supabase.storage
    .from(BUCKET)
    .createSignedUrls(
      albumRows.map((row) => row.image_path),
      60 * 60 * 6,
    );
  if (signError !== null) {
    throw new Error(signError.message);
  }
  const urls = new Map<string, string>();
  for (const item of signed) {
    if (item.path !== null && item.signedUrl !== null && item.signedUrl !== "") {
      urls.set(item.path, item.signedUrl);
    }
  }
  return albumRows.map((row) => ({
    id: row.id,
    guestName: row.guest_name,
    guestRole: row.guest_role,
    caption: row.caption,
    hearts: row.hearts,
    createdAt: row.created_at,
    path: row.image_path,
    url: urls.get(row.image_path) ?? "",
  }));
}

export interface UploadInput {
  file: File;
  guestName: string;
  guestRole: string;
  caption: string;
}

export async function uploadPhoto(input: UploadInput): Promise<string> {
  const ext = input.file.name.split(".").pop() ?? "jpg";
  const path = `${Date.now()}-${crypto.randomUUID()}.${ext.toLowerCase()}`;
  const { error: upError } = await supabase.storage
    .from(BUCKET)
    .upload(path, input.file, { contentType: input.file.type, upsert: false });
  if (upError !== null) {
    throw new Error(upError.message);
  }
  const { data, error } = await supabase
    .from("photos")
    .insert({
      guest_name: input.guestName.trim(),
      guest_role: input.guestRole.trim() === "" ? null : input.guestRole.trim(),
      caption: input.caption.trim() === "" ? null : input.caption.trim(),
      image_path: path,
    })
    .select("id")
    .single();
  if (error !== null) {
    throw new Error(error.message);
  }
  return data.id;
}

export async function heartPhoto(id: string): Promise<void> {
  const { error } = await supabase.rpc("heart_photo", { _id: id });
  if (error !== null) {
    throw new Error(error.message);
  }
}

export async function downloadPhoto(photo: AlbumPhoto): Promise<void> {
  const res = await fetch(photo.url);
  const blob = await res.blob();
  const href = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = href;
  a.download = `icsk-farewell-${photo.guestName.replaceAll(/\s+/gu, "-").toLowerCase()}-${photo.id.slice(0, 6)}.${photo.path.split(".").pop() ?? "jpg"}`;
  document.body.append(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(href);
}

function readIds(key: string): Array<string> {
  const raw = window.localStorage.getItem(key);
  if (raw === null) {
    return [];
  }
  const parsed: unknown = JSON.parse(raw);
  return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === "string") : [];
}

export function loadIds(key: string): Array<string> {
  try {
    return readIds(key);
  } catch {
    return [];
  }
}

export function saveIds(key: string, ids: Array<string>): void {
  window.localStorage.setItem(key, JSON.stringify(ids));
}

export async function downloadKeepsake(photos: Array<AlbumPhoto>, onProgress: (done: number) => void): Promise<void> {
  const { default: JSZip } = await import("jszip");
  const zip = new JSZip();
  let done = 0;
  await Promise.all(
    photos.map(async (p, i) => {
      const blob = await (await fetch(p.url)).blob();
      const ext = p.path.split(".").pop() ?? "jpg";
      zip.file(`${String(i + 1).padStart(3, "0")}-${p.guestName.replaceAll(/\s+/gu, "-")}.${ext}`, blob);
      done += 1;
      onProgress(done);
    }),
  );
  const out = await zip.generateAsync({ type: "blob" });
  const href = URL.createObjectURL(out);
  const a = document.createElement("a");
  a.href = href;
  a.download = "ICSK-Class-10-Keepsake.zip";
  document.body.append(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(href);
}

const SYNC_KEY = "icsk-sync-code";

export function getSyncCode(): string {
  const existing = window.localStorage.getItem(SYNC_KEY);
  if (existing !== null && /^[A-Z0-9]{6}$/u.test(existing)) {
    return existing;
  }
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  const code = Array.from(bytes, (b) => alphabet[b % alphabet.length] ?? "A").join("");
  window.localStorage.setItem(SYNC_KEY, code);
  return code;
}

export function setSyncCode(code: string): void {
  window.localStorage.setItem(SYNC_KEY, code.toUpperCase());
}

export async function fetchRemoteFavorites(code: string): Promise<Array<string>> {
  const { data, error } = await supabase.rpc("get_favorites", { _code: code });
  if (error !== null) {
    throw new Error(error.message);
  }
  return data;
}

export async function saveRemoteFavorites(code: string, ids: Array<string>): Promise<void> {
  const { error } = await supabase.rpc("save_favorites", { _code: code, _ids: ids });
  if (error !== null) {
    throw new Error(error.message);
  }
}
