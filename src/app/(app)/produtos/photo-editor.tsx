"use client";

import { inputClass } from "@/components/form/field";

interface PhotoEditorProps {
  urls: string[];
  onChange: (urls: string[]) => void;
}

export function PhotoEditor({ urls, onChange }: PhotoEditorProps) {
  function updateUrl(index: number, value: string) {
    onChange(urls.map((u, i) => (i === index ? value : u)));
  }

  function removeUrl(index: number) {
    onChange(urls.filter((_, i) => i !== index));
  }

  function addUrl() {
    onChange([...urls, ""]);
  }

  return (
    <div className="flex flex-col gap-3">
      {urls.map((url, index) => (
        <div key={index} className="flex items-center gap-2">
          <input
            type="url"
            placeholder="https://..."
            className={`${inputClass} flex-1`}
            value={url}
            onChange={(e) => updateUrl(index, e.target.value)}
          />
          {url && (
            // eslint-disable-next-line @next/next/no-img-element -- URL arbitraria do usuario, sem domain allowlist configurado
            <img src={url} alt="" className="h-11 w-11 rounded object-cover" />
          )}
          <button
            type="button"
            onClick={() => removeUrl(index)}
            className="text-sm text-red-600 hover:underline dark:text-red-400"
          >
            Remover
          </button>
        </div>
      ))}
      <button
        type="button"
        onClick={addUrl}
        className="self-start text-sm font-medium text-black hover:underline dark:text-zinc-50"
      >
        + Adicionar foto (URL)
      </button>
    </div>
  );
}
