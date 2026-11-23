import { useEffect } from 'react';

// Display server-owned metadata during SPA navigation; no authoring or generation.
export default function ArticleMetadata({ metadata }) {
  useEffect(() => {
    if (!metadata) return;
    document.title = metadata.title;
    const elements = [];
    const set = (selector, tag, attrs) => {
      let node = document.head.querySelector(selector);
      if (!node) { node = document.createElement(tag); document.head.appendChild(node); }
      for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
      elements.push(node);
    };
    set('meta[name="description"]', 'meta', { name: 'description', content: metadata.description });
    set('meta[name="robots"]', 'meta', { name: 'robots', content: metadata.robots });
    if (metadata.canonicalUrl) set('link[rel="canonical"]', 'link', { rel: 'canonical', href: metadata.canonicalUrl });
    for (const [key, value] of Object.entries(metadata.openGraph || {})) if (value) set(`meta[property="og:${key}"]`, 'meta', { property: `og:${key}`, content: value });
    for (const [key, value] of Object.entries(metadata.twitter || {})) if (value) set(`meta[name="twitter:${key}"]`, 'meta', { name: `twitter:${key}`, content: value });
    let structured;
    if (metadata.structuredData) {
      structured = document.head.querySelector('script[type="application/ld+json"]') || document.createElement('script');
      structured.type = 'application/ld+json'; structured.textContent = JSON.stringify(metadata.structuredData);
      if (!structured.isConnected) document.head.appendChild(structured);
    }
    return () => { elements.forEach(node => node.remove()); structured?.remove(); };
  }, [metadata]);
  return null;
}
