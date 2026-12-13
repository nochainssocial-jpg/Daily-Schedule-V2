import React from 'react';
import { Text, View } from 'react-native';

// Equal halves show mixed room occupancy. Compact views split horizontally to retain the full day.
export default function FloatingSplitCell({
  offsiteLabel,
  onsiteLabel,
  needsCover = false,
  compact = false,
  children,
}: {
  offsiteLabel: string;
  onsiteLabel: string;
  needsCover?: boolean;
  compact?: boolean;
  children: React.ReactNode;
}) {
  const halfStyle = {
    flex: 1,
    minHeight: compact ? 30 : 42,
    minWidth: 0,
    paddingVertical: compact ? 2 : 5,
    paddingHorizontal: 6,
    justifyContent: 'center' as const,
  };
  return (
    <View style={{ flex: 1, minHeight: compact ? 32 : 84, flexDirection: compact ? 'row' : 'column', alignSelf: 'stretch', overflow: 'hidden' }}>
      <View style={[halfStyle, { backgroundColor: '#FCE7EB' }]}>
        <Text style={{ color: '#9F2444', fontSize: compact ? 10 : 11, fontWeight: '600' }}>
          Offsite: {offsiteLabel}
        </Text>
      </View>
      <View style={[halfStyle, {
        backgroundColor: needsCover ? '#FEF3C7' : '#E8F5F2',
        borderTopWidth: compact ? 0 : 1,
        borderLeftWidth: compact ? 1 : 0,
        borderLeftColor: '#FFFFFF',
        borderTopColor: '#FFFFFF',
      }]}>
        {children}
        <Text style={{ color: needsCover ? '#92400E' : '#27685E', fontSize: compact ? 9 : 11, marginTop: compact ? 0 : 2 }}>
          {onsiteLabel}
        </Text>
      </View>
    </View>
  );
}
