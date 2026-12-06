import { AnimatePresence, motion } from 'framer-motion';
import { ImagePlus, Star, Trash2, UploadCloud } from 'lucide-react';
import { useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import { useDB } from '@/store/db';
import { toast } from '@/store/ui';

/* Files are uploaded to the API (/admin/media). The server checks the real file type
   from its bytes and stores it; we keep only the returned URL. */
const MAX_MB = 3;

function readFiles(files, onDone) {
  const list = [...files].filter((f) => /^image\/(jpeg|png|webp|gif)$/.test(f.type));
  if (!list.length) return toast('Use a JPEG, PNG, WebP or GIF image', 'error');
  const big = list.find((f) => f.size > MAX_MB * 1024 * 1024);
  if (big) return toast(`${big.name} is over ${MAX_MB} MB`, 'error');
  toast(`Uploading ${list.length} image${list.length > 1 ? 's' : ''}…`, 'info');
  useDB
    .getState()
    .uploadImages(list)
    .then(onDone)
    .catch(() => {});
}

/** Single image (category, banner, kit). */
export function ImageField({ value, onChange, aspect = 'aspect-[16/9]', contain }) {
  const ref = useRef(null);
  const [over, setOver] = useState(false);
  return (
    <div
      onDragOver={(e) => (e.preventDefault(), setOver(true))}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        readFiles(e.dataTransfer.files, (urls) => urls[0] && onChange(urls[0]));
      }}
      className={cn('group relative overflow-hidden rounded-xl border-2 border-dashed transition', aspect, over ? 'border-accent bg-accent-soft' : 'border-border bg-surface-2', value && 'border-solid')}
    >
      {value ? (
        <>
          <img src={value} alt="" className={cn('h-full w-full', contain ? 'photo-tile object-contain p-2' : 'object-cover')} />
          <div className="absolute inset-0 flex items-center justify-center gap-2 bg-[#06121f]/55 opacity-0 transition group-hover:opacity-100">
            <button type="button" onClick={() => ref.current?.click()} className="rounded-lg bg-white px-3 py-1.5 text-xs font-bold text-[#0b2a4a]">
              Replace
            </button>
            <button type="button" onClick={() => onChange('')} className="rounded-lg bg-white/15 px-3 py-1.5 text-xs font-bold text-white backdrop-blur">
              Remove
            </button>
          </div>
        </>
      ) : (
        <button type="button" onClick={() => ref.current?.click()} className="flex h-full w-full flex-col items-center justify-center gap-1.5 text-ink-muted transition hover:text-primary">
          <UploadCloud className="h-6 w-6" />
          <span className="text-xs font-semibold">Drop image or click to upload</span>
          <span className="text-[0.7rem]">PNG, JPG, WebP · up to {MAX_MB} MB</span>
        </button>
      )}
      <input ref={ref} type="file" accept="image/jpeg,image/png,image/webp,image/gif" hidden onChange={(e) => readFiles(e.target.files, (urls) => urls[0] && onChange(urls[0]))} />
    </div>
  );
}

/** Product gallery: first image is the cover; click star to make cover. */
export function GalleryField({ value = [], onChange }) {
  const ref = useRef(null);
  const [over, setOver] = useState(false);
  const add = (urls) => onChange([...value, ...urls].slice(0, 8));
  return (
    <div
      onDragOver={(e) => (e.preventDefault(), setOver(true))}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        readFiles(e.dataTransfer.files, add);
      }}
      className={cn('rounded-xl transition', over && 'ring-4 ring-accent/20')}
    >
      <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
        <AnimatePresence initial={false}>
          {value.map((src, i) => (
            <motion.div
              key={src.slice(-40) + i}
              layout
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className={cn('photo-tile group relative aspect-square overflow-hidden rounded-xl border-2', i === 0 ? 'border-primary' : 'border-transparent')}
            >
              <img src={src} alt="" className="h-full w-full object-contain p-1.5" />
              {i === 0 && <span className="absolute top-1.5 left-1.5 rounded-md bg-primary px-1.5 py-0.5 text-[0.6rem] font-bold text-primary-fg">COVER</span>}
              <div className="absolute inset-x-1.5 bottom-1.5 flex justify-end gap-1 opacity-0 transition group-hover:opacity-100">
                {i > 0 && (
                  <button type="button" title="Make cover" onClick={() => onChange([src, ...value.filter((_, k) => k !== i)])} className="grid h-7 w-7 place-items-center rounded-lg bg-white text-[#0b2a4a] shadow">
                    <Star className="h-3.5 w-3.5" />
                  </button>
                )}
                <button type="button" title="Remove" onClick={() => onChange(value.filter((_, k) => k !== i))} className="grid h-7 w-7 place-items-center rounded-lg bg-white text-[#d0312d] shadow">
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
        {value.length < 8 && (
          <button type="button" onClick={() => ref.current?.click()} className="flex aspect-square flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-border bg-surface-2 text-ink-muted transition hover:border-accent hover:text-accent">
            <ImagePlus className="h-5 w-5" />
            <span className="text-[0.7rem] font-semibold">Add</span>
          </button>
        )}
      </div>
      <p className="mt-2 text-xs text-ink-muted">Up to 8 images. Drag files here. The first image is shown on the store card.</p>
      <input ref={ref} type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple hidden onChange={(e) => readFiles(e.target.files, add)} />
    </div>
  );
}
