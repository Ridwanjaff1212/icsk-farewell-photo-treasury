import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import type { ReactElement } from "react";
import { Heart, Play, Plus, QrCode, Star, X } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { toast } from "sonner";
import { fetchPhotos, heartPhoto, loadIds, saveIds } from "@/lib/album";
import type { AlbumPhoto } from "@/lib/album";
import { UploadPanel } from "@/components/album/UploadPanel";
import { Viewer } from "@/components/album/Viewer";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "ICSK Farewell — Shared Album" },
      { name: "description", content: "Scan, share and keep every photo from the ICSK Farewell in one shared album." },
      { property: "og:title", content: "ICSK Farewell — Shared Album" },
      { property: "og:description", content: "Scan, share and keep every photo from the ICSK Farewell." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

type Filter = "all" | "favorites" | "mine";
const FAV_KEY = "icsk-favorites";
const MINE_KEY = "icsk-mine";
const HEART_KEY = "icsk-hearted";

function Index(): ReactElement {
  const qc = useQueryClient();
  const [ready, setReady] = useState(false);
  const [favorites, setFavorites] = useState<Set<string>>(new Set());
  const [mine, setMine] = useState<Set<string>>(new Set());
  const [hearted, setHearted] = useState<Set<string>>(new Set());
  const [filter, setFilter] = useState<Filter>("all");
  const [uploadOpen, setUploadOpen] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [viewer, setViewer] = useState<{ index: number; slideshow: boolean } | null>(null);
  const [origin, setOrigin] = useState("");

  useEffect(() => {
    setFavorites(new Set(loadIds(FAV_KEY)));
    setMine(new Set(loadIds(MINE_KEY)));
    setHearted(new Set(loadIds(HEART_KEY)));
    setOrigin(window.location.origin);
    setReady(true);
  }, []);

  const { data: photos = [], isPending, isError } = useQuery({
    queryKey: ["photos"],
    queryFn: fetchPhotos,
    enabled: ready,
    refetchInterval: 20_000,
  });

  const shown = useMemo(() => {
    if (filter === "favorites") { return photos.filter((p) => favorites.has(p.id)); }
    if (filter === "mine") { return photos.filter((p) => mine.has(p.id)); }
    return photos;
  }, [photos, filter, favorites, mine]);

  const contributors = useMemo(() => new Set(photos.map((p) => p.guestName.toLowerCase())).size, [photos]);

  const toggleFav = (id: string): void => {
    setFavorites((prev) => {
      const next = new Set(prev);
      if (next.has(id)) { next.delete(id); } else { next.add(id); }
      saveIds(FAV_KEY, [...next]);
      return next;
    });
  };

  const heart = (id: string): void => {
    if (hearted.has(id)) { return; }
    const next = new Set(hearted).add(id);
    setHearted(next);
    saveIds(HEART_KEY, [...next]);
    heartPhoto(id).catch(() => { toast.error("Couldn't send your heart"); });
  };

  const onUploaded = (ids: Array<string>): void => {
    const next = new Set([...mine, ...ids]);
    setMine(next);
    saveIds(MINE_KEY, [...next]);
    void qc.invalidateQueries({ queryKey: ["photos"] });
  };

  return (
    <div className="min-h-screen bg-background font-sans text-foreground">
      <header className="border-b border-border">
        <div className="mx-auto grid max-w-7xl grid-cols-[minmax(0,1fr)_auto] items-center px-4 py-3 md:px-8">
          <p className="font-mono text-[11px] uppercase tracking-[0.3em] text-muted-foreground">ICSK · Class of 2026</p>
          <button type="button" onClick={() => { setQrOpen(true); }} className="flex items-center gap-2 border border-border px-3 py-2 font-mono text-[11px] uppercase tracking-[0.2em] hover:bg-accent">
            <QrCode className="size-4" /> Share QR
          </button>
        </div>
      </header>

      <section className="border-b border-border">
        <div className="mx-auto grid max-w-7xl md:grid-cols-[minmax(0,1fr)_320px]">
          <div className="border-border px-4 py-12 md:border-r md:px-8 md:py-20">
            <p className="animate-rise font-mono text-xs uppercase tracking-[0.3em] text-muted-foreground">Shared album — 001</p>
            <h1 className="animate-rise mt-4 font-display text-[18vw] font-extrabold uppercase leading-[0.82] tracking-[-0.04em] md:text-[9.5rem]">
              ICSK<br /><span className="text-silver">Farewell</span>
            </h1>
            <p className="animate-rise mt-8 max-w-md text-base text-muted-foreground">
              Every photo from tonight, in one place. Add yours, browse everyone's, keep the ones you love.
            </p>
            <button
              type="button"
              onClick={() => { setUploadOpen(true); }}
              className="animate-rise mt-8 inline-flex h-14 items-center gap-3 bg-primary px-8 font-display text-sm font-bold uppercase tracking-[0.2em] text-primary-foreground transition-transform hover:-translate-y-0.5"
            >
              <Plus className="size-5" /> Add your photos
            </button>
          </div>
          <div className="grid grid-cols-2 border-t border-border md:grid-cols-1 md:border-t-0">
            <Stat label="Photos" value={photos.length} />
            <Stat label="Contributors" value={contributors} />
            <Stat label="Your favorites" value={favorites.size} />
            <Stat label="Hearts given" value={photos.reduce((s, p) => s + p.hearts, 0)} />
          </div>
        </div>
      </section>

      <div className="sticky top-0 z-30 border-b border-border bg-background/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 py-3 md:px-8">
          <div className="flex gap-px border border-border bg-border" role="tablist" aria-label="Filter photos">
            {(["all", "favorites", "mine"] as const).map((f) => (
              <button
                key={f}
                type="button"
                role="tab"
                aria-selected={filter === f}
                onClick={() => { setFilter(f); }}
                className={`px-3 py-2 font-mono text-[11px] uppercase tracking-[0.2em] transition-colors md:px-4 ${filter === f ? "bg-primary text-primary-foreground" : "bg-background hover:bg-accent"}`}
              >
                {f === "all" ? "All" : f === "favorites" ? "Favorites" : "Mine"}
              </button>
            ))}
          </div>
          <button
            type="button"
            disabled={shown.length === 0}
            onClick={() => { setViewer({ index: 0, slideshow: true }); }}
            className="flex items-center gap-2 border border-border px-3 py-2 font-mono text-[11px] uppercase tracking-[0.2em] hover:bg-accent disabled:opacity-30"
          >
            <Play className="size-3.5" /> Slideshow
          </button>
        </div>
      </div>

      <main className="mx-auto max-w-7xl px-4 py-8 md:px-8">
        {isError ? <Empty title="Couldn't load the album" body="Check your connection and refresh the page." /> : null}
        {!isError && isPending ? (
          <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
            {Array.from({ length: 8 }, (_, i) => <div key={i} className="aspect-[4/5] animate-pulse bg-muted" />)}
          </div>
        ) : null}
        {!isPending && !isError && shown.length === 0 ? (
          <Empty
            title={filter === "all" ? "The album is empty" : filter === "favorites" ? "No favorites yet" : "You haven't shared yet"}
            body={filter === "favorites" ? "Tap the star on any photo to keep it here." : "Be the first — add a photo from tonight."}
          />
        ) : null}
        <div className="columns-2 gap-2 md:columns-3 lg:columns-4">
          {shown.map((p, i) => (
            <Tile
              key={p.id}
              photo={p}
              priority={i < 4}
              fav={favorites.has(p.id)}
              hearted={hearted.has(p.id)}
              onOpen={() => { setViewer({ index: i, slideshow: false }); }}
              onFav={() => { toggleFav(p.id); }}
              onHeart={() => { heart(p.id); }}
            />
          ))}
        </div>
      </main>

      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-7xl justify-between px-4 py-6 font-mono text-[11px] uppercase tracking-[0.25em] text-muted-foreground md:px-8">
          <span>ICSK Farewell</span><span>Keep the memories</span>
        </div>
      </footer>

      <button
        type="button"
        aria-label="Add your photos"
        onClick={() => { setUploadOpen(true); }}
        className="fixed bottom-5 right-5 z-40 grid size-16 place-items-center bg-primary text-primary-foreground shadow-2xl md:hidden"
      >
        <Plus className="size-6" />
      </button>

      <UploadPanel open={uploadOpen} onClose={() => { setUploadOpen(false); }} onUploaded={onUploaded} />

      {viewer !== null ? (
        <Viewer
          photos={shown}
          index={viewer.index}
          slideshow={viewer.slideshow}
          favorites={favorites}
          hearted={hearted}
          onIndex={(index) => { setViewer({ index, slideshow: viewer.slideshow }); }}
          onClose={() => { setViewer(null); }}
          onFavorite={toggleFav}
          onHeart={heart}
        />
      ) : null}

      {qrOpen ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-background/90 p-4 backdrop-blur" role="dialog" aria-modal="true" aria-label="Share QR code">
          <div className="animate-rise w-full max-w-sm border border-border bg-background">
            <div className="flex items-center justify-between border-b border-border px-5 py-3">
              <p className="font-mono text-[11px] uppercase tracking-[0.25em] text-muted-foreground">Scan to join</p>
              <button type="button" aria-label="Close" onClick={() => { setQrOpen(false); }} className="grid size-8 place-items-center hover:bg-accent"><X className="size-4" /></button>
            </div>
            <div className="p-8">
              <div className="bg-primary p-5">
                {origin === "" ? null : <QRCodeSVG value={origin} size={512} bgColor="transparent" fgColor="currentColor" className="h-auto w-full text-primary-foreground" />}
              </div>
              <p className="mt-6 font-display text-2xl font-extrabold uppercase">ICSK <span className="text-silver">Farewell</span></p>
              <p className="mt-1 break-all font-mono text-xs text-muted-foreground">{origin}</p>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }): ReactElement {
  return (
    <div className="flex flex-col justify-between border-b border-r border-border p-5 md:border-r-0">
      <p className="font-mono text-[11px] uppercase tracking-[0.25em] text-muted-foreground">{label}</p>
      <p className="mt-6 font-display text-5xl font-extrabold tabular-nums">{String(value).padStart(2, "0")}</p>
    </div>
  );
}

function Empty({ title, body }: { title: string; body: string }): ReactElement {
  return (
    <div className="border border-dashed border-border px-6 py-20 text-center">
      <p className="font-display text-2xl font-bold uppercase">{title}</p>
      <p className="mt-2 text-sm text-muted-foreground">{body}</p>
    </div>
  );
}

interface TileProps {
  photo: AlbumPhoto;
  priority: boolean;
  fav: boolean;
  hearted: boolean;
  onOpen: () => void;
  onFav: () => void;
  onHeart: () => void;
}

function Tile({ photo, priority, fav, hearted, onOpen, onFav, onHeart }: TileProps): ReactElement {
  return (
    <figure className="group animate-rise relative mb-2 break-inside-avoid overflow-hidden border border-border bg-card">
      <button type="button" onClick={onOpen} className="block w-full" aria-label={`Open photo by ${photo.guestName}`}>
        <img
          src={photo.url}
          alt={photo.caption ?? `Photo by ${photo.guestName}`}
          loading={priority ? "eager" : "lazy"}
          className="w-full transition-transform duration-500 group-hover:scale-[1.03]"
        />
      </button>
      <figcaption className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-t border-border px-3 py-2">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{photo.guestName}</p>
          {photo.guestRole === null ? null : <p className="truncate font-mono text-[10px] uppercase tracking-[0.15em] text-muted-foreground">{photo.guestRole}</p>}
        </div>
        <div className="flex shrink-0">
          <button type="button" aria-label="Heart" onClick={onHeart} className="flex h-8 items-center gap-1 px-2 hover:bg-accent">
            <Heart className={`size-4 ${hearted ? "fill-current" : ""}`} />
            <span className="font-mono text-[11px]">{photo.hearts + (hearted ? 1 : 0)}</span>
          </button>
          <button type="button" aria-label={fav ? "Remove from favorites" : "Add to favorites"} onClick={onFav} className="grid size-8 place-items-center hover:bg-accent">
            <Star className={`size-4 ${fav ? "fill-current" : ""}`} />
          </button>
        </div>
      </figcaption>
    </figure>
  );
}
