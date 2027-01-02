import { createContext, useContext, useLayoutEffect, useMemo, useState } from "react";
import ar from "./ar";
import en from "./en";
import ownerAr from "./owner.ar";
import ownerEn from "./owner.en";
import { SERVER_ERRORS } from "./serverErrors";
import { formatTime } from "../utils/time";
import { readStorage, writeStorage } from "../utils/storage";

export const dictionaries = { ar: { ...ar, ...ownerAr }, en: { ...en, ...ownerEn } };
const STORAGE_KEY = "smartcafe_lang";

// Backend messages that start with a menu item's name.
const ITEM_ERRORS = [
  [/^(.+) is sold out, please remove it from the cart$/, "api.soldOutRemove"],
  [/^(.+) is sold out$/, "api.soldOut"],
  [/^(.+) changed, please add it again$/, "api.changed"],
  [/^choose an option for (.+)$/, "api.chooseOption"],
  [/^(.+) has an invalid quantity, please remove it from the cart$/, "api.badQuantity"],
];

function createI18n(lang, setLang) {
  function t(key, vars) {
    const template = dictionaries[lang][key] ?? dictionaries.en[key] ?? key;
    return template.replace(/\{(\w+)\}/g, (match, name) => (vars && name in vars ? vars[name] : match));
  }

  const itemName = (x) => (lang === "ar" ? x.nameAr || x.name : x.name);

  // Translates a backend error. `items` lets a message that names a menu item use its Arabic name.
  function errorText(message, fallbackKey, items = []) {
    if (!message) {
      return t(fallbackKey);
    }
    if (SERVER_ERRORS[message]) {
      return t(SERVER_ERRORS[message]);
    }
    if (lang === "en") {
      return message;
    }
    for (const [pattern, key] of ITEM_ERRORS) {
      const match = pattern.exec(message);
      if (match) {
        const item = items.find((i) => i.name === match[1]);
        return t(key, { name: item ? itemName(item) : match[1] });
      }
    }
    return t(fallbackKey);
  }

  return {
    lang,
    dir: lang === "ar" ? "rtl" : "ltr",
    setLang,
    t,
    // Translates a server value such as an order status; unknown values are shown as they are.
    label: (prefix, value) => (`${prefix}.${value}` in dictionaries.en ? t(`${prefix}.${value}`) : value),
    itemName,
    errorText,
    // Arabic keeps Latin digits so times stay easy to read.
    formatTime: (value) => formatTime(value, lang === "ar" ? "ar-EG-u-nu-latn" : []),
  };
}

// Without a provider (isolated components) everything is English.
const I18nContext = createContext(createI18n("en", () => {}));

export function I18nProvider({ children }) {
  const [lang, setLang] = useState(() => (readStorage(STORAGE_KEY) === "en" ? "en" : "ar"));

  const value = useMemo(
    () =>
      createI18n(lang, (next) => {
        writeStorage(STORAGE_KEY, next);
        setLang(next);
      }),
    [lang]
  );

  useLayoutEffect(() => {
    document.documentElement.lang = value.lang;
    document.documentElement.dir = value.dir;
    document.title = value.t("doc.title");
  }, [value]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  return useContext(I18nContext);
}
