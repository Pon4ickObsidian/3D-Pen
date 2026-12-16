export const categories = {
  props: 'Реквизит',
  environment: 'Окружение',
  interactive: 'Интерактив',
};

export async function fetchCatalog() {
  const base = new URL(import.meta.env.BASE_URL, document.baseURI);
  const groups = await Promise.all(Object.keys(categories).map(async (category) => {
    const url = new URL(`catalog/${category}.json`, base);
    const response = await fetch(url);
    if (!response.ok) throw new Error(`${category}: HTTP ${response.status}`);

    const items = await response.json();
    return items.map((item) => ({
      ...item,
      category,
      image: new URL(`renders/${item.id}.webp`, url).href,
      source: `https://polyhaven.com/a/${encodeURIComponent(item.id)}`,
    }));
  }));

  // Alternate categories in the unfiltered catalog.
  const rows = Math.max(...groups.map((group) => group.length));
  return Array.from({ length: rows }, (_, row) =>
    groups.flatMap((group) => group[row] ?? []),
  ).flat();
}
