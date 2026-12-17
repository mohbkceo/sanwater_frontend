/* eslint-disable react-refresh/only-export-components */
import { useWebsite, localizedText } from "./website";
import { groupLabels } from "./i18n_groups";
import { useState, useEffect, createContext, useContext, useCallback, useMemo } from "react";
import { fr } from "./i18n_fr";
import { ar } from "./i18n_ar";
import { adminTranslations } from "./i18n_admin";
import { commerceTranslations } from './i18n_commerce';
import { landingTranslations } from './i18n_landing';
import { designTranslations } from './i18n_design';
import { enhancementTranslations } from './i18n_enhancements';
import { catalogTranslations } from './i18n_catalog';
import { checkoutTranslations } from './i18n_checkout';
import { landingLinkTranslations } from './i18n_landing_links';
import { opsTranslations } from './i18n_ops';

const translations = {
  en: {
    admin: adminTranslations.en,
    nav: {
      products: "Products",
      about: "About",
      news: "News",
      hiring: "Hiring",
      contact: "Contact Sales",
      search_placeholder: "Search products...",
      favorites: "Favorites",
      compare: "Compare",
    },
    news: {
      title: "News",
      description: "Stay up to date with our latest news and announcements",
      search_placeholder: "Search news...",
      search: "Search",
      featured: "Featured",
      no_articles: "No articles found",
      previous: "Previous",
      next: "Next",
      page: "Page",
      of: "of",
      back_to_list: "Back to News",
      by: "By",
      share: "Share",
      related_articles: "Related Articles",
      seo_title: "Latest News | San Water",
      seo_description:
        "Stay informed with the latest news and announcements from San Water.",
    },
    hero: {
      badge: "2026 Collection",
      title: "Advanced Water Solutions",
      subtitle: ["Pure", "Durable", "Reliable."],
      cta: "Explore Products",
    },
    contact: {
      title: "Contact Us",
      name: "Full Name",
      email: "Email Address",
      subject: "Subject",
      message: "Message",
      send: "Send Message",
      sending: "Sending...",
      success: "Message sent successfully!",
      error: "Failed to send message. Please try again later.",
      help_text:
        "Have questions? We're here to help you find the perfect solution.",
    },
    about: {
      badge: "WHO ARE WE?",
      title: "Quality sanitary solutions since 2011",
      description:
        "SAN WATER, founded in 2011 in Dar El Beida (Algiers), specializes in sanitary accessories and bathroom solutions. The brand offers quality products at competitive prices, with a wide range of models, following international trends.",
      years_experience: "YEARS OF EXPERIENCE",
      quality_freshness: "QUALITY & FRESHNESS",
      experience_desc: "A decade and a half of expertise",
      satisfaction_desc: "Guaranteed customer satisfaction",
      go_back: "Back",
    },
    products: {
      title: "San Water Products",
      description: "Discover our complete collection of San Water products.",
      search_placeholder: "Search by name, family or product ID...",
      advanced_filters: "Advanced Filters",
      reset: "Reset",
      family: "Family",
      all_families: "All Families",
      sub_family: "Sub Family",
      all_sub_families: "All Sub Families",
      min_price: "Minimum Price",
      max_price: "Maximum Price",
      availability: "Availability",
      all: "All",
      in_stock: "In Stock",
      out_of_stock: "Out of Stock",
      sort_by: "Sort By",
      date: "Date",
      price: "Price",
      name: "Name",
      id: "ID",
      order: "Order",
      descending: "Descending",
      ascending: "Ascending",
      loading_products: "Loading products...",
      load_more: "Load More",
      no_more_products: "No more products",
      no_products_found_title: "No products found",
      no_products_found_description:
        "The products you are looking for cannot be found.",
      view_details: "View Details",
      no_image: "No Image",
      serial: "Serial Number:",
      read_more: "Read More",
      filters: "Filters",
      clear_filters: "Clear filters",
      apply_filters: "Apply filters",
      results_label: "product(s)",
      add_to_compare: "Add to compare",
      remove_from_compare: "Remove from compare",
      compare_full:
        "Your comparison list is full. Remove a product to add another.",
      add_to_favorites: "Add to favorites",
      remove_from_favorites: "Remove from favorites",
      share: "Share",
      link_copied: "Link copied to clipboard",
      specifications: "Specifications",
      material: "Material",
      dimensions: "Dimensions",
      installation: "Installation type",
      finishes: "Finishes",
      downloads: "Downloads & documents",
      related_products: "Related products",
      breadcrumb_home: "Home",
      quick_view: "Quick view",
    },
    compare_page: {
      title: "Compare products",
      empty_title: "Nothing to compare yet",
      empty_description:
        "Add products to your comparison list from the catalog to see them side by side here.",
      browse_products: "Browse products",
      clear_all: "Clear all",
      attribute: "Attribute",
    },
    favorites_page: {
      title: "My favorites",
      empty_title: "No favorites yet",
      empty_description:
        "Tap the heart icon on a product to save it here for later.",
      browse_products: "Browse products",
      unavailable_notice:
        "This product is no longer available and was removed from your favorites.",
    },
    contact_sales: {
      main_title: "Contact our team",
      subtitle:
        "Our offices and sales teams are available to assist you quickly.",
      our_offices: "Our Offices",
      office_description:
        "Click on a number to call quickly or open the address directly in Google Maps.",
      commercialization: "Commercialization",
      commercialization_description:
        "Direct contact with our wholesale and retail sales teams.",
      companies: "Companies",
      quick_contact: "Quick Contact",
      address: "Address",
      open_in_google_maps: "Open in Google Maps",
      wholesale_commercialization: "Wholesale Commercialization",
      retail_commercialization: "Retail Commercialization",
    },
    why_choose_us: {
      title: "Specialists in modern bathroom solutions",
      description:
        "Providing quality sanitary accessories with precision, innovation and competitive value since 2011.",
      explore_products: "Explore Products",
      contact_sales: "Contact Sales Department",
      premium_quality_title: "Premium Quality & Precise Manufacturing",
      premium_quality_description:
        "Our products come from rigorously selected suppliers, guaranteeing durability, careful finishes and long-term reliability.",
      view_catalog: "View Catalog",
      specialized_expertise_title: "Specialized Expertise",
      specialized_expertise_description:
        "Focused exclusively on sanitary accessories since 2011, mastering the field to serve our customers with confidence.",
      learn_more: "Learn More",
      modern_designs_title: "Modern Designs",
      modern_designs_description:
        "A wide variety of colors and models inspired by international trends, adapted to all styles and project needs.",
      view_collection: "View Collection",
      competitive_value_title: "Competitive Value",
      competitive_value_description:
        "High quality sanitary solutions at affordable prices, offering maximum value without compromise.",
      get_a_quote: "Get a Quote",
      testimonial_badge: "Testimonial",
      testimonial_heading: "Customers have given their opinion.",
    },
    hiring: {
      join_our_team: "Join Our Team",
      careers_at_sanwater: "Careers at San Water",
      hero_title: "Join a team building the future of San Water",
      hero_description:
        "Explore open roles, learn about our culture, and find a position where your skills can make a real impact.",
      view_open_roles: "Send us your CV",
      contact_hiring_team: "Contact Hiring Team",

      open_roles: "Open roles",
      locations: "Locations",
      role_types: "Role types",

      next_step: "Next step",
      find_your_fit: "Find your fit",
      search_label: "Search",
      search_text: "Filter roles by title, location, or type.",
      refine_label: "Refine",
      refine_text: "Narrow results using location and role type.",
      updated_label: "Updated",
      latest_post: "Latest post: {{date}}",

      search_placeholder: "Search roles...",
      all_locations: "All locations",
      all_types: "All types",
      newest: "Newest",
      title_az: "Title A → Z",
      location_az: "Location A → Z",
      type_az: "Type A → Z",
      refresh: "Refresh",

      open_positions: "Open positions",
      role_available: "{{count}} role available.",
      roles_available: "{{count}} roles available.",
      new_roles_appear: "New roles appear here automatically",

      open: "Open",
      draft: "Draft",
      closed: "Closed",
      featured: "Featured",

      loading_opportunities: "Loading opportunities...",
      no_open_positions: "No open positions right now",
      no_roles_match_search: "No roles match your search",
      no_open_positions_text:
        "We will publish new opportunities here as soon as they become available.",
      no_roles_match_search_text:
        "Try a different keyword or reset the filters to explore more opportunities.",
      send_cv_anyway: "Send your CV anyway",

      apply_now: "Apply Now",
      fast_response: "Fast response from the hiring team",
    },
    whatsapp: {
      default_message:
        "Hello! I would like to know more about San Water products.",
      contact_us_label: "Contact us on WhatsApp",
      chat_with_us: "Chat with us",
    },
    email_subscribe: {
      enter_your_email: "Please enter your email.",
      invalid_email: "Invalid email.",
      email_placeholder: "Enter your email",
      subscribe: "Subscribe",
      subscription_success: "Subscription successful!",
    },
    footer: {
      all_rights_reserved: "All rights reserved.",
    },
  },
  fr: { ...fr, admin: adminTranslations.fr },
  ar: { ...ar, admin: adminTranslations.ar },
};
for (const lang of ['fr', 'ar', 'en']) translations[lang].commerce = commerceTranslations[lang];
for (const lang of ['fr', 'ar', 'en']) translations[lang].landing = landingTranslations[lang];
for (const lang of ['fr', 'ar', 'en']) translations[lang].design = designTranslations[lang];
for (const lang of ['fr', 'ar', 'en']) translations[lang].enhance = enhancementTranslations[lang];
for (const lang of ['fr', 'ar', 'en']) translations[lang].ops = opsTranslations[lang];
for (const lang of ['fr', 'ar', 'en']) translations[lang].catalog = catalogTranslations[lang];
for (const lang of ['fr', 'ar', 'en']) translations[lang].checkout = checkoutTranslations[lang];
for (const lang of ['fr', 'ar', 'en']) translations[lang].landingLinks = landingLinkTranslations[lang];

export const SUPPORTED_LANGUAGES = ["fr", "ar", "en"];
for (const language of SUPPORTED_LANGUAGES) translations[language].groups = groupLabels(language);

export const getLanguageDirection = (language) =>
  language === "ar" ? "rtl" : "ltr";

translations.fr.siteCopy={footer:"Solutions modernes et fiables pour vos espaces avec une sélection de produits conçus pour durer."};
translations.ar.siteCopy={footer:"حلول عصرية وموثوقة لمساحاتكم مع مجموعة من المنتجات المصممة لتدوم."};
translations.en.siteCopy={footer:"Modern, reliable solutions for your space, with products built to last."};

const getInitialLanguage = () => {
  const storedLanguage = localStorage.getItem("lang");

  return SUPPORTED_LANGUAGES.includes(storedLanguage) ? storedLanguage : "fr";
};

const I18nContext = createContext();

export function I18nProvider({ children }) {
  const {page,previewLanguage}=useWebsite();
  const [activeLang,setLang]=useState(getInitialLanguage);
  const lang=previewLanguage||activeLang;
  const direction = getLanguageDirection(lang);

  useEffect(() => {
    if(!previewLanguage)localStorage.setItem("lang", lang);
    document.documentElement.dir = direction;
    document.documentElement.lang = lang;
  }, [lang, direction,previewLanguage]);

  // `vars` fills {{placeholders}} in the translation string (e.g.
  // t('hiring.roles_available', { count: 3 })). Several existing strings
  // (hiring.role_available, hiring.latest_post, ...) already contain
  // {{count}}/{{date}} placeholders and were being called with a second
  // argument — but until now nothing substituted them, so real visitors
  // saw the literal "{{count}} roles available." text.
  const t = useCallback((path, vars) => {
    const custom=localizedText(page,lang,path);
    if(custom)return custom;
    const keys = path.split(".");
    let result = translations[lang];
    for (const key of keys) {
      if (result) result = result[key];
    }
    if (typeof result !== "string" && lang !== "en") {
      result = translations.en;
      for (const key of keys) {
        if (result) result = result[key];
      }
    }
    if (typeof result !== "string") return result || path;
    if (!vars) return result;
    return result.replace(/\{\{(\w+)\}\}/g, (match, key) =>
      key in vars ? String(vars[key]) : match,
    );
  }, [lang,page]);

  const context = useMemo(() => ({ lang, setLang, t, direction, page,
    settings:page.settings||{}, copy:(path,fallback)=>localizedText(page,lang,path)||fallback,
  }), [lang, t, direction,page]);

  return (
    <I18nContext.Provider value={context}>
      {children}
    </I18nContext.Provider>
  );
}

export const useTranslation = () => useContext(I18nContext);
export const defaultText = (lang,path)=>path.split(".").reduce((obj,key)=>obj?.[key],translations[lang])||"";
