import icedSpanishLatte from "../assets/drinks/iced-spanish-latte.webp";
import v60EthiopianGuji from "../assets/drinks/v60-ethiopian-guji.webp";
import karkadehBerryCooler from "../assets/drinks/karkadeh-berry-cooler.webp";
import icedMatchaLatte from "../assets/drinks/iced-matcha-latte.webp";
import freshMangoCooler from "../assets/drinks/fresh-mango-cooler.webp";
import icedAmericano from "../assets/drinks/iced-americano.webp";
import caramelMacchiato from "../assets/drinks/caramel-macchiato.webp";
import coldBrew from "../assets/drinks/cold-brew.webp";
import cappuccino from "../assets/drinks/cappuccino.webp";
import doubleEspresso from "../assets/drinks/double-espresso.webp";
import caramelFrappuccino from "../assets/drinks/caramel-frappuccino.webp";
import mochaFrappuccino from "../assets/drinks/mocha-frappuccino.webp";
import chaiTeaLatte from "../assets/drinks/chai-tea-latte.webp";
import strawberryRefresher from "../assets/drinks/strawberry-refresher.webp";
import butterCroissant from "../assets/drinks/butter-croissant.webp";
import chocolateMuffin from "../assets/drinks/chocolate-muffin.webp";
import defaultDrink from "../assets/drinks/default-drink.webp";
const drinkImages = {
  "iced spanish latte": icedSpanishLatte,
  "iced caramel macchiato": caramelMacchiato,
  "iced white chocolate mocha": icedSpanishLatte,
  "iced americano": icedAmericano,
  "cold brew": coldBrew,
  "v60 · ethiopian guji": v60EthiopianGuji,
  "v60 ethiopian guji": v60EthiopianGuji,
  "cappuccino": cappuccino,
  "flat white": cappuccino,
  "double espresso": doubleEspresso,
  "latte": cappuccino,
  "caramel frappuccino": caramelFrappuccino,
  "java chip frappuccino": mochaFrappuccino,
  "mocha frappuccino": mochaFrappuccino,
  "iced matcha latte": icedMatchaLatte,
  "chai tea latte": chaiTeaLatte,
  "karkadeh berry cooler": karkadehBerryCooler,
  "strawberry acai refresher": strawberryRefresher,
  "mango dragonfruit refresher": karkadehBerryCooler,
  "fresh mango cooler": freshMangoCooler,
  "butter croissant": butterCroissant,
  "chocolate muffin": chocolateMuffin,
};
export function getDrinkImage(name) {
  if (!name) {
    return defaultDrink;
  }
  const key = name.trim().toLowerCase();
  return drinkImages[key] || defaultDrink;
}
export function resolveDrinkImage(item) {
  // Uploaded photos are served by the backend, which may be on another origin.
  if (item && item.image && item.image.startsWith("/api/")) {
    return `${(import.meta.env.VITE_API_BASE_URL || "").replace(/\/+$/, "")}${item.image}`;
  }
  if (item && item.image && (item.image.startsWith("http") || item.image.startsWith("/"))) {
    return item.image;
  }
  return getDrinkImage(item ? item.name : "");
}
export default drinkImages;
