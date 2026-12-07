import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import type { ReactElement } from "react";
import { ArrowDown, Download, Heart, Loader2, Play, Plus, Star } from "lucide-react";
import { toast } from "sonner";
import { downloadKeepsake, fetchPhotos, heartPhoto, loadIds, saveIds } from "@/lib/album";
import type { AlbumPhoto } from "@/lib/album";
import { UploadPanel } from "@/components/album/UploadPanel";
import { Viewer } from "@/components/album/Viewer";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "ICSK Class 10 — Farewell Album" },
      { name: "description", content: "Scan, share and keep every photo from the ICSK Farewell — the ICSK Class 10 farewell album." },
      { property: "og:title", content: "ICSK Class 10 — Farewell Album" },
      { property: "og:description", content: "Scan, share and keep every photo from the ICSK Class 10 farewell." },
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
  const [zipping, setZipping] = useState<number | null>(null);
  const [viewer, setViewer] = useState<{ index: number; slideshow: boolean } | null>(null);

  useEffect(() => {
    setFavorites(new Set(loadIds(FAV_KEY)));
    setMine(new Set(loadIds(MINE_KEY)));
    setHearted(new Set(loadIds(HEART_KEY)));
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

  const keepsake = (): void => {
    const favs = photos.filter((p) => favorites.has(p.id));
    if (favs.length === 0) {
      toast("Star a few photos first — they'll be bundled into your keepsake.");
      return;
    }
    setZipping(0);
    downloadKeepsake(favs, setZipping)
      .then(() => toast.success("Keepsake saved"))
      .catch(() => { toast.error("Couldn't build your keepsake. Try again."); })
      .finally(() => { setZipping(null); });
  };

  const onUploaded = (ids: Array<string>): void => {
    const next = new Set([...mine, ...ids]);
    setMine(next);
    saveIds(MINE_KEY, [...next]);
    void qc.invalidateQueries({ queryKey: ["photos"] });
  };

  return (
    <div className="min-h-screen bg-background font-sans text-foreground">
      <Intro photos={photos} onAdd={() => { setUploadOpen(true); }} />

      <section id="album" className="border-y border-border">
        <div className="mx-auto grid max-w-7xl grid-cols-2 md:grid-cols-4">
          <Stat label="Photographs" value={photos.length} />
          <Stat label="Contributors" value={contributors} />
          <Stat label="Hearts" value={photos.reduce((sum, p) => sum + p.hearts, 0)} />
          <Stat label="Your stars" value={favorites.size} />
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
                {f === "all" ? "Everyone" : f === "favorites" ? "Starred" : "Mine"}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
          <button
            type="button"
            disabled={shown.length === 0}
            onClick={() => { setViewer({ index: 0, slideshow: true }); }}
            className="flex items-center gap-2 border border-border px-3 py-2 font-mono text-[11px] uppercase tracking-[0.2em] hover:bg-accent disabled:opacity-30"
          >
            <Play className="size-3.5" /> <span className="hidden sm:inline">Slideshow</span>
          </button>
          <button
            type="button"
            disabled={zipping !== null}
            onClick={keepsake}
            className="flex items-center gap-2 border border-border px-3 py-2 font-mono text-[11px] uppercase tracking-[0.2em] hover:bg-accent disabled:opacity-60"
          >
            {zipping === null ? <Download className="size-3.5" /> : <Loader2 className="size-3.5 animate-spin" />}
            <span className="hidden sm:inline">{zipping === null ? "Keepsake" : `${zipping}/${favorites.size}`}</span>
          </button>
          </div>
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
            title={filter === "all" ? "The album is empty" : filter === "favorites" ? "Nothing starred yet" : "You haven't shared yet"}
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
          <span>ICSK · Class 10</span><span>Until we meet again</span>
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

      {viewer === null ? null : (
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
      )}

    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }): ReactElement {
  return (
    <div className="flex flex-col justify-between border-r border-border p-5 last:border-r-0 md:p-8">
      <p className="font-mono text-[11px] uppercase tracking-[0.25em] text-muted-foreground">{label}</p>
      <p className="mt-6 font-display text-5xl italic tabular-nums md:text-6xl">{String(value).padStart(2, "0")}</p>
    </div>
  );
}

function Empty({ title, body }: { title: string; body: string }): ReactElement {
  return (
    <div className="border border-dashed border-border px-6 py-20 text-center">
      <p className="font-display text-3xl italic">{title}</p>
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

const WORD = "Farewell";

function Intro({ photos, onAdd }: { photos: Array<AlbumPhoto>; onAdd: () => void }): ReactElement {
  const strip = photos.slice(0, 12);
  return (
    <section className="relative flex min-h-[100svh] flex-col overflow-hidden">
      <div className="mx-auto grid w-full max-w-7xl grid-cols-[minmax(0,1fr)_auto] items-center px-4 pt-5 md:px-8">
        <p className="font-mono text-[11px] uppercase tracking-[0.35em] text-muted-foreground">Indian Community School Kuwait</p>
        <p className="font-mono text-[11px] uppercase tracking-[0.35em] text-muted-foreground">MMXXVI</p>
      </div>

      <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col justify-center px-4 md:px-8">
        <div className="flex items-end gap-4 md:gap-8">
          <span className="animate-letter font-sans text-sm font-semibold uppercase tracking-[0.5em] md:text-base" style={{ animationDelay: "100ms" }}>ICSK</span>
          <span className="h-px flex-1 bg-border" />
          <span className="animate-letter font-sans text-sm font-semibold uppercase tracking-[0.5em] md:text-base" style={{ animationDelay: "200ms" }}>Class</span>
        </div>
        <div className="relative mt-2 flex items-center">
          <h1 className="font-display text-[26vw] font-normal italic leading-[1] tracking-[-0.03em] md:text-[13rem]" aria-label="ICSK Class 10 Farewell">
            {WORD.split("").map((ch, i) => (
              <span key={`${ch}-${i}`} className="animate-letter text-silver" style={{ animationDelay: `${300 + i * 70}ms` }}>{ch}</span>
            ))}
          </h1>
        </div>
        <div className="mt-2 grid grid-cols-[auto_minmax(0,1fr)] items-end gap-6 md:gap-10">
          <span className="animate-letter font-display text-[34vw] font-black leading-[0.75] tracking-[-0.06em] text-outline md:text-[17rem]" style={{ animationDelay: "900ms" }}>10</span>
          <div className="animate-rise min-w-0 pb-3" style={{ animationDelay: "1200ms" }}>
            <p className="max-w-sm font-display text-xl italic leading-snug text-muted-foreground md:text-3xl">
              Ten years of corridors, laughter and late bells — gathered in one album.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={onAdd}
                className="inline-flex h-12 items-center gap-3 bg-primary px-6 font-sans text-xs font-bold uppercase tracking-[0.3em] text-primary-foreground transition-transform hover:-translate-y-0.5 md:h-14 md:px-8"
              >
                <Plus className="size-4" /> Add your photos
              </button>
              <a href="#album" className="inline-flex h-12 items-center gap-3 border border-border px-6 font-sans text-xs font-bold uppercase tracking-[0.3em] hover:bg-accent md:h-14">
                <ArrowDown className="size-4" /> View album
              </a>
            </div>
          </div>
        </div>
      </div>

      {strip.length > 0 ? (
        <div className="relative border-t border-border py-3" aria-hidden="true">
          <div className="animate-marquee flex w-max gap-3">
            {[...strip, ...strip].map((p, i) => (
              <img key={`${p.id}-${i}`} src={p.url} alt="" className="h-24 w-auto grayscale transition hover:grayscale-0 md:h-32" />
            ))}
          </div>
        </div>
      ) : null}
    </section>
  );
}
