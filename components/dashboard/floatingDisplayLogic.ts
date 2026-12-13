import { isFsoSlot } from "./dashboardUtils";
import type { RoomKey } from "./dashboardTypes";
import {
  buildFloatingParticipantGroups,
  canCoverFrontRoom,
  floatingParticipantName,
  getFloatingOutings,
  getFloatingRoomPresence,
  isFloatingStaffOffsite,
} from "../../lib/floatingCoverage";

export type FloatingCellVariant = "normal" | "empty" | "offsite" | "notAttending";

export type FloatingCellState = {
  label: string;
  variant: FloatingCellVariant;
  showFso: boolean;
  staffId: string | null;
  staffPerson: any | null;
  detail: string | null;
  offsiteLabel: string | null;
  needsCover: boolean;
};

type FloatingDisplayContext = {
  participantGroups: Record<RoomKey, string[]>;
  participantsById: Map<string, any>;
  attendingSet: Set<string>;
  activeOutings: any[];
  workingSet: Set<string> | null;
  trainingSet: Set<string>;
};

export function buildFloatingDisplayContext({
  participantsById,
  attendingParticipants,
  activeOutings = [],
  workingStaff,
  trainingStaffToday = [],
}: {
  participantsById: Map<string, any>;
  attendingParticipants: any[];
  activeOutings?: any[];
  workingStaff?: any[];
  trainingStaffToday?: any[];
}): FloatingDisplayContext {
  return {
    participantGroups: buildFloatingParticipantGroups(participantsById),
    participantsById,
    attendingSet: new Set<string>((attendingParticipants || []).map(String)),
    activeOutings: getFloatingOutings(activeOutings),
    trainingSet: new Set(trainingStaffToday.map(String)),
    workingSet: workingStaff ? new Set(workingStaff.map(String)) : null,
  };
}

export function resolveFloatingCellState({
  room,
  slot,
  row,
  staffById,
  context,
}: {
  room: RoomKey;
  slot: any;
  row: any;
  staffById: Map<string, any>;
  context: FloatingDisplayContext;
}): FloatingCellState {
  const presence = getFloatingRoomPresence(
    context.participantGroups[room], context.attendingSet, slot, context.activeOutings,
  );
  const empty = {
    showFso: false, staffId: null, staffPerson: null, detail: null, needsCover: false, offsiteLabel: null,
  };
  if (presence.allOffsite) {
    return { ...empty, label: "On Outing (Offsite)", variant: "offsite" };
  }
  if (presence.notAttending) {
    return { ...empty, label: "Not attending", variant: "notAttending" };
  }

  const rawStaffId = row?.[room] ? String(row[room]) : null;
  const person = rawStaffId && !rawStaffId.startsWith("__") &&
    !isFloatingStaffOffsite(slot, rawStaffId, context.activeOutings)
      ? staffById.get(rawStaffId) : null;
  const usedInAnotherRoom = room === "frontRoom" && (["scotty", "twins"] as const).some((other) =>
    String(row?.[other] || "") === rawStaffId &&
    getFloatingRoomPresence(context.participantGroups[other], context.attendingSet, slot, context.activeOutings)
      .requiresCoverage);
  const staffPerson = person?.name && !context.trainingSet.has(rawStaffId!) && (!context.workingSet || context.workingSet.has(rawStaffId!)) &&
    (room !== "frontRoom" || canCoverFrontRoom(person)) && !usedInAnotherRoom ? person : null;
  const needsCover = presence.requiresCoverage && !staffPerson;
  const isPartialFrontRoom = room === "frontRoom" && presence.offsiteIds.length > 0 &&
    presence.onsiteIds.length > 0;
  const names = (ids: string[]) => ids.map((id) => floatingParticipantName(id, context.participantsById));
  const remainingNames = isPartialFrontRoom ? names(presence.onsiteIds) : [];

  return {
    label: staffPerson ? String(staffPerson.name) : needsCover ? "Needs cover" : "—",
    variant: staffPerson ? "normal" : "empty",
    showFso: room === "twins" && isFsoSlot(slot) && !!staffPerson,
    staffId: staffPerson ? rawStaffId : null,
    staffPerson,
    detail: remainingNames.length ? `Staying: ${remainingNames.join(", ")}` : null,
    needsCover,
    offsiteLabel: isPartialFrontRoom ? names(presence.offsiteIds).join(", ") : null,
  };
}
