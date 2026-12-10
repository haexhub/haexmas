/** Moves `moved` in front of `before`, or to the end when `before` is null. Unknown ids leave the order as it is. */
export function reorderIds(order: readonly string[], moved: string, before: string | null): string[] {
  if (!order.includes(moved) || moved === before || (before !== null && !order.includes(before))) return [...order];
  const rest = order.filter((id) => id !== moved);
  const at = before === null ? rest.length : rest.indexOf(before);
  return [...rest.slice(0, at), moved, ...rest.slice(at)];
}
