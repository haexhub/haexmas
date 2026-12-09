/** Remove a row from a table of the document (works on Immer drafts; plain `delete` on a computed key is a lint error). */
export function removeRow(rows: Record<string, unknown>, id: string): void {
  Reflect.deleteProperty(rows, id);
}
