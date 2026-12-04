"use client";
import { useEffect, useRef, useState } from "react";
import { toJpeg } from "@/lib/media/to-jpeg";

export type Photo = { id: string; url: string; blob: Blob };

const UNREADABLE = "Couldn't read one of your photos. Try a JPG or PNG.";

/** Picked photos, re-encoded to JPEG with preview URLs that get cleaned up. */
export function usePhotos(max: number) {
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [preparing, setPreparing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const urls = useRef(new Set<string>());

  useEffect(() => {
    const live = urls.current;
    return () => live.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  async function add(files: File[]) {
    const room = max - photos.length;
    const chosen = files.slice(0, room);
    setError(files.length > room ? `Up to ${max} photos per post.` : null);
    if (chosen.length === 0) return;
    setPreparing(true);
    const results = await Promise.allSettled(chosen.map(toJpeg));
    const blobs = results.flatMap((r) => (r.status === "fulfilled" ? [r.value] : []));
    if (blobs.length < chosen.length) setError(UNREADABLE);
    const added = blobs.map((blob) => {
      const url = URL.createObjectURL(blob);
      urls.current.add(url);
      return { id: crypto.randomUUID(), url, blob };
    });
    setPhotos((prev) => [...prev, ...added].slice(0, max));
    setPreparing(false);
  }

  function release(url: string) {
    URL.revokeObjectURL(url);
    urls.current.delete(url);
  }

  function remove(id: string) {
    const photo = photos.find((p) => p.id === id);
    if (photo) release(photo.url);
    setPhotos((prev) => prev.filter((p) => p.id !== id));
  }

  function clear() {
    photos.forEach((p) => release(p.url));
    setPhotos([]);
    setError(null);
  }

  return { photos, preparing, error, add, remove, clear };
}
