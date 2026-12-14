import { useEffect, useRef, useState } from "react";
import { useTranslation } from "@/lib/i18n";
import { uploadImage } from "@/services/contents/imageHandler";
import { Action } from "./EditorControls";
const accepted = ["image/jpeg", "image/png", "image/webp"];
export default function ProductUploadQueue({
  setGallery,
  onUploading,
  galleryCount = 0,
}) {
  const { t } = useTranslation();
  const c = (key) => t(`catalog.${key}`);
  const [queue, setQueue] = useState([]);
  const [error, setError] = useState("");
  const input = useRef(null);
  const active = useRef(new Set());
  const known = useRef(new Set());
  const mounted = useRef(true);
  const urls = useRef(new Set());
  const update = (id, changes) => {
    if (mounted.current)
      setQueue((previous) =>
        previous.map((row) => (row.id === id ? { ...row, ...changes } : row)),
      );
  };
  useEffect(() => {
    mounted.current = true;
    const previews = urls.current;
    return () => {
      mounted.current = false;
      for (const url of previews) URL.revokeObjectURL(url);
    };
  }, []);
  useEffect(() => {
    const waiting = queue.filter((row) => row.status === "queued");
    onUploading?.(active.current.size > 0 || waiting.length > 0);
    for (const row of waiting) {
      if (active.current.size >= 2) break;
      if (active.current.has(row.id)) continue;
      active.current.add(row.id);
      Promise.resolve()
        .then(() => {
          update(row.id, { status: "uploading" });
          return uploadImage(row.file, {
            folder: "products",
            onProgress: (progress) => update(row.id, { progress }),
          });
        })
        .then((response) => {
          if (!response?.data?.path)
            throw new Error("Upload did not return an image URL");
          if (!mounted.current) return;
          setGallery((previous) =>
            previous.includes(response.data.path)
              ? previous
              : [...previous, response.data.path],
          );
          update(row.id, { status: "done", progress: 100 });
        })
        .catch(() => update(row.id, { status: "error" }))
        .finally(() => {
          active.current.delete(row.id);
          if (mounted.current) setQueue((previous) => [...previous]);
        });
    }
  }, [queue, setGallery, onUploading]);
  function add(files) {
    setError("");
    const rows = [];
    let capacity =
      30 - galleryCount - queue.filter((row) => row.status !== "done").length;
    for (const file of Array.from(files || [])) {
      if (
        !accepted.includes(file.type) ||
        file.size > 10 * 1024 * 1024 ||
        !file.size
      ) {
        setError(c("unsupported"));
        continue;
      }
      const id = `${file.name}:${file.size}:${file.lastModified}`;
      if (known.current.has(id)) continue;
      if (capacity-- <= 0) {
        setError(c("uploadLimit"));
        break;
      }
      known.current.add(id);
      const preview = URL.createObjectURL(file);
      urls.current.add(preview);
      rows.push({ id, file, preview, progress: 0, status: "queued" });
    }
    setQueue((previous) => [...previous, ...rows]);
  }
  return (
    <div
      className="space-y-3"
      onDragOver={(event) => {
        event.preventDefault();
        event.dataTransfer.dropEffect = "copy";
      }}
      onDrop={(event) => {
        event.preventDefault();
        add(event.dataTransfer.files);
      }}
    >
      <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-4">
        <p className="text-sm font-medium">{c("drop")}</p>
        <p className="my-2 text-xs text-slate-600">{c("formats")}</p>
        <Action
          onClick={() => input.current.click()}
          disabled={galleryCount >= 30}
        >
          {c("upload")}
        </Action>
        <input
          ref={input}
          type="file"
          multiple
          accept={accepted.join(",")}
          className="sr-only"
          aria-label={c("upload")}
          onChange={(event) => {
            add(event.target.files);
            event.target.value = "";
          }}
        />
      </div>
      {error && (
        <p role="alert" className="text-sm text-rose-700">
          {error}
        </p>
      )}
      <ul className="space-y-2">
        {queue
          .filter((row) => row.status !== "done")
          .map((row) => (
            <li
              key={row.id}
              className="flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 p-2"
            >
              <img
                src={row.preview}
                alt=""
                className="size-12 object-contain"
              />
              <div className="min-w-0 flex-1">
                <p className="break-all text-xs font-medium">{row.file.name}</p>
                <p role="status" className="text-xs">
                  {c(row.status === "error" ? "uploadFailed" : row.status)}
                </p>
                <progress
                  max={100}
                  value={row.progress}
                  aria-label={row.file.name}
                  className="w-full accent-blue-700"
                />
              </div>
              {row.status === "error" && (
                <Action
                  onClick={() =>
                    update(row.id, { status: "queued", progress: 0 })
                  }
                >
                  {c("retry")}
                </Action>
              )}
            </li>
          ))}
      </ul>
    </div>
  );
}
