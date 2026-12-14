import { useState } from "react";
import { useTranslation } from "@/lib/i18n";
import ProductGalleryUpload from "../ProductGalleryUpload";
import { Action } from "./EditorControls";
export default function ProductMediaManager({
  gallery,
  setGallery,
  variants,
  onVariantsChange,
  onUploading,
  legacyImages = [],
}) {
  const { t } = useTranslation();
  const [resolutions, setResolutions] = useState({});
  const c = (key) => t(`catalog.${key}`);
  function move(index, next) {
    const images = [...gallery];
    [images[index], images[next]] = [images[next], images[index]];
    setGallery(images);
  }
  function remove(image) {
    if (legacyImages.includes(image)) {
      window.alert(c("legacyImage"));
      return;
    }
    const used = variants?.some((v) => v.imageUrl === image);
    if (used && !window.confirm(c("removeImage"))) return;
    if (used)
      onVariantsChange(
        variants.map((v) =>
          v.imageUrl === image ? { ...v, imageUrl: null } : v,
        ),
      );
    setGallery((previous) => previous.filter((url) => url !== image));
  }
  return (
    <div className="space-y-4">
      <ProductGalleryUpload
        setGallery={setGallery}
        onUploading={onUploading}
        galleryCount={gallery.length}
      />
      <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {gallery.map((image, index) => (
          <li
            key={image}
            className="min-w-0 overflow-hidden rounded-lg border border-slate-200"
          >
            <img
              src={image}
              alt={`${c("image")} ${index + 1}`}
              loading="lazy"
              className="h-36 w-full bg-slate-50 object-contain"
              onLoad={(e) => {
                const img = e.currentTarget;
                setResolutions((previous) => ({
                  ...previous,
                  [image]: `${img.naturalWidth} × ${img.naturalHeight}`,
                }));
              }}
            />
            <div className="space-y-2 p-2">
              {resolutions[image] && (
                <p className="text-xs text-slate-600">
                  {c("resolution")}: {resolutions[image]}
                </p>
              )}
              <p className="text-xs font-semibold">
                {index === 0 ? c("primary") : `${c("image")} ${index + 1}`}
              </p>
              <div className="flex flex-wrap gap-1">
                <Action
                  aria-label={`${c("up")} ${index + 1}`}
                  disabled={!index}
                  onClick={() => move(index, index - 1)}
                >
                  ↑
                </Action>
                <Action
                  aria-label={`${c("down")} ${index + 1}`}
                  disabled={index === gallery.length - 1}
                  onClick={() => move(index, index + 1)}
                >
                  ↓
                </Action>
                {index > 0 && (
                  <Action
                    onClick={() =>
                      setGallery((previous) => [
                        image,
                        ...previous.filter((url) => url !== image),
                      ])
                    }
                  >
                    {c("makePrimary")}
                  </Action>
                )}
                <Action
                  danger
                  aria-label={`${c("remove")} ${c("image")} ${index + 1}`}
                  onClick={() => remove(image)}
                >
                  {c("remove")}
                </Action>
              </div>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
