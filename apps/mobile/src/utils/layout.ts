import { Dimensions, PixelRatio, Platform } from 'react-native';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

// Standard screen dimensions based on iPhone 11/13 as base guideline
const BASE_WIDTH = 375;
const BASE_HEIGHT = 812;

export const widthScale = (size: number) => {
  return (SCREEN_WIDTH / BASE_WIDTH) * size;
};

export const heightScale = (size: number) => {
  return (SCREEN_HEIGHT / BASE_HEIGHT) * size;
};

export const moderateScale = (size: number, factor = 0.5) => {
  return size + (widthScale(size) - size) * factor;
};

export const fontScale = (size: number) => {
  const newSize = widthScale(size);
  if (Platform.OS === 'ios') {
    return Math.round(PixelRatio.roundToNearestPixel(newSize));
  } else {
    return Math.round(PixelRatio.roundToNearestPixel(newSize)) - 1;
  }
};

export const isTablet = () => {
  return Math.min(SCREEN_WIDTH, SCREEN_HEIGHT) >= 600;
};

export const isSmallPhone = () => {
  return SCREEN_WIDTH < 350;
};

export const layout = {
  window: {
    width: SCREEN_WIDTH,
    height: SCREEN_HEIGHT,
  },
  isTablet: isTablet(),
  isSmallPhone: isSmallPhone(),
  isIOS: Platform.OS === 'ios',
  isAndroid: Platform.OS === 'android',
};
