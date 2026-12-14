import React, { useMemo } from "react";
import FloatingSplitCell from "../FloatingSplitCell";
import { Text, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { ROOM_KEYS, ROOM_LABELS } from "./dashboardTheme";
import { isCurrentSlot, slotLabel } from "./dashboardUtils";
import { styles } from "./dashboardStyles";
import {
  buildFloatingDisplayContext,
  resolveFloatingCellState,
} from "./floatingDisplayLogic";

type RoomKey = "frontRoom" | "scotty" | "twins";

// Reduce the main table's vertical density to 80% without changing its width.
const TABLE_HEIGHT_SCALE = 0.8;
const TABLE_ROW = { ...styles.floatRow, minHeight: styles.floatRow.minHeight * TABLE_HEIGHT_SCALE };
const TABLE_HEADER_ROW = { ...styles.floatHeaderRow, minHeight: styles.floatHeaderRow.minHeight * TABLE_HEIGHT_SCALE };
const TIME_TEXT = { ...styles.floatTimeText, lineHeight: 13 };
const NAME_TEXT = { ...styles.floatNameText, lineHeight: 14 };
const EMPTY_TEXT = { ...styles.floatEmptyText, lineHeight: 14 };
const NOW_TEXT = { ...styles.nowLabel, fontSize: 8, lineHeight: 8, marginTop: 0 };

const ROOM_COLUMN = { flex: undefined, width: '24.691358%' as const, minWidth: 0, paddingHorizontal: 10 };
const TIME_COLUMN = { ...ROOM_COLUMN, width: '25.925926%' as const };
const ROOM_CELL = { ...styles.floatCellBox, ...ROOM_COLUMN };
const TIME_CELL = { ...styles.floatCellBox, ...styles.floatTimeCellBox, ...TIME_COLUMN };
const ROOM_HEADER = { ...styles.floatCell, ...styles.floatHeaderText, ...ROOM_COLUMN, paddingVertical: 2.4, lineHeight: 14 };
const TIME_HEADER = { ...styles.floatCell, ...styles.floatTimeCell, ...styles.floatHeaderText, ...TIME_COLUMN, paddingVertical: 2.4, lineHeight: 14 };

export function FloatingAssignmentsPanel({
  displayTimeSlots,
  floatingAssignments,
  staffById,
  participantsById,
  attendingParticipants,
  activeOutings = [],
  workingStaff,
  trainingStaffToday,
  tick,
  currentMinutes,
}: {
  displayTimeSlots: any[];
  floatingAssignments: any;
  staffById: Map<string, any>;
  participantsById: Map<string, any>;
  attendingParticipants: any[];
  activeOutings?: any[];
  workingStaff?: any[];
  trainingStaffToday?: any[];
  tick: number;
  currentMinutes?: number;
}) {
  const displayContext = useMemo(
    () =>
      buildFloatingDisplayContext({
        participantsById,
        attendingParticipants,
        activeOutings,
        workingStaff,
        trainingStaffToday,
      }),
    [participantsById, attendingParticipants, activeOutings, workingStaff, trainingStaffToday],
  );

  return (
    <View style={[styles.panel, styles.floatingPanel]}>
      <View style={styles.panelHeaderRow}>
        <View>
          <Text style={styles.panelEyebrow}>Current operational view</Text>
          <Text style={styles.panelTitle}>Floating Assignments</Text>
        </View>
        <View style={styles.badge}>
          <MaterialCommunityIcons name="account-clock" size={18} color="#059669" />
          <Text style={styles.badgeText}>Current Slot Highlighted</Text>
        </View>
      </View>

      <View style={[styles.floatingTable, styles.floatingTableCompact]}>
        <View style={[TABLE_ROW, TABLE_HEADER_ROW]}>
          <Text style={TIME_HEADER}>Time</Text>
          {ROOM_KEYS.map((room) => (
            <Text key={room} style={ROOM_HEADER}>
              {ROOM_LABELS[room]}
            </Text>
          ))}
        </View>

        {(displayTimeSlots || []).map((slot: any, index: number) => {
          const slotId = String(slot.id ?? index);
          const row = floatingAssignments?.[slotId] || {};
          const current = isCurrentSlot(slot, tick, currentMinutes);

          return (
            <View
              key={slotId}
              style={[
                TABLE_ROW,
                index % 2 === 0 ? styles.rowEven : styles.rowOdd,
                current && styles.currentFloatRow,
                current && { borderLeftWidth: 0 },
              ]}
            >
              {current && <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0,
                bottom: 0, width: 8, backgroundColor: '#10B981', zIndex: 1 }} />}
              <View style={TIME_CELL}>
                <Text style={[TIME_TEXT, current && styles.currentText]}>{slotLabel(slot)}</Text>
                {current && <Text style={NOW_TEXT}>NOW</Text>}
              </View>

              {ROOM_KEYS.map((room) => {
                const roomKey = room as RoomKey;
                const cell = resolveFloatingCellState({
                  room: roomKey,
                  slot,
                  row,
                  staffById,
                  context: displayContext,
                });
                const isOffsite = cell.variant === "offsite";
                const isNotAttending = cell.variant === "notAttending";
                const isEmpty = cell.variant === "empty";

                if (cell.offsiteLabel && cell.detail) {
                  return (
                    <View key={room} style={[ROOM_CELL, { paddingHorizontal: 0, paddingVertical: 0 }]}>
                      <FloatingSplitCell compact dense onsiteLabel={cell.detail} needsCover={cell.needsCover}>
                        <Text style={[NAME_TEXT, { color: cell.needsCover ? "#B45309" : "#0F172A" }]}>
                          {cell.label}
                        </Text>
                      </FloatingSplitCell>
                    </View>
                  );
                }

                return (
                  <View
                    key={room}
                    style={[
                      ROOM_CELL,
                      cell.needsCover ? { backgroundColor: "#FEF3C7" } : null,
                      isOffsite
                        ? { backgroundColor: "#FEE2E2", opacity: 0.78 }
                        : null,
                      isNotAttending
                        ? { backgroundColor: "#E5E7EB", opacity: 0.78 }
                        : null,
                    ]}
                  >
                    <Text
                      style={[
                        isEmpty ? EMPTY_TEXT : NAME_TEXT,
                        cell.needsCover ? { color: "#B45309", fontWeight: "700" } : null,
                        isOffsite ? { color: "#991B1B" } : null,
                        isNotAttending ? { color: "#6B7280" } : null,
                        current && !isOffsite && !isNotAttending && !cell.needsCover ? styles.currentText : null,
                      ]}
                    >
                      {cell.label}
                      {cell.showFso && <Text style={styles.fsoText}> (FSO)</Text>}
                    </Text>
                  </View>
                );
              })}
            </View>
          );
        })}
      </View>
    </View>
  );
}
