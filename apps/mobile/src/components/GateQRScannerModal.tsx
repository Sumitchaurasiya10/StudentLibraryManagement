import React, { useCallback, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { CheckCircle2, Info, X, XCircle } from 'lucide-react-native';
import { apiClient } from '../api/client';
import { BORDER_RADIUS, SPACING } from '../constants/theme';
import { useTheme } from '../context/ThemeContext';
import { fontScale, moderateScale } from '../utils/layout';

export interface GateQRVerificationResult {
  success: boolean;
  action?: 'CHECK_IN' | 'CHECK_OUT' | string;
  message?: string;
  branchName?: string;
  checkInTime?: string;
  checkOutTime?: string;
  serverTime?: string;
  durationSeconds?: number;
  durationFormatted?: string;
  seatNumber?: string;
  session?: {
    id: string;
    check_in_time: string;
    check_out_time?: string | null;
    status: string;
  };
  [key: string]: unknown;
}

export const useGateQRScanner = () => {
  const [permission, requestPermission] = useCameraPermissions();
  const [scannerVisible, setScannerVisible] = useState(false);

  const openScanner = useCallback(async () => {
    if (!permission?.granted) {
      const status = await requestPermission();
      if (!status.granted) {
        Alert.alert(
          'Camera Permission Needed',
          'Please allow camera access to scan library gate QR codes.'
        );
        return;
      }
    }
    setScannerVisible(true);
  }, [permission?.granted, requestPermission]);

  const closeScanner = useCallback(() => {
    setScannerVisible(false);
  }, []);

  return {
    scannerVisible,
    openScanner,
    closeScanner,
  };
};

interface GateQRScannerModalProps {
  visible: boolean;
  onClose: () => void;
  onSuccess?: (result: GateQRVerificationResult) => void;
}

export const GateQRScannerModal: React.FC<GateQRScannerModalProps> = ({
  visible,
  onClose,
  onSuccess,
}) => {
  const { themeColors } = useTheme();
  const scanningLockRef = useRef(false);

  const [verifying, setVerifying] = useState(false);
  const [feedbackVisible, setFeedbackVisible] = useState(false);
  const [feedbackSuccess, setFeedbackSuccess] = useState(true);
  const [feedbackTitle, setFeedbackTitle] = useState('Gate Pass Verified');
  const [feedbackMsg, setFeedbackMsg] = useState('');
  const [scannedDetails, setScannedDetails] = useState<GateQRVerificationResult | null>(null);

  const handleCloseScanner = useCallback(() => {
    if (verifying) return;
    scanningLockRef.current = false;
    onClose();
  }, [onClose, verifying]);

  const handleBarcodeScanned = useCallback(
    async ({ data }: { data: string }) => {
      if (scanningLockRef.current || verifying) return;
      scanningLockRef.current = true;
      setVerifying(true);

      try {
        const response = await apiClient.post<GateQRVerificationResult>(
          '/attendance/verify-gate-qr',
          { qrData: data }
        );

        onClose();
        if (response.data?.success) {
          setFeedbackSuccess(true);
          setFeedbackTitle(
            response.data.action === 'CHECK_OUT' ? 'Checked Out Successfully' : 'Check-In Recorded'
          );
          setFeedbackMsg(response.data.message || 'Gate pass verified successfully.');
          setScannedDetails(response.data);
          onSuccess?.(response.data);
        } else {
          setFeedbackSuccess(false);
          setFeedbackTitle('Access Denied');
          setFeedbackMsg(response.data?.message || 'Verification failed. Access Denied.');
          setScannedDetails(null);
        }
      } catch (err: unknown) {
        onClose();
        const apiErr = err as {
          response?: { data?: { message?: string } };
          message?: string;
        };
        setFeedbackSuccess(false);
        setFeedbackTitle('Verification Failed');
        setFeedbackMsg(
          apiErr?.response?.data?.message ||
            'Unable to verify gate QR right now. Check your connection and try again.'
        );
        setScannedDetails(null);
      } finally {
        setVerifying(false);
        scanningLockRef.current = false;
        setFeedbackVisible(true);
      }
    },
    [onClose, onSuccess, verifying]
  );

  const sessionTimestamp =
    scannedDetails?.checkOutTime ||
    scannedDetails?.checkInTime ||
    scannedDetails?.session?.check_out_time ||
    scannedDetails?.session?.check_in_time;

  return (
    <>
      <Modal
        visible={visible}
        animationType="slide"
        onRequestClose={handleCloseScanner}
      >
        <View style={styles.scannerModal}>
          <CameraView
            style={StyleSheet.absoluteFill}
            onBarcodeScanned={visible && !verifying ? handleBarcodeScanned : undefined}
            barcodeScannerSettings={{
              barcodeTypes: ['qr'],
            }}
          />

          <View style={styles.reticleOverlay}>
            <View style={styles.reticleFrame} />
            <Text style={styles.scannerPrompt}>Align Library Gate QR Code to Scan</Text>
          </View>

          {verifying ? (
            <View style={styles.verifyingBanner}>
              <ActivityIndicator size="small" color="#53D6D0" />
              <Text style={styles.verifyingText}>Verifying Gate Pass...</Text>
            </View>
          ) : null}

          <TouchableOpacity
            onPress={handleCloseScanner}
            style={styles.closeScannerBtn}
            accessibilityRole="button"
            accessibilityLabel="Close QR Scanner"
          >
            <X size={20} color="#ffffff" />
          </TouchableOpacity>
        </View>
      </Modal>

      <Modal
        visible={feedbackVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setFeedbackVisible(false)}
      >
        <View style={styles.overlayBg}>
          <View
            style={[
              styles.feedbackModal,
              { backgroundColor: themeColors.surface, borderColor: themeColors.border },
            ]}
          >
            {feedbackSuccess ? (
              <CheckCircle2 size={moderateScale(42)} color={themeColors.success} />
            ) : (
              <XCircle size={moderateScale(42)} color={themeColors.danger} />
            )}

            <Text style={[styles.feedbackTitle, { color: themeColors.text }]}>
              {feedbackTitle}
            </Text>
            <Text style={[styles.feedbackSubtitle, { color: themeColors.textSecondary }]}>
              {feedbackMsg}
            </Text>

            {scannedDetails ? (
              <View
                style={[
                  styles.detailsBox,
                  { backgroundColor: themeColors.surfaceLight, borderColor: themeColors.border },
                ]}
              >
                <View style={styles.detailsRow}>
                  <Info size={12} color={themeColors.textSecondary} />
                  <Text style={[styles.detailsText, { color: themeColors.text }]}>
                    {scannedDetails.action ||
                      scannedDetails.session?.status?.toUpperCase() ||
                      'SESSION'}
                  </Text>
                </View>
                {scannedDetails.seatNumber ? (
                  <Text style={[styles.detailsSubText, { color: themeColors.textSecondary }]}>
                    Seat: {scannedDetails.seatNumber}
                  </Text>
                ) : null}
                {scannedDetails.durationFormatted ? (
                  <Text style={[styles.detailsSubText, { color: themeColors.textSecondary }]}>
                    Duration: {scannedDetails.durationFormatted}
                  </Text>
                ) : null}
                {sessionTimestamp ? (
                  <Text style={[styles.detailsSubText, { color: themeColors.textSecondary }]}>
                    Time:{' '}
                    {new Date(sessionTimestamp).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </Text>
                ) : null}
              </View>
            ) : null}

            <TouchableOpacity
              onPress={() => setFeedbackVisible(false)}
              style={[
                styles.dismissBtn,
                { backgroundColor: feedbackSuccess ? themeColors.success : themeColors.danger },
              ]}
              activeOpacity={0.85}
            >
              <Text style={styles.dismissBtnText}>Done</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </>
  );
};

const styles = StyleSheet.create({
  scannerModal: {
    flex: 1,
    backgroundColor: '#000000',
    justifyContent: 'center',
    alignItems: 'center',
  },
  reticleOverlay: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.xl,
  },
  reticleFrame: {
    width: moderateScale(220),
    height: moderateScale(220),
    borderWidth: 2,
    borderColor: '#53D6D0',
    borderRadius: BORDER_RADIUS.xl,
    backgroundColor: 'rgba(83, 214, 208, 0.06)',
  },
  scannerPrompt: {
    color: '#ffffff',
    fontSize: fontScale(12),
    fontWeight: '600',
    backgroundColor: 'rgba(0,0,0,0.6)',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm,
    borderRadius: BORDER_RADIUS.round,
    overflow: 'hidden',
  },
  verifyingBanner: {
    position: 'absolute',
    bottom: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    backgroundColor: 'rgba(11, 27, 32, 0.88)',
    borderWidth: 1,
    borderColor: 'rgba(83, 214, 208, 0.35)',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm,
    borderRadius: BORDER_RADIUS.round,
  },
  verifyingText: {
    color: '#FFFFFF',
    fontSize: fontScale(12),
    fontWeight: '700',
  },
  closeScannerBtn: {
    position: 'absolute',
    top: 48,
    right: 24,
    padding: SPACING.sm,
    backgroundColor: 'rgba(0,0,0,0.65)',
    borderRadius: BORDER_RADIUS.round,
  },
  overlayBg: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: SPACING.xl,
  },
  feedbackModal: {
    width: '100%',
    borderRadius: BORDER_RADIUS.xxl,
    borderWidth: 1,
    padding: SPACING.xxl,
    alignItems: 'center',
    gap: SPACING.md,
  },
  feedbackTitle: {
    fontSize: fontScale(18),
    fontWeight: '800',
    textAlign: 'center',
  },
  feedbackSubtitle: {
    fontSize: fontScale(12),
    textAlign: 'center',
    lineHeight: 18,
  },
  detailsBox: {
    width: '100%',
    padding: SPACING.md,
    borderRadius: BORDER_RADIUS.lg,
    borderWidth: 1,
    gap: 4,
    marginTop: 4,
  },
  detailsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  detailsText: {
    fontSize: fontScale(11),
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  detailsSubText: {
    fontSize: fontScale(11),
    fontWeight: '500',
  },
  dismissBtn: {
    width: '100%',
    paddingVertical: SPACING.md,
    borderRadius: BORDER_RADIUS.md,
    alignItems: 'center',
    marginTop: 4,
  },
  dismissBtnText: {
    color: '#FFFFFF',
    fontSize: fontScale(13),
    fontWeight: '800',
  },
});
