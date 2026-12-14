import { resolveOutingTiming } from './outingSlots';

export type FloatingRoomKey = 'frontRoom' | 'scotty' | 'twins';

export const FLOATING_ROOM_PARTICIPANT_NAMES: Record<FloatingRoomKey, string[]> = {
  frontRoom: ['Paul', 'Jessica', 'Naveed', 'Tiffany', 'Sumera', 'Jacob', 'William'],
  scotty: ['Scott'],
  twins: ['Zara', 'Zoya'],
};

export function buildFloatingParticipantGroups(
  participantsById: Map<string, any>,
): Record<FloatingRoomKey, string[]> {
  const idsByName = new Map<string, Set<string>>();
  participantsById.forEach((participant, id) => {
    const name = String(participant?.name || '').trim().toLowerCase();
    if (!name) return;
    const ids = idsByName.get(name) || new Set<string>();
    [id, participant?.id, participant?.legacy_id, participant?.legacyId,
      participant?.dbId, participant?.db_id].forEach((value) => {
      if (value != null && String(value).trim()) ids.add(String(value));
    });
    idsByName.set(name, ids);
  });
  const pick = (names: string[]) => Array.from(new Set(names.flatMap(
    (name) => Array.from(idsByName.get(name.toLowerCase()) || []),
  )));
  return {
    frontRoom: pick(FLOATING_ROOM_PARTICIPANT_NAMES.frontRoom),
    scotty: pick(FLOATING_ROOM_PARTICIPANT_NAMES.scotty),
    twins: pick(FLOATING_ROOM_PARTICIPANT_NAMES.twins),
  };
}

export function floatingParticipantName(id: string, participantsById: Map<string, any>): string {
  const participant = participantsById.get(id) || Array.from(participantsById.values()).find((person) =>
    [person.id, person.legacy_id, person.legacyId, person.dbId, person.db_id].some((value) =>
      value != null && String(value) === id));
  return String(participant?.name || id);
}

export function getFloatingOutings(groups: any, legacyGroup?: any): any[] {
  const outings = Array.isArray(groups) && groups.length
    ? groups.filter(Boolean)
    : legacyGroup ? [legacyGroup] : [];
  return outings.map((outing: any) => resolveOutingTiming(outing, outings)).filter(
    (outing: any) => outing?.staffIds?.length || outing?.participantIds?.length,
  );
}

function parseTime(value: any): number | null {
  const match = String(value ?? '').trim().toLowerCase().replace(/\s+/g, '')
    .replace(/\./g, ':').match(/^(\d{1,2})(?::(\d{2}))?(am|pm)?$/);
  if (!match) return null;
  let hour = Number(match[1]);
  const minute = Number(match[2] || 0);
  if (minute > 59) return null;
  if (match[3] === 'am' && hour === 12) hour = 0;
  else if (match[3] === 'pm' && hour !== 12) hour += 12;
  else if (!match[3] && hour <= 6) hour += 12;
  return hour <= 23 ? hour * 60 + minute : null;
}

function slotWindow(slot: any) {
  const parts = String(slot?.displayTime || slot?.display_time || '').split(/[-–—]/);
  return {
    start: parseTime(slot?.startTime ?? slot?.start_time) ?? parseTime(parts[0]),
    end: parseTime(slot?.endTime ?? slot?.end_time) ?? parseTime(parts[1]),
  };
}

export function getOutingIdsForFloatingSlot(
  slot: any,
  outings: any,
  key: 'staffIds' | 'participantIds',
): Set<string> {
  const ids = new Set<string>();
  const window = slotWindow(slot);
  const groups = Array.isArray(outings) ? outings.filter(Boolean) : outings ? [outings] : [];
  groups.forEach((raw: any) => {
    const outing = resolveOutingTiming(raw, groups);
    const start = parseTime(outing.startTime);
    const end = parseTime(outing.endTime);
    // Keep the existing conservative rule for missing/invalid outing times.
    const allDay = start == null || end == null || end <= start;
    if (!allDay && (window.start == null || window.end == null ||
      window.start >= end || start >= window.end)) return;
    (Array.isArray(outing[key]) ? outing[key] : []).forEach((id: any) => ids.add(String(id)));
  });
  return ids;
}

export function isFloatingStaffOffsite(slot: any, staffId: any, outings: any): boolean {
  return !!staffId && getOutingIdsForFloatingSlot(slot, outings, 'staffIds').has(String(staffId));
}

export function canCoverFrontRoom(staff: any): boolean {
  const name = String(staff?.name || '').trim().toLowerCase();
  const id = String(staff?.id || '');
  return !!name && name !== 'everyone' && name !== 'mikaela' &&
    id !== '20' && id !== '2c00094c-4a46-43fd-b5b8-de891bf5a7e3';
}

export function getFloatingRoomPresence(
  groupIds: string[],
  attending: Set<string>,
  slot: any,
  outings: any,
) {
  const attendingIds = Array.from(new Set(groupIds.map(String))).filter((id) => attending.has(id));
  const outingIds = getOutingIdsForFloatingSlot(slot, outings, 'participantIds');
  const offsiteIds = attendingIds.filter((id) => outingIds.has(id));
  const onsiteIds = attendingIds.filter((id) => !outingIds.has(id));
  return {
    attendingIds,
    offsiteIds,
    onsiteIds,
    requiresCoverage: onsiteIds.length > 0,
    allOffsite: attendingIds.length > 0 && onsiteIds.length === 0,
    notAttending: groupIds.length > 0 && attendingIds.length === 0,
  };
}

type FrontRoomCoverageOptions = {
  assignments: Record<string, any>;
  timeSlots: any[];
  staff: any[];
  participantGroups: Record<FloatingRoomKey, string[]>;
  attending: Set<string>;
  outings: any[];
};

function otherRoomStaff(options: FrontRoomCoverageOptions, slot: any, slotId: string) {
  const row = options.assignments[slotId] || {};
  return new Set((['scotty', 'twins'] as const).filter((room) =>
    getFloatingRoomPresence(options.participantGroups[room], options.attending, slot, options.outings)
      .requiresCoverage,
  ).map((room) => String(row[room] || '')));
}

export function findFrontRoomCoverageGaps(options: FrontRoomCoverageOptions) {
  const staffById = new Map(options.staff.map((person) => [String(person.id), person]));
  return options.timeSlots.flatMap((slot, index) => {
    const slotId = String(slot.id ?? index);
    const presence = getFloatingRoomPresence(
      options.participantGroups.frontRoom, options.attending, slot, options.outings,
    );
    if (!presence.requiresCoverage) return [];
    const staffId = String(options.assignments[slotId]?.frontRoom || '');
    const covered = canCoverFrontRoom(staffById.get(staffId)) &&
      !isFloatingStaffOffsite(slot, staffId, options.outings) &&
      !otherRoomStaff(options, slot, slotId).has(staffId);
    return covered ? [] : [{ slotId, slot, onsiteIds: presence.onsiteIds }];
  });
}

// Repair only Front Room gaps. Existing valid rotations and other rooms are retained.
export function fillFrontRoomCoverageGaps(
  options: FrontRoomCoverageOptions,
  canAssign: (staff: any, slot: any) => boolean = () => true,
) {
  const gaps = findFrontRoomCoverageGaps(options);
  const usage = new Map<string, number>();
  options.timeSlots.forEach((slot, index) => {
    const row = options.assignments[String(slot.id ?? index)] || {};
    (Object.keys(options.participantGroups) as FloatingRoomKey[]).forEach((room) => {
      if (!getFloatingRoomPresence(options.participantGroups[room], options.attending, slot, options.outings)
        .requiresCoverage) return;
      const id = String(row[room] || '');
      if (id && !isFloatingStaffOffsite(slot, id, options.outings)) {
        usage.set(id, (usage.get(id) || 0) + 1);
      }
    });
  });
  let next = options.assignments;
  let filled = 0;
  gaps.forEach(({ slot, slotId }) => {
    const occupied = otherRoomStaff(options, slot, slotId);
    const candidates = options.staff.filter((person) =>
      canCoverFrontRoom(person) && !occupied.has(String(person.id)) &&
      !isFloatingStaffOffsite(slot, person.id, options.outings) && canAssign(person, slot),
    ).sort((a, b) => (usage.get(String(a.id)) || 0) - (usage.get(String(b.id)) || 0) ||
      String(a.name).localeCompare(String(b.name)) || String(a.id).localeCompare(String(b.id)));
    const chosen = candidates[0];
    if (!chosen) return;
    if (next === options.assignments) next = { ...options.assignments };
    next[slotId] = { ...next[slotId], frontRoom: String(chosen.id) };
    usage.set(String(chosen.id), (usage.get(String(chosen.id)) || 0) + 1);
    filled += 1;
  });
  return { assignments: next, filled, unfilled: gaps.length - filled };
}
