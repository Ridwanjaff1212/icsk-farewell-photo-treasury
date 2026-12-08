import { useEffect, useState } from "react";
import type { ReactElement } from "react";
import { Camera, ImagePlus, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { uploadPhoto } from "@/lib/album";

const NAME_KEY = "icsk-guest";

interface Props {
  open: boolean;
  onClose: () => void;
  onUploaded: (ids: Array<string>) => void;
}

interface Picked {
  file: File;
  preview: string;
}

export function UploadPanel({ open, onClose, onUploaded }: Props): ReactElement | null {
  const [picked, setPicked] = useState<Array<Picked>>([]);
  const [name, setName] = useState("");
  const [role, setRole] = useState("");
  const [caption, setCaption] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(0);

  useEffect(() => {
    const raw = window.localStorage.getItem(NAME_KEY);
    if (raw !== null) {
      const [n = "", r = ""] = raw.split("|");
      setName(n);
      setRole(r);
    }
  }, []);

  if (!open) {
    return null;
  }

  const addFiles = (list: FileList | null): void => {
    if (list === null) {
      return;
    }
    const next = Array.from(list)
      .filter((f) => f.type.startsWith("image/"))
      .map((file) => ({ file, preview: URL.createObjectURL(file) }));
    setPicked((prev) => [...prev, ...next]);
  };

  const reset = (): void => {
    for (const p of picked) {
      URL.revokeObjectURL(p.preview);
    }
    setPicked([]);
    setCaption("");
    setDone(0);
  };

  const submit = async (): Promise<void> => {
    if (picked.length === 0 || name.trim() === "") {
      return;
    }
    setBusy(true);
    window.localStorage.setItem(NAME_KEY, `${name.trim()}|${role.trim()}`);
    const queue = [...picked];
    const results: Array<PromiseSettledResult<string>> = [];
    const worker = async (): Promise<void> => {
      const p = queue.shift();
      if (p === undefined) {
        return;
      }
      try {
        const id = await uploadPhoto({ file: p.file, guestName: name, guestRole: role, caption });
        results.push({ status: "fulfilled", value: id });
      } catch (error: unknown) {
        results.push({ status: "rejected", reason: error });
      }
      setDone((d) => d + 1);
      await worker();
    };
    await Promise.all([worker(), worker(), worker(), worker()]);
    const ids = results.flatMap((r) => (r.status === "fulfilled" ? [r.value] : []));
    const failed = results.length - ids.length;
    setBusy(false);
    if (ids.length > 0) {
      toast.success(`${ids.length} photo${ids.length === 1 ? "" : "s"} added to the album`);
      onUploaded(ids);
    }
    if (failed > 0) {
      toast.error(`${failed} photo${failed === 1 ? "" : "s"} couldn't be uploaded. Try again.`);
    }
    reset();
    onClose();
  };

  const canSend = picked.length > 0 && name.trim() !== "" && !busy;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-background/80 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Add your photos">
      <div className="animate-rise flex h-full w-full max-w-xl flex-col border-l border-border bg-background">
        <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-4 sm:px-6">
          <div>
            <p className="font-mono text-[9px] uppercase tracking-[0.15em] text-muted-foreground sm:text-[11px] sm:tracking-[0.25em]">Farewell 2k26 · Live Photo Wall</p>
            <h2 className="font-display text-2xl italic sm:text-3xl">Add your photos</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="grid size-11 place-items-center border border-border transition-colors hover:bg-accent">
            <X className="size-4" />
          </button>
        </div>

        <div className="flex-1 space-y-8 overflow-y-auto px-4 py-5 sm:px-6 sm:py-6">
          <section>
            <p className="mb-3 font-mono text-[11px] uppercase tracking-[0.25em] text-muted-foreground">01 / Choose</p>
            <div className="grid grid-cols-2 gap-px border border-border bg-border">
              <label className="flex cursor-pointer flex-col items-start gap-6 bg-background p-5 transition-colors hover:bg-accent">
                <ImagePlus className="size-6" />
                <span className="font-display text-xl italic">From gallery</span>
                <input type="file" accept="image/*" multiple className="sr-only" onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }} />
              </label>
              <label className="flex cursor-pointer flex-col items-start gap-6 bg-background p-5 transition-colors hover:bg-accent">
                <Camera className="size-6" />
                <span className="font-display text-xl italic">Take a photo</span>
                <input type="file" accept="image/*" capture="environment" multiple className="sr-only" onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }} />
              </label>
            </div>
            {picked.length > 0 ? (
              <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-4">
                {picked.map((p, i) => (
                  <div key={p.preview} className="group relative aspect-square overflow-hidden border border-border">
                    <img src={p.preview} alt={`Selected ${i + 1}`} className="size-full object-cover" />
                    <button
                      type="button"
                      aria-label="Remove photo"
                      onClick={() => { URL.revokeObjectURL(p.preview); setPicked((prev) => prev.filter((x) => x.preview !== p.preview)); }}
                      className="absolute right-1 top-1 grid size-6 place-items-center bg-background/90"
                    >
                      <X className="size-3" />
                    </button>
                  </div>
                ))}
              </div>
            ) : null}
            <p className="mt-2 font-mono text-[11px] text-muted-foreground">{picked.length} selected · add as many as you like</p>
          </section>

          <section className="space-y-4">
            <p className="font-mono text-[11px] uppercase tracking-[0.25em] text-muted-foreground">02 / About you</p>
            <Field label="Your name *" value={name} onChange={setName} placeholder="e.g. Sara Al-Mutairi" max={60} />
            <Field label="Class / role" value={role} onChange={setRole} placeholder="e.g. Grade 12B, Teacher, Parent" max={60} />
            <Field label="Caption" value={caption} onChange={setCaption} placeholder="Say something about the moment" max={200} />
          </section>
        </div>

        <div className="border-t border-border p-4 sm:p-6">
          <button
            type="button"
            disabled={!canSend}
            onClick={() => { void submit(); }}
            className="flex h-14 w-full items-center justify-center gap-3 bg-primary font-sans text-xs font-bold uppercase tracking-[0.3em] text-primary-foreground transition-opacity disabled:opacity-30"
          >
            {busy ? <><Loader2 className="size-4 animate-spin" /> Uploading {done}/{picked.length}</> : `Share ${picked.length > 0 ? picked.length : ""} to album`}
          </button>
        </div>
      </div>
    </div>
  );
}

interface FieldProps {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  max: number;
}

function Field({ label, value, onChange, placeholder, max }: FieldProps): ReactElement {
  return (
    <label className="block">
      <span className="mb-1 block text-xs uppercase tracking-[0.15em] text-muted-foreground">{label}</span>
      <input
        value={value}
        maxLength={max}
        placeholder={placeholder}
        onChange={(e) => { onChange(e.target.value); }}
        className="h-12 w-full border border-input bg-transparent px-3 text-base outline-hidden placeholder:text-muted-foreground/60 focus:border-ring"
      />
    </label>
  );
}
