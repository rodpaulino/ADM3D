"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ProductForm, type ProductFormValues, type CategoryOption } from "../product-form";
import { BomEditor, type BomRow, type MaterialOption } from "../bom-editor";
import { PhotoEditor } from "../photo-editor";

export default function NewProductPage() {
  const router = useRouter();
  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [materials, setMaterials] = useState<MaterialOption[]>([]);
  const [bomItems, setBomItems] = useState<BomRow[]>([]);
  const [photoUrls, setPhotoUrls] = useState<string[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    async function load() {
      const [categoriesRes, materialsRes] = await Promise.all([
        fetch("/api/product-categories"),
        fetch("/api/materials"),
      ]);
      const categoriesData = (await categoriesRes.json()) as { categories: CategoryOption[] };
      const materialsData = (await materialsRes.json()) as { materials: MaterialOption[] };
      setCategories(categoriesData.categories ?? []);
      setMaterials(materialsData.materials ?? []);
      setLoaded(true);
    }
    load();
  }, []);

  async function handleSubmit(values: ProductFormValues) {
    const res = await fetch("/api/products", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...values,
        bomItems: bomItems.filter((item) => item.materialId && item.quantityUsed !== ""),
        photoUrls: photoUrls.filter((url) => url.trim() !== ""),
      }),
    });

    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error ?? "Nao foi possivel criar o produto");
    }

    router.push("/produtos");
    router.refresh();
  }

  if (!loaded) {
    return <div className="flex-1 px-6 py-8 text-sm text-zinc-500">Carregando...</div>;
  }

  if (categories.length === 0) {
    return (
      <div className="flex flex-1 flex-col gap-3 px-6 py-8">
        <h1 className="text-xl font-semibold text-black dark:text-zinc-50">Novo produto</h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Cadastre pelo menos uma categoria antes de criar um produto.
        </p>
        <Link
          href="/categorias"
          className="text-sm font-medium text-black hover:underline dark:text-zinc-50"
        >
          Ir para Categorias
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col gap-8 px-6 py-8 lg:flex-row">
      <div className="max-w-xl flex-1">
        <div className="mb-4 flex items-center justify-between">
          <h1 className="text-xl font-semibold text-black dark:text-zinc-50">Novo produto</h1>
          <Link
            href="/produtos"
            className="text-sm text-zinc-600 hover:underline dark:text-zinc-400"
          >
            Voltar
          </Link>
        </div>
        <ProductForm categories={categories} submitLabel="Criar produto" onSubmit={handleSubmit} />
      </div>

      <div className="flex max-w-md flex-1 flex-col gap-8">
        <div>
          <h2 className="mb-2 text-sm font-semibold text-black dark:text-zinc-50">
            Composicao (BOM)
          </h2>
          <BomEditor items={bomItems} onChange={setBomItems} materials={materials} />
        </div>
        <div>
          <h2 className="mb-2 text-sm font-semibold text-black dark:text-zinc-50">Fotos</h2>
          <PhotoEditor urls={photoUrls} onChange={setPhotoUrls} />
        </div>
      </div>
    </div>
  );
}
