import React, { useState, useEffect } from 'react';
import {
  Animated,
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Modal,
  TextInput,
  Alert,
} from 'react-native';
import { COLORS, SPACING, BORDER_RADIUS } from '../constants/theme';
import { fontScale, moderateScale } from '../utils/layout';
import { apiClient } from '../api/client';
import { useTheme } from '../context/ThemeContext';
import { Info, CheckCircle2, X } from 'lucide-react-native';

interface Floor {
  id: string;
  level: number;
  name: string;
}

interface Room {
  id: string;
  floor_id: string;
  name: string;
}

interface Seat {
  id: string;
  room_id: string;
  seat_number: string;
  status: 'available' | 'occupied' | 'maintenance';
  grid_x?: number | null;
  grid_y?: number | null;
  seat_type: string;
  has_locker: boolean;
  is_premium: boolean;
  base_price: string | number;
}

export const SeatLayoutScreen: React.FC<{ isDark?: boolean }> = () => {
  const { themeColors, animatedColors } = useTheme();

  // Seating States
  const [floors, setFloors] = useState<Floor[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [seats, setSeats] = useState<Seat[]>([]);
  const [assignedSeatId, setAssignedSeatId] = useState<string | null>(null);

  // Filters
  const [selectedFloorId, setSelectedFloorId] = useState<string | null>(null);
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // Migration modal states
  const [migrationModalVisible, setMigrationModalVisible] = useState(false);
  const [selectedSeat, setSelectedSeat] = useState<Seat | null>(null);
  const [migrationReason, setMigrationReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  // Result success state
  const [successModalVisible, setSuccessModalVisible] = useState(false);

  useEffect(() => {
    fetchSeatingLayout();
  }, []);

  const fetchSeatingLayout = async () => {
    try {
      setLoading(true);
      const response = await apiClient.get('/student-portal/seat-layout');
      if (response.data && response.data.success) {
        const { floors: floorsList, rooms: roomsList, seats: seatsList, assignedSeatId: currentSeatId } = response.data;
        
        setFloors(floorsList || []);
        setRooms(roomsList || []);
        setSeats(seatsList || []);
        setAssignedSeatId(currentSeatId || null);

        // Select first floor and first room of that floor by default
        if (floorsList && floorsList.length > 0) {
          const firstFloor = floorsList[0];
          setSelectedFloorId(firstFloor.id);
          
          const floorRooms = roomsList.filter((r: Room) => r.floor_id === firstFloor.id);
          if (floorRooms.length > 0) {
            setSelectedRoomId(floorRooms[0].id);
          }
        }
      }
    } catch (e) {
      console.warn('Failed to fetch seating layout:', e);
    } finally {
      setLoading(false);
    }
  };

  const handleSelectFloor = (floorId: string) => {
    setSelectedFloorId(floorId);
    // Find rooms for this floor and select the first one
    const floorRooms = rooms.filter(r => r.floor_id === floorId);
    if (floorRooms.length > 0) {
      setSelectedRoomId(floorRooms[0].id);
    } else {
      setSelectedRoomId(null);
    }
  };

  const handleSeatPress = (seat: Seat) => {
    if (seat.id === assignedSeatId) {
      Alert.alert('Your Seat', `You are currently assigned to seat ${seat.seat_number}.`);
      return;
    }
    
    if (seat.status !== 'available') {
      Alert.alert('Seat Occupied', `Seat ${seat.seat_number} is currently occupied.`);
      return;
    }

    if (!assignedSeatId) {
      Alert.alert('Migration Blocked', 'You must have an active assigned seat to request a migration.');
      return;
    }

    // Open migration modal
    setSelectedSeat(seat);
    setMigrationReason('');
    setFormError('');
    setMigrationModalVisible(true);
  };

  const handleRequestMigration = async () => {
    if (!selectedSeat) return;
    setFormError('');

    if (migrationReason.trim().length < 5) {
      setFormError('Please provide a reason of at least 5 characters.');
      return;
    }



    try {
      setSubmitting(true);
      const response = await apiClient.post('/student-portal/seat-changes', {
        requestedSeatId: selectedSeat.id,
        reason: migrationReason,
      });

      if (response.data && response.data.success) {
        setMigrationModalVisible(false);
        setSuccessModalVisible(true);
        fetchSeatingLayout(); // Reload layout status
      } else {
        setFormError(response.data.message || 'Failed to submit request.');
      }
    } catch (e: any) {
      setFormError(e.response?.data?.message || 'Error occurred while submitting request.');
    } finally {
      setSubmitting(false);
    }
  };

  // Filter seats based on current selections
  const filteredSeats = seats.filter(s => s.room_id === selectedRoomId);

  // Find student's current seat details
  const currentSeat = seats.find(s => s.id === assignedSeatId);

  if (loading) {
    return (
      <Animated.View style={[styles.center, { backgroundColor: animatedColors.background }]}>
        <ActivityIndicator size="large" color={themeColors.primary} />
      </Animated.View>
    );
  }

  return (
    <Animated.View style={[styles.container, { backgroundColor: animatedColors.background }]}>
      {/* Current Seat Banner */}
      <Animated.View style={[styles.banner, { backgroundColor: animatedColors.surface, borderColor: animatedColors.border }]}>
        <Info size={14} color={themeColors.primary} style={styles.bannerIcon} />
        <Animated.Text style={[styles.bannerText, { color: animatedColors.text }]}>
          Current Seat: {currentSeat ? `Seat ${currentSeat.seat_number}` : 'None Assigned'}
        </Animated.Text>
      </Animated.View>

      {/* Floor Selection Tabs */}
      <View style={styles.floorTabsContainer}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabsScroll}>
          {floors.map(floor => {
            const isSelected = selectedFloorId === floor.id;
            return (
              <TouchableOpacity
                key={floor.id}
                onPress={() => handleSelectFloor(floor.id)}
                style={[
                  styles.tab,
                  {
                    backgroundColor: isSelected ? themeColors.buttonBg : themeColors.surface,
                    borderColor: isSelected ? themeColors.buttonBg : themeColors.border,
                  }
                ]}
              >
                <Text style={[styles.tabText, { color: isSelected ? '#ffffff' : themeColors.textSecondary }]}>
                  {floor.name}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Room Filters Selection */}
      {selectedFloorId && (
        <View style={styles.roomContainer}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.roomScroll}>
            {rooms
              .filter(r => r.floor_id === selectedFloorId)
              .map(room => {
                const isSelected = selectedRoomId === room.id;
                return (
                  <TouchableOpacity
                    key={room.id}
                    onPress={() => setSelectedRoomId(room.id)}
                    style={[
                      styles.roomChip,
                      {
                        backgroundColor: isSelected ? themeColors.accentSoft : themeColors.surface,
                        borderColor: isSelected ? themeColors.primary : themeColors.border,
                      }
                    ]}
                  >
                    <Text style={[styles.roomChipText, { color: isSelected ? themeColors.tabActiveTint : themeColors.textSecondary }]}>
                      {room.name}
                    </Text>
                  </TouchableOpacity>
                );
              })}
          </ScrollView>
        </View>
      )}

      {/* Seating Grid Map */}
      <ScrollView contentContainerStyle={styles.gridScroll}>
        <Animated.View style={[styles.mapContainer, { backgroundColor: animatedColors.surface, borderColor: animatedColors.border }]}>
          <Text style={[styles.mapLabel, { color: themeColors.textMuted }]}>ROOM SEAT SCHEMATIC</Text>

          {filteredSeats.length > 0 ? (
            <View style={styles.seatsGrid}>
              {filteredSeats.map(seat => {
                const isMySeat = seat.id === assignedSeatId;
                const isAvailable = seat.status === 'available';

                let seatBg = themeColors.surfaceLight;
                let borderClr = themeColors.border;

                if (isMySeat) {
                  seatBg = themeColors.buttonBg;
                  borderClr = themeColors.primary;
                } else if (isAvailable) {
                  seatBg = themeColors.successBg;
                  borderClr = themeColors.success;
                } else {
                  seatBg = themeColors.surfaceLight;
                  borderClr = themeColors.border;
                }

                return (
                  <TouchableOpacity
                    key={seat.id}
                    onPress={() => handleSeatPress(seat)}
                    style={[styles.seatCell, { backgroundColor: seatBg, borderColor: borderClr }]}
                    activeOpacity={0.7}
                  >
                    <Text style={[
                      styles.seatLabelText,
                      { color: isMySeat ? '#ffffff' : isAvailable ? themeColors.success : themeColors.textMuted }
                    ]}>
                      {seat.seat_number.replace('SL-', '')}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          ) : (
            <View style={styles.noSeats}>
              <Text style={{ color: themeColors.textSecondary }}>No seats generated in this room.</Text>
            </View>
          )}

          {/* Grid Legend */}
          <View style={[styles.legendContainer, { borderTopColor: themeColors.borderSubtle }]}>
            <View style={styles.legendItem}>
              <View style={[styles.legendBox, { backgroundColor: themeColors.buttonBg }]} />
              <Text style={[styles.legendText, { color: themeColors.textSecondary }]}>Current</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendBox, { backgroundColor: themeColors.successBg, borderColor: themeColors.success, borderWidth: 1 }]} />
              <Text style={[styles.legendText, { color: themeColors.textSecondary }]}>Available</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendBox, { backgroundColor: themeColors.surfaceLight, borderColor: themeColors.border, borderWidth: 1 }]} />
              <Text style={[styles.legendText, { color: themeColors.textSecondary }]}>Occupied</Text>
            </View>
          </View>
        </Animated.View>
      </ScrollView>

      {/* Migration Modal */}
      <Modal
        visible={migrationModalVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setMigrationModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: themeColors.surface, borderColor: themeColors.border }]}>
            {/* Modal Header */}
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: themeColors.text }]}>Request Seat Change</Text>
              <TouchableOpacity onPress={() => setMigrationModalVisible(false)}>
                <X size={20} color={themeColors.textSecondary} />
              </TouchableOpacity>
            </View>

            {/* Migration Details Row */}
            <View style={[styles.migrationPathBox, { backgroundColor: themeColors.surfaceLight, borderColor: themeColors.border }]}>
              <View style={styles.pathItem}>
                <Text style={[styles.pathLabel, { color: themeColors.textSecondary }]}>From Current</Text>
                <Text style={[styles.pathValue, { color: themeColors.text }]}>{currentSeat?.seat_number || 'N/A'}</Text>
              </View>
              <Text style={{ color: themeColors.textSecondary, fontWeight: '700' }}>➔</Text>
              <View style={styles.pathItem}>
                <Text style={[styles.pathLabel, { color: themeColors.textSecondary }]}>To Selected</Text>
                <Text style={[styles.pathValue, { color: themeColors.success }]}>{selectedSeat?.seat_number || 'N/A'}</Text>
              </View>
            </View>

            {/* Form Input fields */}
            <View style={styles.formGroup}>
              <Text style={[styles.label, { color: themeColors.textSecondary }]}>Reason for Migration</Text>
              <TextInput
                value={migrationReason}
                onChangeText={setMigrationReason}
                placeholder="Why do you want to switch seats? (e.g. Near window/AC)"
                placeholderTextColor={themeColors.textMuted}
                multiline={true}
                numberOfLines={3}
                style={[styles.textArea, { color: themeColors.text, borderColor: themeColors.border, backgroundColor: themeColors.surfaceLight }]}
              />
              {formError ? <Text style={[styles.errorText, { color: themeColors.danger }]}>{formError}</Text> : null}
            </View>

            {/* Submit Button */}
            <TouchableOpacity
              onPress={handleRequestMigration}
              disabled={submitting}
              style={[styles.submitBtn, { backgroundColor: themeColors.buttonBg }]}
              activeOpacity={0.85}
            >
              {submitting ? (
                <ActivityIndicator color="#ffffff" size="small" />
              ) : (
                <Text style={styles.submitBtnText}>Submit Migration Request</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Success Modal */}
      <Modal
        visible={successModalVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setSuccessModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.successModalCard, { backgroundColor: themeColors.surface, borderColor: themeColors.border }]}>
            <CheckCircle2 size={moderateScale(42)} color={themeColors.success} />
            <Text style={[styles.successTitle, { color: themeColors.text }]}>Migration Request Submitted</Text>
            <Text style={[styles.successText, { color: themeColors.textSecondary }]}>
              Your seat change request is pending approval by the library administration. We will notify you once reviewed.
            </Text>
            <TouchableOpacity
              onPress={() => setSuccessModalVisible(false)}
              style={[styles.dismissBtn, { backgroundColor: themeColors.success }]}
            >
              <Text style={styles.dismissBtnText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: SPACING.md,
    borderBottomWidth: 1,
  },
  bannerIcon: {
    marginRight: SPACING.sm,
  },
  bannerText: {
    fontSize: fontScale(12),
    fontWeight: '700',
  },
  floorTabsContainer: {
    width: '100%',
    paddingVertical: SPACING.sm,
  },
  tabsScroll: {
    paddingHorizontal: SPACING.lg,
    gap: SPACING.sm,
  },
  tab: {
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.xs,
    borderRadius: BORDER_RADIUS.round,
    borderWidth: 1,
  },
  tabText: {
    fontSize: fontScale(12),
    fontWeight: '700',
  },
  roomContainer: {
    width: '100%',
    paddingBottom: SPACING.sm,
  },
  roomScroll: {
    paddingHorizontal: SPACING.lg,
    gap: SPACING.sm,
  },
  roomChip: {
    paddingHorizontal: SPACING.md,
    paddingVertical: 4,
    borderRadius: BORDER_RADIUS.sm,
    borderWidth: 1,
  },
  roomChipText: {
    fontSize: fontScale(11),
    fontWeight: '600',
  },
  gridScroll: {
    padding: SPACING.lg,
  },
  mapContainer: {
    borderRadius: BORDER_RADIUS.xxl,
    borderWidth: 1,
    padding: SPACING.lg,
    gap: SPACING.lg,
  },
  mapLabel: {
    fontSize: fontScale(9),
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  seatsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
    justifyContent: 'flex-start',
  },
  seatCell: {
    width: '18%',
    aspectRatio: 1,
    borderWidth: 1.5,
    borderRadius: BORDER_RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  seatLabelText: {
    fontSize: fontScale(11),
    fontWeight: '800',
  },
  noSeats: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: SPACING.xxl,
  },
  legendContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: SPACING.sm,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.03)',
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
  },
  legendBox: {
    width: 14,
    height: 14,
    borderRadius: 4,
  },
  legendText: {
    fontSize: fontScale(10),
    fontWeight: '600',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    borderTopLeftRadius: BORDER_RADIUS.xxl,
    borderTopRightRadius: BORDER_RADIUS.xxl,
    borderTopWidth: 1,
    padding: SPACING.xl,
    gap: SPACING.lg,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  modalTitle: {
    fontSize: fontScale(16),
    fontWeight: '800',
  },
  migrationPathBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    padding: SPACING.md,
    borderRadius: BORDER_RADIUS.xl,
    borderWidth: 1,
  },
  pathItem: {
    alignItems: 'center',
    gap: 2,
  },
  pathLabel: {
    fontSize: fontScale(9),
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  pathValue: {
    fontSize: fontScale(15),
    fontWeight: '800',
  },
  formGroup: {
    gap: SPACING.xs,
  },
  label: {
    fontSize: fontScale(10),
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  textArea: {
    borderRadius: BORDER_RADIUS.md,
    borderWidth: 1,
    padding: SPACING.md,
    fontSize: fontScale(12),
    height: 80,
    textAlignVertical: 'top',
  },
  errorText: {
    color: COLORS.danger,
    fontSize: fontScale(10),
    fontWeight: '600',
    marginTop: 2,
  },
  submitBtn: {
    height: moderateScale(45),
    borderRadius: BORDER_RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitBtnText: {
    color: '#ffffff',
    fontSize: fontScale(12),
    fontWeight: '700',
  },
  successModalCard: {
    width: '85%',
    maxWidth: 340,
    borderRadius: BORDER_RADIUS.xxl,
    borderWidth: 1,
    padding: SPACING.xl,
    alignItems: 'center',
    alignSelf: 'center',
    marginVertical: 'auto',
    gap: SPACING.md,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 8,
  },
  successTitle: {
    fontSize: fontScale(15),
    fontWeight: '800',
    textAlign: 'center',
  },
  successText: {
    fontSize: fontScale(11),
    textAlign: 'center',
    lineHeight: fontScale(16),
  },
  dismissBtn: {
    width: '100%',
    height: moderateScale(40),
    borderRadius: BORDER_RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dismissBtnText: {
    color: '#ffffff',
    fontSize: fontScale(12),
    fontWeight: '700',
  },
});
export default SeatLayoutScreen;
