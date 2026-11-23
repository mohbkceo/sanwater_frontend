import { useState } from "react";
import { useTranslation } from "@/lib/i18n";
import { Action, Field, Input, Select } from "./EditorControls";
const colors = [
  ["black", "#202020"],
  ["white", "#FFFFFF"],
  ["chrome", "#C0C0C0"],
  ["grey", "#808080"],
  ["gold", "#D4AF37"],
  ["brass", "#B5A642"],
  ["bronze", "#CD7F32"],
];
const types = ["color", "size", "material", "finish", "custom"];
export default function VariantOptionSelector({ options, onChange }) {
  const { t } = useTranslation();
  const c = (key) => t(`catalog.${key}`);
  const [entries, setEntries] = useState({});
  const patch = (id, changes) =>
    onChange(options.map((o) => (o.id === id ? { ...o, ...changes } : o)));
  function addValue(option, label, swatchHex) {
    label = label.trim();
    if (
      !label ||
      option.values.some(
        (v) => v.label.toLocaleLowerCase() === label.toLocaleLowerCase(),
      )
    )
      return;
    patch(option.id, {
      values: [
        ...option.values,
        { id: crypto.randomUUID(), label, ...(swatchHex ? { swatchHex } : {}) },
      ],
    });
    setEntries((prev) => ({
      ...prev,
      [option.id]: { ...prev[option.id], label: "" },
    }));
  }
  function move(index, step) {
    const next = [...options];
    [next[index], next[index + step]] = [next[index + step], next[index]];
    onChange(next);
  }
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {types.map((type) => (
          <Action
            key={type}
            disabled={options.length >= 4}
            onClick={() =>
              onChange([
                ...options,
                { id: crypto.randomUUID(), name: c(type), type, values: [] },
              ])
            }
          >
            {c("addOption")}: {c(type)}
          </Action>
        ))}
      </div>
      {options.map((option, index) => {
        const entry = entries[option.id] || {};
        return (
          <section
            key={option.id}
            className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-3"
            aria-label={option.name}
          >
            <div className="flex flex-wrap items-end gap-2">
              <div className="min-w-[10rem] flex-1">
                <Field label={c("optionName")}>
                  <Input
                    value={option.name}
                    maxLength={100}
                    onChange={(e) => patch(option.id, { name: e.target.value })}
                  />
                </Field>
              </div>
              <Action
                aria-label={`${c("up")} ${option.name}`}
                disabled={!index}
                onClick={() => move(index, -1)}
              >
                ↑
              </Action>
              <Action
                aria-label={`${c("down")} ${option.name}`}
                disabled={index === options.length - 1}
                onClick={() => move(index, 1)}
              >
                ↓
              </Action>
              <Action
                danger
                onClick={() =>
                  onChange(options.filter((o) => o.id !== option.id))
                }
              >
                {c("remove")}
              </Action>
            </div>
            {option.type === "color" && (
              <div className="flex flex-wrap gap-2">
                {colors.map(([name, hex]) => (
                  <button
                    key={name}
                    type="button"
                    aria-pressed={option.values.some(
                      (v) => v.swatchHex === hex,
                    )}
                    onClick={() => addValue(option, c(name), hex)}
                    disabled={
                      option.values.length >= 20 ||
                      option.values.some((v) => v.swatchHex === hex)
                    }
                    className="flex min-h-11 items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 text-sm disabled:bg-blue-50 disabled:text-blue-800"
                  >
                    <span
                      className="size-5 rounded-full border border-slate-400"
                      style={{ backgroundColor: hex }}
                      aria-hidden="true"
                    />
                    {c(name)}
                  </button>
                ))}
              </div>
            )}
            {option.type === "size" && (
              <div className="flex flex-wrap gap-2">
                {["XS", "S", "M", "L", "XL"].map((label) => (
                  <Action
                    key={label}
                    disabled={
                      option.values.length >= 20 ||
                      option.values.some((v) => v.label === label)
                    }
                    onClick={() => addValue(option, label)}
                  >
                    {label}
                  </Action>
                ))}
              </div>
            )}
            <div className="flex flex-wrap items-end gap-2">
              <div className="min-w-[8rem] flex-1">
                <Field label={c("value")}>
                  <Input
                    value={entry.label || ""}
                    maxLength={90}
                    onChange={(e) =>
                      setEntries((prev) => ({
                        ...prev,
                        [option.id]: { ...entry, label: e.target.value },
                      }))
                    }
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addValue(
                          option,
                          `${entry.label || ""}${entry.unit ? ` ${entry.unit}` : ""}`,
                          option.type === "color"
                            ? entry.hex || "#202020"
                            : undefined,
                        );
                      }
                    }}
                  />
                </Field>
              </div>
              {option.type === "size" && (
                <Field label={c("unit")}>
                  <Select
                    value={entry.unit || ""}
                    onChange={(e) =>
                      setEntries((prev) => ({
                        ...prev,
                        [option.id]: { ...entry, unit: e.target.value },
                      }))
                    }
                  >
                    <option value="">—</option>
                    {["mm", "cm", "m"].map((unit) => (
                      <option key={unit}>{unit}</option>
                    ))}
                  </Select>
                </Field>
              )}
              {option.type === "color" && (
                <Field label={c("customColor")}>
                  <Input
                    type="color"
                    value={entry.hex || "#202020"}
                    onChange={(e) =>
                      setEntries((prev) => ({
                        ...prev,
                        [option.id]: { ...entry, hex: e.target.value },
                      }))
                    }
                  />
                </Field>
              )}
              <Action
                disabled={option.values.length >= 20 || !entry.label?.trim()}
                onClick={() =>
                  addValue(
                    option,
                    `${entry.label || ""}${entry.unit ? ` ${entry.unit}` : ""}`,
                    option.type === "color"
                      ? entry.hex || "#202020"
                      : undefined,
                  )
                }
              >
                {c("addValue")}
              </Action>
            </div>
            <ul className="grid gap-2 sm:grid-cols-2">
              {option.values.map((value) => (
                <li
                  key={value.id}
                  className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-2"
                >
                  {value.swatchHex && (
                    <span
                      aria-hidden="true"
                      className="size-5 shrink-0 rounded-full border border-slate-300"
                      style={{ backgroundColor: value.swatchHex }}
                    />
                  )}
                  <Input
                    aria-label={`${option.name} ${value.label}`}
                    value={value.label}
                    maxLength={100}
                    onChange={(e) =>
                      patch(option.id, {
                        values: option.values.map((v) =>
                          v.id === value.id
                            ? { ...v, label: e.target.value }
                            : v,
                        ),
                      })
                    }
                  />
                  <Action
                    aria-label={`${c("remove")} ${value.label}`}
                    danger
                    onClick={() =>
                      patch(option.id, {
                        values: option.values.filter((v) => v.id !== value.id),
                      })
                    }
                  >
                    ×
                  </Action>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
