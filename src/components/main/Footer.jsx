import { useTranslation } from "@/lib/i18n";
import { imageProps } from "@/lib/website";
import SocialLinks from "@/components/main/SocialLinks";
import { ArrowUpRight, Mail } from "lucide-react";

import React from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";

import { CONTACTSALES, NEWS, PRODUCTS } from "@/configs/routes/routesConfig";

import { SPRING_DEFAULT } from "@/lib/springs";

const Footer = () => {
  const {t,page,copy,settings}=useTranslation();
  const currentYear = new Date().getFullYear();

  const navLinks = [
    {
      label: t("nav.products"),
      href: PRODUCTS,
    },
    {
      label: t("nav.news"),
      href: NEWS,
    },
    {
      label: t("nav.contact"),
      href: settings.contactLink||CONTACTSALES,
    },
  ];

  return (
    <footer className="relative overflow-hidden bg-[#0B1220] text-white">
      {/* =========================================================
          Ambient blue atmosphere
      ========================================================= */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div className="absolute left-[-180px] top-[-180px] h-[420px] w-[420px] rounded-full bg-blue-600/10 blur-3xl" />

        <div className="absolute right-[-150px] bottom-[-180px] h-[440px] w-[440px] rounded-full bg-sky-500/10 blur-3xl" />
      </div>

      <div className="relative mx-auto max-w-[1440px] px-5 pb-7 pt-16 sm:px-8 lg:px-12 lg:pt-20">
        <div className="mx-auto max-w-7xl">
          {/* =====================================================
              Main footer content
          ===================================================== */}
          <div className="grid gap-12 lg:grid-cols-[1.2fr_0.8fr_0.8fr]">
            {/* Brand */}
            <div className="max-w-md">
              <Link to="/" className="inline-flex">
                <motion.img
                  whileTap={{ scale: 0.94 }}
                  transition={SPRING_DEFAULT}
                  {...imageProps(page,"whiteLogo","/logo-white.svg",copy("whiteLogoAlt",copy("site.name","San Water")))}
                  className="w-36 sm:w-40"
                />
              </Link>

              <p className="mt-6 max-w-sm text-sm leading-7 text-slate-400">
                {copy("site.footer", t("siteCopy.footer"))}
              </p>

              {/* Floating contact CTA */}
              <Link
                to={settings.contactLink||CONTACTSALES}
                className={[
                  "group mt-7 inline-flex items-center gap-3",
                  "rounded-full",
                  "border border-white/15",
                  "bg-white/[0.07]",
                  "px-4 py-2.5",
                  "backdrop-blur-xl",
                  "transition-colors duration-200",
                  "hover:border-blue-400/30",
                  "hover:bg-blue-500/10",
                ].join(" ")}
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-blue-500 text-white">
                  <Mail size={14} />
                </span>

                <span className="text-sm font-semibold text-slate-200">
                  {t("nav.contact")}
                </span>

                <ArrowUpRight
                  size={15}
                  className="text-slate-500 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-blue-400"
                />
              </Link>
            </div>

            {/* Navigation */}
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-blue-400">
                Navigation
              </p>

              <nav className="mt-5">
                <ul className="space-y-3">
                  {navLinks.map((link) => (
                    <li key={link.label}>
                      <Link
                        to={link.href}
                        className="group inline-flex items-center gap-2 text-sm font-medium text-slate-400 transition-colors hover:text-white"
                      >
                        <span>{link.label}</span>

                        <ArrowUpRight
                          size={13}
                          className="opacity-0 transition-all group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-blue-400 group-hover:opacity-100"
                        />
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
            </div>

            <SocialLinks />
          </div>
          <div className="my-7 border-t border-white/10"/>
          {/*
              Bottom row
          ===================================================== */}
          <div className="flex flex-col gap-4 pt-6 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs font-medium text-slate-500">
              © {currentYear}{" "}
              <Link
                to="/"
                className="text-slate-400 transition-colors hover:text-white"
              >
                {copy("site.name","San Water")}
              </Link>
               · {t("footer.all_rights_reserved")}
            </p>

            <div className="flex items-center gap-5 text-xs font-medium text-slate-500">
              <Link to="/" className="transition-colors hover:text-slate-300">
                Politique de confidentialité
              </Link>

              <span
                aria-hidden="true"
                className="h-1 w-1 rounded-full bg-slate-700"
              />

              <span>Algeria</span>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
