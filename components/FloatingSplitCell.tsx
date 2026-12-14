import React from 'react';
import { Text, View } from 'react-native';

// Equal side-by-side panels keep outing status separate from onsite supervision.
export default function FloatingSplitCell({
  onsiteLabel,
  needsCover = false,
  compact = false,
  dense = false,
  children,
}: {
  onsiteLabel: string;
  needsCover?: boolean;
  compact?: boolean;
  dense?: boolean;
  children: React.ReactNode;
}) {
  const isDense = compact && dense;
  const participantNames = onsiteLabel.replace(/^Staying:\s*/i, '');
  const halfStyle = {
    flex: 1,
    minWidth: 0,
    paddingVertical: isDense ? 1 : compact ? 3 : 6,
    paddingHorizontal: compact ? 10 : 8,
    justifyContent: 'center' as const,
  };
  return (
    <View testID="floating-split-cell" style={{ flex: 1, minHeight: isDense ? 28.8 : compact ? 36 : 44,
      minWidth: 0, flexDirection: 'row', alignSelf: 'stretch', overflow: 'hidden' }}>
      <View testID="floating-split-offsite" style={[halfStyle, { backgroundColor: '#FCE7EB', alignItems: 'center' }]}>
        <Text style={{ color: '#9F2444', fontSize: compact ? 12 : 13, fontWeight: '600', textAlign: 'center' }}>
          Offsite
        </Text>
      </View>
      <View testID="floating-split-onsite" style={[halfStyle, {
        backgroundColor: needsCover ? '#FEF3C7' : '#E8F5F2',
        borderLeftWidth: 1,
        borderLeftColor: '#FFFFFF',
      }]}>
        {children}
        <Text testID="floating-split-participants" style={{ color: needsCover ? '#92400E' : '#27685E',
          fontSize: isDense ? 9.5 : compact ? 11 : 12,
          lineHeight: isDense ? 10.5 : undefined, marginTop: isDense ? 1 : 2 }}>
          {participantNames}
        </Text>
      </View>
    </View>
  );
}
