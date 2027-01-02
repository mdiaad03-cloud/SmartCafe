import { useI18n } from "../../i18n";
import { autoDir } from "../../utils/dir";
import { inputClass, secondaryButton } from "./fields";
import { extrasTemplate, MAX_CHOICES, MAX_GROUPS, MAX_NAME, newChoice, newGroup, sizesTemplate } from "./options";

const smallInput = `${inputClass} font-normal min-w-0`;

function OptionsEditor({ groups, onChange }) {
  const { t } = useI18n();
  const full = groups.length >= MAX_GROUPS;

  const patchGroup = (key, patch) => onChange(groups.map((g) => (g.key === key ? { ...g, ...patch } : g)));
  const patchChoice = (group, key, patch) =>
    patchGroup(group.key, { choices: group.choices.map((c) => (c.key === key ? { ...c, ...patch } : c)) });

  const nameInput = (label, placeholder, value, onValue) => (
    <input
      aria-label={label}
      placeholder={placeholder}
      value={value}
      dir={autoDir(value)}
      maxLength={MAX_NAME}
      onChange={(e) => onValue(e.target.value)}
      className={smallInput}
    />
  );

  return (
    <fieldset className="space-y-3">
      <legend className="text-xs font-semibold text-ink">{t("own.opt.title")}</legend>
      <p className="text-[11px] text-muted">{t("own.opt.help")}</p>

      {groups.map((group, g) => (
        <div key={group.key} role="group" aria-label={t("own.opt.group", { n: g + 1 })} className="rounded-2xl border border-line bg-cream p-3 space-y-2">
          <div className="grid grid-cols-2 gap-2">
            {nameInput(t("own.opt.groupAr"), t("own.opt.nameAr"), group.nameAr, (v) => patchGroup(group.key, { nameAr: v }))}
            {nameInput(t("own.opt.groupEn"), t("own.opt.nameEn"), group.nameEn, (v) => patchGroup(group.key, { nameEn: v }))}
          </div>
          <div className="flex flex-wrap gap-x-4">
            {["required", "multiple"].map((flag) => (
              <label key={flag} className="flex items-center gap-2 min-h-[44px] text-sm text-ink cursor-pointer">
                <input type="checkbox" checked={group[flag]} onChange={(e) => patchGroup(group.key, { [flag]: e.target.checked })} className="w-4 h-4 accent-coral" />
                {t(`own.opt.${flag}`)}
              </label>
            ))}
          </div>

          {group.choices.map((choice, c) => (
            <div key={choice.key} className="grid grid-cols-[1fr_1fr] sm:grid-cols-[1fr_1fr_6rem_auto] gap-2 border-t border-dashed border-line pt-2">
              {nameInput(t("own.opt.choiceAr", { n: c + 1 }), t("own.opt.nameAr"), choice.nameAr, (v) => patchChoice(group, choice.key, { nameAr: v }))}
              {nameInput(t("own.opt.choiceEn", { n: c + 1 }), t("own.opt.nameEn"), choice.nameEn, (v) => patchChoice(group, choice.key, { nameEn: v }))}
              <input
                aria-label={t("own.opt.choicePrice", { n: c + 1 })}
                placeholder={t("own.opt.price")}
                dir="ltr"
                inputMode="decimal"
                value={choice.price}
                onChange={(e) => patchChoice(group, choice.key, { price: e.target.value })}
                className={`${smallInput} rtl:text-right`}
              />
              <button
                type="button"
                aria-label={t("own.opt.removeChoice", { n: c + 1 })}
                onClick={() => patchGroup(group.key, { choices: group.choices.filter((x) => x.key !== choice.key) })}
                className={`${secondaryButton} min-w-[44px] !text-coral justify-self-end`}
              >
                ✕
              </button>
            </div>
          ))}

          <div className="flex flex-wrap justify-between gap-2">
            <button
              type="button"
              disabled={group.choices.length >= MAX_CHOICES}
              onClick={() => patchGroup(group.key, { choices: [...group.choices, newChoice()] })}
              className={secondaryButton}
            >
              {t("own.opt.addChoice")}
            </button>
            <button type="button" onClick={() => onChange(groups.filter((x) => x.key !== group.key))} className={`${secondaryButton} !text-coral`}>
              {t("own.opt.removeGroup", { n: g + 1 })}
            </button>
          </div>
        </div>
      ))}

      <div className="flex flex-wrap gap-2">
        {[
          ["own.opt.sizes", sizesTemplate],
          ["own.opt.extras", extrasTemplate],
          ["own.opt.addGroup", newGroup],
        ].map(([label, make]) => (
          <button key={label} type="button" disabled={full} onClick={() => onChange([...groups, make()])} className={secondaryButton}>
            + {t(label)}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

export default OptionsEditor;
