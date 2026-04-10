export function createId(prefix: string) {
  return `${prefix}_${crypto.randomUUID()}`;
}

export function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-ZA", {
    dateStyle: "medium",
    timeStyle: "short"
  }).format(new Date(value));
}

export function normalizeText(value: string) {
  return value.trim().replace(/\s+/g, " ");
}
