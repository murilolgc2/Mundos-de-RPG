// Troca, num texto ou ficha, os ids de um mundo pelos do outro. O que não existe no destino é retirado.
export function remap(value, map, known) {
  if (typeof value === 'string') {
    if (known.has(value)) return map.get(value);
    return value.replace(/\{#([\w-]+)\}/g, (all, id) => map.has(id) ? `{#${map.get(id)}}` : known.has(id) ? '???' : all);
  }
  if (Array.isArray(value)) return value.map((v) => remap(v, map, known)).filter((v) => v !== undefined && !(v && typeof v === 'object' && 'id' in v && v.id === undefined));
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, remap(v, map, known)]).filter(([k, v]) => v !== undefined || k === 'id'));
  return value;
}
// A ficha do destino que corresponde a esta: já copiada antes (nos dois sentidos) ou com o mesmo nome.
export const match = (rows, item, sameGroup = () => true) => rows.find((d) => d.source_id === item.id || (item.source_id && d.id === item.source_id))
  ?? rows.find((d) => sameGroup(d) && d.name.toLowerCase() === item.name.toLowerCase());
