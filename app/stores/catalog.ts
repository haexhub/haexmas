import { searchCatalog, type ItemView, type SearchQuery } from "~/lib/catalog/search";

/** What the catalog panel and page show: the search the user typed and its result, read from the document in memory. */
export const useCatalogStore = defineStore("catalog", () => {
  const studio = useStudioStore();

  const query = ref("");
  const tags = ref<string[]>([]);
  const material = ref<string | null>(null);
  const color = ref<string | null>(null);
  const origin = ref<ItemView["origin"]["kind"] | null>(null);
  const selectedId = ref<string | null>(null);

  const search = computed<SearchQuery>(() => ({
    query: query.value.trim() || undefined,
    tags: tags.value.length > 0 ? tags.value : undefined,
    material: material.value ?? undefined,
    color: color.value ?? undefined,
    origin: origin.value ?? undefined,
    limit: 100,
  }));

  const result = computed(() => searchCatalog(studio.doc, search.value));
  const filtering = computed(() => Object.values(search.value).some((v, i) => i < 5 && v !== undefined));
  const selected = computed(() => (selectedId.value ? studio.doc.catalogItems[selectedId.value] ?? null : null));
  const total = computed(() => Object.keys(studio.doc.catalogItems).length);

  function reset(): void {
    query.value = "";
    tags.value = [];
    material.value = null;
    color.value = null;
    origin.value = null;
  }

  return { query, tags, material, color, origin, selectedId, search, result, filtering, selected, total, reset };
});
