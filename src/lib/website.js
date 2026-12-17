import { useEffect, useState } from "react";
import { fieldKey } from "./siteFields";

export function localizedText(page, lang, path) {
  const key = fieldKey(path);
  for (const locale of new Set([lang, "fr", "en", "ar"])) {
    const text = page?.[locale]?.[key]?.trim();
    if (text)
      return path === "hero.subtitle"
        ? text.split(/\n+/).filter(Boolean)
        : text;
  }
}

export function previewContent(page, lang, path) {
  for (const key of ["contactLink", "primaryLink", "secondaryLink"]) {
    const url = page.settings?.[key];
    if (
      url &&
      !/^https:\/\//.test(url) &&
      !/^\/(?!\/)[a-zA-Z0-9/_?=&.#%-]*$/.test(url)
    )
      return false;
  }
  const tab = window.open("about:blank", "_blank");
  if (!tab) return;
  tab.sessionStorage.setItem("sitePreview", JSON.stringify({ page, lang }));
  tab.opener = null;
  tab.location.replace(path + "?preview=website");
  return true;
}
function preview() {
  if (new URLSearchParams(location.search).get("preview") !== "website")
    return null;
  try {
    return JSON.parse(sessionStorage.getItem("sitePreview"));
  } catch {
    return null;
  }
}
let pending;
export function useWebsite() {
  const [draft] = useState(preview);
  const [page, setPage] = useState(draft?.page || {});
  useEffect(() => {
    if (draft) return;
    let active = true;
    function load(event) {
      if (event?.type === "websiteSaved") pending = null;
      if (!pending) {
        const request = import("@/services/contents/pageContent").then((api) =>
          api.getPageContent("website"),
        );
        pending = request;
        const clear = () => {
          if (pending === request) pending = null;
        };
        request.then(clear, clear);
      }
      pending
        .then((data) => {
          if (active && data)
            setPage((old) =>
              (old.revision ?? -1) >= data.revision ? old : data,
            );
        })
        .catch(() => {});
    }
    load();
    window.addEventListener("focus", load);
    window.addEventListener("websiteSaved", load);
    return () => {
      active = false;
      window.removeEventListener("focus", load);
      window.removeEventListener("websiteSaved", load);
    };
  }, [draft]);
  useEffect(() => {
    const icon = document.querySelector('link[rel="icon"]');
    if (icon) icon.href = page.settings?.favicon || "/logo-white.svg";
  }, [page]);
  return { page, previewLanguage: draft?.lang };
}
export function imageProps(page, key, fallback, alt = "") {
  return {
    src: page?.settings?.[key] || fallback,
    alt,
    onError(e) {
      if (fallback && e.currentTarget.getAttribute("src") !== fallback)
        e.currentTarget.src = fallback;
    },
  };
}
