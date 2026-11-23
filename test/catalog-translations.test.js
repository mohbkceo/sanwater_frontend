import test from "node:test";
import assert from "node:assert/strict";
import { catalogTranslations } from "../src/lib/i18n_catalog.js";
test("EN, FR and AR cover every catalog control without fallback gaps", () => {
  const keys = Object.keys(catalogTranslations.en).sort();
  for (const language of ["en", "fr", "ar"]) {
    assert.deepEqual(Object.keys(catalogTranslations[language]).sort(), keys);
    for (const key of keys)
      assert.ok(
        typeof catalogTranslations[language][key] === "string" &&
          catalogTranslations[language][key].trim(),
        `${language}.${key}`,
      );
  }
});
