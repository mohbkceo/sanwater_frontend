const labels = {
  title: ["Familles", "العائلات", "Families"],
  unassigned: ["Sans famille", "بدون عائلة", "Unassigned"],
  detach: [
    "Retirer de la sous-famille",
    "إزالة من العائلة الفرعية",
    "Remove from subfamily",
  ],
  add: ["Ajouter des produits", "إضافة منتجات", "Add products"],
  view: ["Voir les produits", "عرض المنتجات", "View products"],
  move: ["Changer de famille", "تغيير العائلة", "Move to family"],
  rename: ["Renommer", "إعادة تسمية", "Rename"],
  image: ["Modifier l’image", "تغيير الصورة", "Change image"],
  remove: ["Retirer l’image", "إزالة الصورة", "Remove image"],
  child: ["Ajouter une sous-famille", "إضافة عائلة فرعية", "Add subfamily"],
  create: ["Créer une famille", "إنشاء عائلة", "Create family"],
  delete: ["Supprimer", "حذف", "Delete"],
  childWarning: [
    "Les {{count}} produits resteront dans la famille parente.",
    "ستبقى المنتجات ({{count}}) في العائلة الأم.",
    "All {{count}} products will stay in the parent family.",
  ],
  warning: [
    "Les sous-familles ({{subs}}) seront supprimées. Les {{count}} produits seront conservés sans famille.",
    "سيتم حذف العائلات الفرعية ({{subs}}) والاحتفاظ بالمنتجات ({{count}}) بدون عائلة.",
    "This removes {{subs}} subfamilies. All {{count}} products will be kept and become unassigned.",
  ],
};
export const localized = (entries, lang) =>
  Object.fromEntries(
    Object.entries(entries).map(([key, values]) => [
      key,
      values[["fr", "ar", "en"].indexOf(lang)],
    ]),
  );
export const groupLabels = (lang) => localized(labels, lang);
