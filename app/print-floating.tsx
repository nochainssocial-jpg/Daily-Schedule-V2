// app/print-floating.tsx
import { withEarlyFloatingSlot, TIME_SLOTS } from '@/constants/data';
import React, { useEffect, useMemo } from 'react';
import { ScrollView, View, Text, Platform } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useSchedule } from '@/hooks/schedule-store';
import FloatingSplitCell from '@/components/FloatingSplitCell';
import { getFloatingOutings } from '@/lib/floatingCoverage';
import { buildFloatingDisplayContext, resolveFloatingCellState } from '@/components/dashboard/floatingDisplayLogic';

export default function PrintFloatingScreen() {
  const params = useLocalSearchParams<{ staff?: string; date?: string }>();
  const filterStaffId =
    params.staff && params.staff !== 'ALL' ? String(params.staff) : null;

  const { staff = [], participants = [], workingStaff = [], trainingStaffToday = [], attendingParticipants = [], outingGroups = [], outingGroup = null,
    floatingAssignments = {}, selectedDate, date: scheduleDate, timeSlots: scheduleTimeSlots = [] } =
    useSchedule() as any;

  const timeSlots = withEarlyFloatingSlot(scheduleTimeSlots.length ? scheduleTimeSlots : TIME_SLOTS);

  const staffById = useMemo(() => {
    const m: Record<string, any> = {};
    (staff || []).forEach((s: any) => {
      m[s.id] = s;
    });
    return m;
  }, [staff]);

  const staffMap = useMemo(() => new Map<string, any>(
    (staff || []).map((person: any) => [String(person.id), person])), [staff]);
  const displayContext = useMemo(() => buildFloatingDisplayContext({
    participantsById: new Map<string, any>(participants.map((person: any) => [String(person.id), person])),
    attendingParticipants,
    workingStaff,
    trainingStaffToday,
    activeOutings: getFloatingOutings(outingGroups, outingGroup),
  }), [participants, attendingParticipants, outingGroups, outingGroup, workingStaff, trainingStaffToday]);

  const selectedStaffName = useMemo(() => {
    if (!filterStaffId) return 'Everyone';
    return staffById[filterStaffId]?.name || 'Selected staff';
  }, [filterStaffId, staffById]);

  const dateLabel = useMemo(() => {
    if (params.date) {
      const d = new Date(params.date as string);
      if (!isNaN(d.getTime())) {
        return d.toLocaleDateString('en-AU', {
          weekday: 'short',
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        });
      }
    }
    const printDate = selectedDate || scheduleDate;
    if (printDate) {
      const d = new Date(printDate);
      if (!isNaN(d.getTime())) {
        return d.toLocaleDateString('en-AU', {
          weekday: 'short',
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        });
      }
    }
    return '';
  }, [params.date, selectedDate, scheduleDate]);

  useEffect(() => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const id = setTimeout(() => {
        window.print();
      }, 400);
      return () => clearTimeout(id);
    }
  }, []);

  const getRow = (slotId: string) =>
    (floatingAssignments as any)[slotId] || {};

  return (
    <View
      style={{
        flex: 1,
        backgroundColor: '#ffffff',
        paddingVertical: 24,
        paddingHorizontal: 16,
      }}
    >
      <ScrollView
        contentContainerStyle={{
          width: '100%',
          maxWidth: 880,
          alignSelf: 'center',
          paddingBottom: 24,
        }}
      >
        {/* Header */}
        <Text
          style={{
            fontSize: 24,
            fontWeight: '800',
            marginBottom: 4,
            color: '#111827',
          }}
        >
          Floating Assignments
        </Text>

        <Text
          style={{
            fontSize: 14,
            color: '#4b5563',
            marginBottom: 12,
          }}
        >
          Staff:{' '}
          <Text style={{ fontWeight: '600' }}>{selectedStaffName}</Text>
          {dateLabel ? (
            <>
              {'  '}|{'  '}Date:{' '}
              <Text style={{ fontWeight: '600' }}>{dateLabel}</Text>
            </>
          ) : null}
        </Text>

        {/* Table */}
        <View
          style={{
            borderWidth: 1,
            borderColor: '#e5e7eb',
            borderRadius: 14,
            overflow: 'hidden',
          }}
        >
          {/* Header row */}
          <View
            style={{
              flexDirection: 'row',
              backgroundColor: '#f9fafb',
              borderBottomWidth: 1,
              borderBottomColor: '#e5e7eb',
            }}
          >
            <HeaderCell label="Time" flex={1.1} />
            <HeaderCell label="Front Room" />
            <HeaderCell label="Scotty" />
            <HeaderCell label="Twins" />
          </View>

          {(timeSlots || []).map((slot: any, idx: number) => {
            const slotId = String(slot.id ?? idx);
            const row = getRow(slotId);

            const cells = (['frontRoom', 'scotty', 'twins'] as const).map((room) => ({
              room,
              ...resolveFloatingCellState({ room, slot, row, staffById: staffMap, context: displayContext }),
            }));

            const baseRowStyle =
              idx % 2 === 0
                ? { backgroundColor: '#ffffff' }
                : { backgroundColor: '#f9fafb' };

            return (
              <View
                key={slotId}
                style={[
                  {
                    flexDirection: 'row',
                    alignItems: 'stretch',
                    borderBottomWidth: 1,
                    borderBottomColor: '#e5e7eb',
                  },
                  baseRowStyle,
                ]}
              >
                {/* Time cell */}
                <View
                  style={{
                    width: '26.829268%',
                    minWidth: 0,
                    paddingVertical: 10,
                    paddingHorizontal: 10,
                    borderRightWidth: 1,
                    borderRightColor: '#e5e7eb',
                    justifyContent: 'center',
                  }}
                >
                  <Text
                    style={{
                      fontSize: 13,
                      fontWeight: '600',
                      color: '#0f172a',
                    }}
                  >
                    {slot.displayTime ||
                      `${slot.startTime ?? ''} - ${slot.endTime ?? ''}`}
                  </Text>
                </View>

                {cells.map((cell) => {
                  const label = !filterStaffId || cell.variant !== 'normal' || cell.staffId === filterStaffId
                    ? cell.label : '';
                  if (cell.offsiteLabel && cell.detail) {
                    return (
                      <View key={cell.room} style={{ width: '24.390244%', minWidth: 0, borderLeftWidth: 1, borderLeftColor: '#E5E7EB' }}>
                        <FloatingSplitCell onsiteLabel={cell.detail} needsCover={cell.needsCover}>
                          <Text style={{ color: cell.needsCover ? '#B45309' : '#0F172A', fontWeight: '700', fontSize: 13 }}>{label}</Text>
                        </FloatingSplitCell>
                      </View>
                    );
                  }
                  return <CellView key={cell.room} style={[
                    { width: '24.390244%', minWidth: 0 },
                    cell.showFso ? { backgroundColor: '#FEF2F2' } : null,
                    cell.variant === 'offsite' ? { backgroundColor: '#FCE7EB' } : null,
                    cell.variant === 'notAttending' ? { backgroundColor: '#E5E7EB' } : null,
                    cell.needsCover ? { backgroundColor: '#FEF3C7' } : null,
                  ]} label={label} fsoTag={cell.showFso && !!label} />;
                })}
              </View>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
}

function HeaderCell({ label, flex = 1 }: { label: string; flex?: number }) {
  return (
    <View
      style={{
        width: `${flex / 4.1 * 100}%` as `${number}%`,
        minWidth: 0,
        paddingVertical: 10,
        paddingHorizontal: 10,
        borderRightWidth: 1,
        borderRightColor: '#e5e7eb',
      }}
    >
      <Text
        style={{
          fontSize: 13,
          fontWeight: '700',
          color: '#0f172a',
        }}
      >
        {label}
      </Text>
    </View>
  );
}

function CellView({
  label,
  style,
  fsoTag,
}: {
  label: string;
  style?: any;
  fsoTag?: boolean;
}) {
  const trimmed = (label || '').trim();
  const isEmpty = !trimmed;

  return (
    <View
      style={[
        {
          paddingVertical: 10,
          paddingHorizontal: 8,
          borderLeftWidth: 1,
          borderLeftColor: '#e5e7eb',
          justifyContent: 'center',
          position: 'relative',
        },
        style,
        { flex: undefined, width: '24.390244%', minWidth: 0 },
      ]}
    >
      {isEmpty ? (
        <Text
          style={{
            color: '#94a3b8',
            fontSize: 13,
          }}
        >
          {/* blank or dash – choose style you prefer */}
        </Text>
      ) : (
        <Text
          style={{
            color: '#0f172a',
            fontWeight: '600',
            fontSize: 13,
          }}
        >
          {trimmed}
        </Text>
      )}

      {fsoTag && (
        <View
          style={{
            position: 'absolute',
            right: 8,
            bottom: 6,
          }}
        >
          <View
            style={{
              alignSelf: 'flex-start',
              paddingVertical: 2,
              paddingHorizontal: 6,
              backgroundColor: '#fce7f3',
              borderRadius: 999,
            }}
          >
            <Text
              style={{
                color: '#be185d',
                fontSize: 11,
                fontWeight: '700',
              }}
            >
              FSO
            </Text>
          </View>
        </View>
      )}
    </View>
  );
}
