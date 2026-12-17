import { icons } from "@/lib/socialIcons";
import { useTranslation } from "@/lib/i18n";


export default function SocialLinks() {
  const { page } = useTranslation();
  const visible = Object.entries(page?.social || {}).filter(
    ([key, v]) => icons[key] && v.enabled && /^https:\/\//.test(v.url),
  );
  if (!visible.length) return null;
  return (
    <div className="flex flex-wrap justify-center gap-2">
      {visible.map(([key, v]) => {
        const Icon = icons[key];
        return (
          <a
            key={key}
            aria-label={key}
            href={v.url}
            target="_blank"
            rel="noopener noreferrer"
            className="grid size-11 place-items-center rounded-full border border-current/20 transition hover:bg-blue-500/15"
          >
            <Icon size={20} />
          </a>
        );
      })}
    </div>
  );
}
