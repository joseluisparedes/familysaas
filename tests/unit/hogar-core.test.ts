import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { findSimilarProducts } from "@/lib/duplicateCheck";
import { buildWhatsAppCycleText, formatPen } from "@/lib/exportCycle";
import {
  matchesSemanticText,
  semanticSearchProducts,
} from "@/lib/semanticSearch";
import type {
  Categoria,
  Ciclo,
  ItemCiclo,
  LugarCompra,
  Producto,
} from "@/types/hogar";

describe("Hogar core utilities", () => {
  it("detecta posibles productos duplicados ignorando tildes y mayúsculas", () => {
    const productos: Producto[] = [
      {
        id: "1",
        hogar_id: "h1",
        categoria_id: "c1",
        nombre: "Papa amarilla",
        icono: "🥔",
        unidad_defecto: "kg",
        uso_count: 5,
        activo: true,
      },
    ];
    const matches = findSimilarProducts("Pápas amarillas", productos);
    expect(matches.length).toBe(1);
    expect(matches[0].nombre).toBe("Papa amarilla");
  });

  it("formatea precios en soles PEN y genera resumen WhatsApp", () => {
    expect(formatPen(2450)).toBe("S/ 24.50");
    const ciclo: Ciclo = {
      id: "c1",
      hogar_id: "h1",
      nombre: "Mercado semanal",
      tipo: "semanal",
      estado: "cerrado",
      share_token: "mercado-semanal-test",
      created_at: "2026-11-25T10:00:00Z",
    };
    const productos: Producto[] = [
      {
        id: "p1",
        hogar_id: "h1",
        categoria_id: "cat1",
        nombre: "Leche evaporada",
        icono: "🥛",
        unidad_defecto: "lata",
        uso_count: 1,
        activo: true,
      },
    ];
    const lugares: LugarCompra[] = [
      { id: "l1", hogar_id: "h1", nombre: "Macro", orden: 1, activo: true },
    ];
    const items: ItemCiclo[] = [
      {
        id: "i1",
        hogar_id: "h1",
        ciclo_id: "c1",
        producto_id: "p1",
        solicitado_por: "u1",
        estado: "comprado",
        precio_centimos: 2450,
        lugar_id: "l1",
        fecha_estado: "2026-11-25T12:00:00Z",
      },
    ];
    const text = buildWhatsAppCycleText(ciclo, items, productos, lugares);
    expect(text).toContain("Mercado semanal");
    expect(text).toContain("Leche evaporada");
    expect(text).toContain("Macro");
    expect(text).toContain("S/ 24.50");
  });

  it("define esquema hogar y RLS en las migraciones SQL", () => {
    const schemaSql = readFileSync(
      path.resolve(
        process.cwd(),
        "supabase/migrations/202611250001_hogar_schema.sql",
      ),
      "utf-8",
    );
    const rlsSql = readFileSync(
      path.resolve(
        process.cwd(),
        "supabase/migrations/202611250002_hogar_rls.sql",
      ),
      "utf-8",
    );
    expect(schemaSql).toContain("CREATE SCHEMA IF NOT EXISTS hogar");
    expect(rlsSql).toContain("ENABLE ROW LEVEL SECURITY");
    expect(rlsSql).toContain("hogar.current_hogar_id()");
  });

  it("busca productos semánticamente y filtra por categoría", () => {
    const categorias: Categoria[] = [
      { id: "c1", hogar_id: "h1", nombre: "Lácteos", orden: 1, icono: "🥛" },
      { id: "c2", hogar_id: "h1", nombre: "Limpieza", orden: 2, icono: "🧽" },
    ];
    const productos: Producto[] = [
      {
        id: "p1",
        hogar_id: "h1",
        categoria_id: "c1",
        nombre: "Leche evaporada",
        icono: "🥛",
        unidad_defecto: "lata",
        uso_count: 10,
        activo: true,
      },
      {
        id: "p2",
        hogar_id: "h1",
        categoria_id: "c2",
        nombre: "Detergente líquido",
        icono: "🧴",
        unidad_defecto: "botella",
        uso_count: 5,
        activo: true,
      },
    ];

    const bySemantic = semanticSearchProducts({
      productos,
      categorias,
      query: "desayuno",
    });
    expect(bySemantic.map((r) => r.producto.id)).toEqual(["p1"]);

    const byCategory = semanticSearchProducts({
      productos,
      categorias,
      query: "",
      categoriaId: "c2",
    });
    expect(byCategory.map((r) => r.producto.id)).toEqual(["p2"]);

    expect(
      matchesSemanticText({
        query: "guarana",
        nombre: "Guaraná chica",
        categoriaNombre: "Máquina expendedora",
      }),
    ).toBe(true);

    expect(
      matchesSemanticText({
        query: "guaraná bebida",
        nombre: "Guaraná chica",
        categoriaNombre: "Bebidas",
      }),
    ).toBe(true);

    expect(
      matchesSemanticText({
        query: "azucar",
        nombre: "Agua sin gas",
        extraTexts: ["sin azúcar"],
      }),
    ).toBe(true);
  });

  it("incluye RPC add_shared_item_by_token y columna agregado_por_comprador en SQL", () => {
    const buyerSql = readFileSync(
      path.resolve(
        process.cwd(),
        "supabase/migrations/202611300001_buyer_add_items.sql",
      ),
      "utf-8",
    );
    const closeSharedSql = readFileSync(
      path.resolve(
        process.cwd(),
        "supabase/migrations/202611300002_close_shared_list.sql",
      ),
      "utf-8",
    );
    expect(buyerSql).toContain("agregado_por_comprador");
    expect(buyerSql).toContain("add_shared_item_by_token");
    expect(buyerSql).toContain("catalogoProductos");
    expect(closeSharedSql).toContain("close_shared_list_by_token");
  });
});
