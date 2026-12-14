const errors = {
  'Invalid Algerian phone': ['Numéro de téléphone algérien invalide.', 'رقم الهاتف الجزائري غير صالح.'],
  ECOMMERCE_INVALID: ['Action impossible. Vérifiez les champs, les variantes, le stock et l’état de la commande.', 'تعذر الإجراء. تحقق من الحقول والخيارات والمخزون وحالة الطلب.'],
  IMPORT_INVALID: ['Fichier invalide ou trop volumineux. Utilisez le modèle et respectez les limites indiquées.', 'الملف غير صالح أو كبير جدًا. استخدم النموذج والتزم بالحدود المحددة.'],
  'Duplicate SKU': ['Chaque variante doit avoir un SKU unique.', 'يجب أن يكون لكل خيار رمز مخزون فريد.'],
  'Duplicate variant combination': ['Cette combinaison de variantes existe déjà.', 'تركيبة الخيارات موجودة مسبقًا.'],
  'Duplicate option value': ['Une option contient des valeurs en double.', 'يحتوي الخيار على قيم مكررة.'],
  'Maximum 100 variants': ['Limitez les options à 100 combinaisons.', 'حدد الخيارات بما لا يزيد عن ١٠٠ تركيبة.'],
  'A reserved variant cannot be removed or have tracking disabled': ['Cette variante a du stock réservé. Conservez-la et son suivi de stock.', 'لهذا الخيار مخزون محجوز. احتفظ به مع تفعيل تتبع المخزون.'],
  'Activate product in catalog before publishing': ['Activez ce produit dans le catalogue avant de le publier.', 'فعّل المنتج في الكتالوج قبل نشره.'],
  IDEMPOTENCY_CONFLICT: ['Une commande est déjà enregistrée pour cette tentative. Contactez notre équipe avant de créer une autre commande.', 'تم تسجيل طلب لهذه المحاولة. تواصل مع فريقنا قبل إنشاء طلب آخر.'],
  UNKNOWN_PRODUCT: [
    "Produit inconnu : associez une référence du catalogue.",
    "منتج غير معروف: اربطه بمرجع من الكتالوج.",
  ],
  MISSING_VARIANT: ["Sélectionnez la variante exacte.", "حدد الخيار الدقيق."],
  DUPLICATE_IN_FILE: ["Doublon dans le fichier.", "مكرر في الملف."],
  DUPLICATE_EXISTING: ["Commande déjà enregistrée.", "الطلب مسجل سابقًا."],
  HISTORICAL_STATUS_REQUIRES_MANUAL_REVIEW: [
    "Statut historique : vérification manuelle nécessaire.",
    "حالة قديمة: تتطلب مراجعة يدوية.",
  ],
  "Invalid Algerian mobile phone": [
    "Numéro mobile algérien invalide.",
    "رقم الهاتف المحمول الجزائري غير صالح.",
  ],
  "Product is not available for sale": [
    "Produit non disponible à la vente.",
    "المنتج غير متاح للبيع.",
  ],
  "Select an enabled variant": [
    "Sélectionnez une variante disponible.",
    "حدد خيارًا متاحًا.",
  ],
  "Insufficient stock": ["Stock insuffisant.", "المخزون غير كافٍ."],
  "Record agency and tracking reference before shipping": [
    "Renseignez le transporteur et la référence de suivi avant l’expédition.",
    "أدخل الناقل ومرجع التتبع قبل الشحن.",
  ],
  "Transition unavailable for your role or current order state": [
    "Action indisponible : vérifiez le statut, vos droits et les problèmes ouverts.",
    "الإجراء غير متاح: تحقق من الحالة والصلاحيات والمشكلات المفتوحة.",
  ],
  "Invalid quantity": [
    "Quantité invalide (1 à 1 000).",
    "كمية غير صالحة (من ١ إلى ١٠٠٠).",
  ],
  "Partial payments are disabled": [
    "Les paiements partiels sont désactivés. Enregistrez le solde complet.",
    "الدفعات الجزئية معطلة. سجل الرصيد الكامل.",
  ],
  "Payment exceeds balance": [
    "Le paiement dépasse le solde restant.",
    "الدفعة تتجاوز الرصيد المتبقي.",
  ],
  "Refund exceeds received funds": [
    "Le remboursement dépasse les montants reçus.",
    "الاسترداد يتجاوز المبالغ المستلمة.",
  ],
  "Unsupported wilaya": ["Wilaya non desservie.", "الولاية غير مدعومة."],
  "Commune does not belong to this wilaya": [
    "Sélectionnez une commune de cette Wilaya.",
    "حدد بلدية تابعة لهذه الولاية.",
  ],
  "Delivery method unavailable": [
    "Mode de livraison indisponible.",
    "طريقة التوصيل غير متاحة.",
  ],
  "Pickup office unavailable for this commune": [
    "Bureau de retrait indisponible dans cette commune.",
    "مكتب الاستلام غير متاح في هذه البلدية.",
  ],
  "Shipping rate not configured": [
    "Tarif de livraison non configuré.",
    "سعر التوصيل غير مضبوط.",
  ],
  "Reason required": ["Renseignez le motif.", "أدخل السبب."],
  "Note required": ["Renseignez une note.", "أدخل ملاحظة."],
  "Follow-up date required": [
    "Choisissez une date de rappel future.",
    "اختر موعد متابعة مستقبليًا.",
  ],
  "Agency and tracking number required": [
    "Renseignez le transporteur et la référence de suivi.",
    "أدخل الناقل ومرجع التتبع.",
  ],
  "Product changed. Reload before saving.": [
    "Le produit a changé. Actualisez avant d’enregistrer.",
    "تغير المنتج. حدث الصفحة قبل الحفظ.",
  ],
  STALE_REVISION: [
    "Les données ont changé. Actualisez avant de réessayer.",
    "تغيرت البيانات. حدث الصفحة قبل المحاولة.",
  ],
  STALE_CHECKOUT_QUOTE: [
    "Le prix ou la livraison a changé. Vérifiez le nouveau total.",
    "تغير السعر أو التوصيل. راجع المجموع الجديد.",
  ],
  OUT_OF_STOCK: [
    "Stock insuffisant ou variante indisponible.",
    "المخزون غير كافٍ أو الخيار غير متاح.",
  ],
  CHECKOUT_DISABLED: [
    "Les commandes en ligne sont momentanément indisponibles.",
    "الطلبات عبر الإنترنت غير متاحة مؤقتًا.",
  ],
  TRANSACTIONS_REQUIRED: [
    "Les commandes sont suspendues : la base de données doit être vérifiée par l’administrateur.",
    "تم تعليق الطلبات: يجب على المسؤول التحقق من قاعدة البيانات.",
  ],
};
export function commerceMessage(error) {
  const lang = localStorage.getItem("lang") || "fr";
  const raw =
    typeof error === "string"
      ? error
      : error?.response?.data?.message || error?.message || "";
  if (lang === "en") return raw;
  const entry = errors[raw] || errors[error?.response?.data?.code];
  if (entry) return entry[lang === "ar" ? 1 : 0];
  if (
    raw.includes("required") ||
    raw.includes("must be") ||
    raw.includes("not allowed")
  )
    return lang === "ar"
      ? "تحقق من الحقول المطلوبة والمنتج والخيار والكمية والتوصيل."
      : "Vérifiez les champs requis, le produit, la variante, la quantité et la livraison.";
  if (raw.includes("permission") || error?.response?.status === 403)
    return lang === "ar"
      ? "ليست لديك صلاحية لهذا الإجراء."
      : "Vous n’avez pas les droits pour cette action.";
  return lang === 'ar' ? 'تعذر إتمام الإجراء. حدّث الصفحة وتحقق من البيانات والاتصال ثم حاول مجددًا.' : 'Impossible de terminer l’action. Actualisez, vérifiez les données et la connexion, puis réessayez.';
}
