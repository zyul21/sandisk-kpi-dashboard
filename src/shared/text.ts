/** Makes names easy to compare: "In Transit", "in transit" and "in_transit" become the same text. */
export function simplifyName(text: string): string {
  return text.trim().toLowerCase().replace(/[\s_-]+/g, ' ');
}

/** For example "Packed, In Transit or Delivered". */
export function listOf(values: string[]): string {
  return `${values.slice(0, -1).join(', ')} or ${values.at(-1)}`;
}
