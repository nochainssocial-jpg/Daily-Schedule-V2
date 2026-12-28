// Older schedules store one staff ID as a string. Newer schedules may store
// two IDs as an array; keep both forms readable throughout the app.
export function cleaningStaffIds(value: unknown): string[] {
  const values = Array.isArray(value) ? value : [value];
  const ids = values
    .filter((id) => typeof id === 'string' || typeof id === 'number')
    .map((id) => String(id).trim())
    .filter(Boolean);
  return Array.from(new Set(ids)).slice(0, 2);
}

export function cleaningAssignmentValue(ids: string[]): string | string[] | null {
  const selected = cleaningStaffIds(ids);
  if (!selected.length) return null;
  return selected.length === 1 ? selected[0] : selected;
}

export function toggleCleaningStaff(current: string[], staffId: string): string[] {
  const selected = cleaningStaffIds(current);
  if (selected.includes(staffId)) return selected.filter((id) => id !== staffId);
  return selected.length < 2 ? [...selected, staffId] : selected;
}
