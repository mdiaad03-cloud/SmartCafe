import { parsePrice } from "../../utils/price";

export const MAX_GROUPS = 6;
export const MAX_CHOICES = 12;
export const MAX_NAME = 40;
const MAX_ADD = 10000;

let counter = 0;
// React keys for rows that have no server id yet.
const nextKey = () => `new-${(counter += 1)}`;

const toNames = (record) => {
  const nameAr = record?.nameAr || "";
  const name = record?.name || "";
  return { nameAr, nameEn: name === nameAr ? "" : name };
};

export const newChoice = (nameAr = "", nameEn = "") => ({ key: nextKey(), nameAr, nameEn, price: "" });

export const newGroup = (patch) => ({ key: nextKey(), nameAr: "", nameEn: "", required: false, multiple: false, choices: [newChoice()], ...patch });

export const sizesTemplate = () =>
  newGroup({
    nameAr: "الحجم",
    nameEn: "Size",
    required: true,
    choices: [newChoice("صغير", "Small"), newChoice("وسط", "Medium"), newChoice("كبير", "Large")],
  });

export const extrasTemplate = () =>
  newGroup({
    nameAr: "إضافات",
    nameEn: "Extras",
    multiple: true,
    choices: [newChoice("لبن زيادة", "Extra milk"), newChoice("شوت قهوة زيادة", "Extra shot")],
  });

export const toForm = (options) =>
  (options || []).map((group) => ({
    key: `id-${group.id}`,
    id: group.id,
    ...toNames(group),
    required: Boolean(group.required),
    multiple: Boolean(group.multiple),
    choices: (group.choices || []).map((choice) => ({
      key: `id-${choice.id}`,
      id: choice.id,
      ...toNames(choice),
      price: choice.price ? String(choice.price) : "",
    })),
  }));

const names = ({ nameAr, nameEn }) => {
  const arabic = nameAr.trim();
  const english = nameEn.trim();
  return arabic || english ? { name: english || arabic, nameAr: arabic } : null;
};

// An empty field or a zero adds nothing to the item price.
function addedPrice(text) {
  if (String(text).trim() === "") return 0;
  const parsed = parsePrice(text);
  if (parsed.error === "admin.errPriceZero") return 0;
  return parsed.error || parsed.value > MAX_ADD ? null : parsed.value;
}

// {options} for the server, or {error: i18nKey}. Known ids are sent back.
export function toPayload(groups) {
  const options = [];
  for (const group of groups) {
    const groupNames = names(group);
    if (!groupNames) return { error: "own.opt.errGroup" };
    if (group.choices.length === 0) return { error: "own.opt.errChoice" };

    const choices = [];
    for (const choice of group.choices) {
      const choiceNames = names(choice);
      if (!choiceNames) return { error: "own.opt.errChoice" };
      const price = addedPrice(choice.price);
      if (price === null) return { error: "own.opt.errPrice" };
      choices.push({ ...(choice.id ? { id: choice.id } : {}), ...choiceNames, price });
    }
    options.push({ ...(group.id ? { id: group.id } : {}), ...groupNames, required: group.required, multiple: group.multiple, choices });
  }
  return { options };
}
