import icedSpanishLatte from "../assets/drinks/iced-spanish-latte.jpg";
import v60EthiopianGuji from "../assets/drinks/v60-ethiopian-guji.jpg";
import karkadehBerryCooler from "../assets/drinks/karkadeh-berry-cooler.jpg";
import icedMatchaLatte from "../assets/drinks/iced-matcha-latte.jpg";
import freshMangoCooler from "../assets/drinks/fresh-mango-cooler.jpg";
import icedAmericano from "../assets/drinks/iced-americano.jpg";
import caramelMacchiato from "../assets/drinks/caramel-macchiato.jpg";
import coldBrew from "../assets/drinks/cold-brew.jpg";
import cappuccino from "../assets/drinks/cappuccino.jpg";
import doubleEspresso from "../assets/drinks/double-espresso.jpg";
import caramelFrappuccino from "../assets/drinks/caramel-frappuccino.jpg";
import mochaFrappuccino from "../assets/drinks/mocha-frappuccino.jpg";
import chaiTeaLatte from "../assets/drinks/chai-tea-latte.jpg";
import strawberryRefresher from "../assets/drinks/strawberry-refresher.jpg";
import butterCroissant from "../assets/drinks/butter-croissant.jpg";
import chocolateMuffin from "../assets/drinks/chocolate-muffin.jpg";
import defaultDrink from "../assets/drinks/default-drink.jpg";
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
  if (item && item.image && (item.image.startsWith("http") || item.image.startsWith("/"))) {
    return item.image;
  }
  return getDrinkImage(item ? item.name : "");
}
export default drinkImages;
