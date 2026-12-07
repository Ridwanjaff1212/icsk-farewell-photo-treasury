import { useCallback, useEffect, useState } from "react";
import type { ReactElement } from "react";
import { ChevronLeft, ChevronRight, Download, Heart, Pause, Play, Star, X } from "lucide-react";
import { toast } from "sonner";
import { downloadPhoto } from "@/lib/album";
import type { AlbumPhoto } from "@/lib/album";

interface Props {
  photos: Array<AlbumPhoto>;
  index: number;
  slideshow: boolean;
  favorites: Set<string>;
  hearted: Set<string>;
  onIndex: (i: number) => void;
  onClose: () => void;
  onFavorite: (id: string) => void;
  onHeart: (id: string) => void;
}

export function Viewer(props: Props): ReactElement | null {
  const { photos, index, slideshow, favorites, hearted, onIndex, onClose, onFavorite, onHeart } = props;
  const reduced = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const [playing, setPlaying] = useState(slideshow && !reduced);
  const total = photos.length;

  const go = useCallback((delta: number): void => {
    if (total > 0) {
      onIndex((index + delta + total) % total);
    }
  }, [index, total, onIndex]);

  useEffect(() => {
    const t = playing ? window.setTimeout(() => { go(1); }, 5000) : 0;
    return () => { window.clearTimeout(t); };
  }, [playing, go]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === "ArrowRight") { go(1); }
      if (e.key === "ArrowLeft") { go(-1); }
      if (e.key === "Escape") { onClose(); }
      if (e.key === " ") { e.preventDefault(); setPlaying((p) => !p); }
    };
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("keydown", onKey); };
  }, [go, onClose]);

  const photo = photos[index];
  if (photo === undefined) {
    return null;
  }
  const fav = favorites.has(photo.id);
  const hearts = photo.hearts + (hearted.has(photo.id) ? 1 : 0);

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-background" role="dialog" aria-modal="true" aria-label="Photo viewer">
      <div className="flex items-center justify-between border-b border-border px-4 py-3 md:px-6">
        <p className="font-mono text-xs tracking-[0.2em] text-muted-foreground">
          {String(index + 1).padStart(3, "0")} / {String(total).padStart(3, "0")}
        </p>
        <div className="flex gap-px border border-border bg-border">
          <IconBtn label={playing ? "Pause slideshow" : "Play slideshow"} onClick={() => { setPlaying((p) => !p); }}>
            {playing ? <Pause className="size-4" /> : <Play className="size-4" />}
          </IconBtn>
          <IconBtn label="Close viewer" onClick={onClose}><X className="size-4" /></IconBtn>
        </div>
      </div>

      <div className="relative flex min-h-0 flex-1 items-center justify-center p-4">
        <img key={photo.id} src={photo.url} alt={photo.caption ?? `Photo by ${photo.guestName}`} className="animate-rise max-h-full max-w-full object-contain"
          style={playing ? { animation: "kenburns 5s ease-out forwards" } : undefined} />
        <button type="button" aria-label="Previous photo" onClick={() => { go(-1); }} className="absolute left-2 top-1/2 grid size-12 -translate-y-1/2 place-items-center border border-border bg-background/70 hover:bg-accent md:left-6">
          <ChevronLeft className="size-5" />
        </button>
        <button type="button" aria-label="Next photo" onClick={() => { go(1); }} className="absolute right-2 top-1/2 grid size-12 -translate-y-1/2 place-items-center border border-border bg-background/70 hover:bg-accent md:right-6">
          <ChevronRight className="size-5" />
        </button>
        {playing ? (
          <div className="absolute bottom-0 left-0 h-px w-full bg-border">
            <div key={`${photo.id}-bar`} className="h-full bg-primary" style={{ animation: "grow 5s linear forwards" }} />
          </div>
        ) : null}
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 border-t border-border px-4 py-4 md:px-6">
        <div className="min-w-0">
          <p className="truncate font-display text-2xl italic">{photo.guestName}</p>
          <p className="truncate text-sm text-muted-foreground">
            {[photo.guestRole, photo.caption].filter((v) => v !== null && v !== "").join(" — ")}
          </p>
        </div>
        <div className="flex gap-px border border-border bg-border">
          <IconBtn label="Heart" onClick={() => { onHeart(photo.id); }}>
            <Heart className={`size-4 ${hearted.has(photo.id) ? "fill-current" : ""}`} /><span className="ml-1 font-mono text-xs">{hearts}</span>
          </IconBtn>
          <IconBtn label={fav ? "Remove from favorites" : "Add to favorites"} onClick={() => { onFavorite(photo.id); }}>
            <Star className={`size-4 ${fav ? "fill-current" : ""}`} />
          </IconBtn>
          <IconBtn label="Save photo" onClick={() => { downloadPhoto(photo).catch(() => { toast.error("Couldn't save this photo"); }); }}>
            <Download className="size-4" />
          </IconBtn>
        </div>
      </div>
      <style>{"@keyframes grow{from{width:0}to{width:100%}}"}</style>
    </div>
  );
}

function IconBtn({ label, onClick, children }: { label: string; onClick: () => void; children: ReactElement | Array<ReactElement> }): ReactElement {
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick} className="flex h-10 min-w-10 items-center justify-center bg-background px-3 transition-colors hover:bg-accent">
      {children}
    </button>
  );
}
