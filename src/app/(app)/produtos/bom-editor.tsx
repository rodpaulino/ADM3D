"use client";

import { Field, inputClass } from "@/components/form/field";
import { formatUnit } from "@/lib/format";

export interface BomRow {
  materialId: string;
  quantityUsed: string;
}

export interface MaterialOption {
  id: string;
  manufacturer: string;
  colorSpec: string;
  unit: string;
}

interface BomEditorProps {
  items: BomRow[];
  onChange: (items: BomRow[]) => void;
  materials: MaterialOption[];
}

export function BomEditor({ items, onChange, materials }: BomEditorProps) {
  function updateRow(index: number, patch: Partial<BomRow>) {
    onChange(items.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  }

  function addRow() {
    if (materials.length === 0) return;
    onChange([...items, { materialId: materials[0].id, quantityUsed: "" }]);
  }

  function removeRow(index: number) {
    onChange(items.filter((_, i) => i !== index));
  }

  if (materials.length === 0) {
    return (
      <p className="text-sm text-zinc-500">
        Cadastre insumos antes de montar a composicao do produto.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {items.map((row, index) => {
        const material = materials.find((m) => m.id === row.materialId);
        return (
          <div key={index} className="flex items-end gap-2">
            <div className="flex-1">
              <Field label="Insumo">
                <select
                  className={inputClass}
                  value={row.materialId}
                  onChange={(e) => updateRow(index, { materialId: e.target.value })}
                >
                  {materials.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.manufacturer} · {m.colorSpec}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <div className="w-32">
              <Field label={`Qtd${material ? ` (${formatUnit(material.unit)})` : ""}`}>
                <input
                  type="number"
                  step="0.001"
                  min="0.001"
                  required
                  className={inputClass}
                  value={row.quantityUsed}
                  onChange={(e) => updateRow(index, { quantityUsed: e.target.value })}
                />
              </Field>
            </div>
            <button
              type="button"
              onClick={() => removeRow(index)}
              className="h-11 px-2 text-sm text-red-600 hover:underline dark:text-red-400"
            >
              Remover
            </button>
          </div>
        );
      })}
      <button
        type="button"
        onClick={addRow}
        className="self-start text-sm font-medium text-black hover:underline dark:text-zinc-50"
      >
        + Adicionar insumo
      </button>
    </div>
  );
}
