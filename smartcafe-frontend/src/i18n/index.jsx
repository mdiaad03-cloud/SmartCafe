import { createContext, useContext, useLayoutEffect, useMemo, useState } from "react";
import ar from "./ar";
import en from "./en";
import { formatTime } from "../utils/time";

const dictionaries = { ar, en };
const STORAGE_KEY = "smartcafe_lang";

// Backend messages that are always the same text.
const EXACT_ERRORS = {
  "quantity must be between 1 and 50": "api.quantity",
  "note must be at most 200 characters": "api.note",
  "name is required": "api.nameRequired",
  "name must be at most 40 characters": "api.nameLong",
  "name must be at most 80 characters": "api.nameLong",
  "cart is empty": "api.cartEmpty",
  "order is cancelled": "api.orderCancelled",
  "order already paid": "api.orderPaid",
  "paid order can not be cancelled": "api.paidCancel",
  "delivered order can not be cancelled": "api.deliveredCancel",
  "category already exists": "api.categoryExists",
  "category has items, move or delete them first": "api.categoryHasItems",
  "price must be between 0 and 100000": "api.price",
  "image must be at most 500 KB": "api.imageSize",
  "image must be JPEG, PNG or WebP": "api.imageType",
  "category not found": "api.categoryNotFound",
  "menu item not found": "api.itemNotFound",
  "invalid image": "api.invalidImage",
  "session is not active": "error.sessionEnded",
  "session not found": "error.sessionEnded",
};

// Backend messages that start with a menu item's name.
const ITEM_ERRORS = [
  [/^(.+) is sold out, please remove it from the cart$/, "api.soldOutRemove"],
  [/^(.+) is sold out$/, "api.soldOut"],
  [/^(.+) has an invalid quantity, please remove it from the cart$/, "api.badQuantity"],
];

function createI18n(lang, setLang) {
  function t(key, vars) {
    const template = dictionaries[lang][key] ?? en[key] ?? key;
    return template.replace(/\{(\w+)\}/g, (match, name) => (vars && name in vars ? vars[name] : match));
  }

  const itemName = (x) => (lang === "ar" ? x.nameAr || x.name : x.name);

  // Translates a backend error. `items` lets a message that names a menu item use its Arabic name.
  function errorText(message, fallbackKey, items = []) {
    if (!message) {
      return t(fallbackKey);
    }
    if (lang === "en") {
      return message;
    }
    if (EXACT_ERRORS[message]) {
      return t(EXACT_ERRORS[message]);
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
    label: (prefix, value) => (`${prefix}.${value}` in en ? t(`${prefix}.${value}`) : value),
    itemName,
    errorText,
    // Arabic keeps Latin digits so times stay easy to read.
    formatTime: (value) => formatTime(value, lang === "ar" ? "ar-EG-u-nu-latn" : []),
  };
}

// Without a provider (isolated components) everything is English.
const I18nContext = createContext(createI18n("en", () => {}));

export function I18nProvider({ children }) {
  const [lang, setLang] = useState(() => (localStorage.getItem(STORAGE_KEY) === "en" ? "en" : "ar"));

  const value = useMemo(
    () =>
      createI18n(lang, (next) => {
        localStorage.setItem(STORAGE_KEY, next);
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
