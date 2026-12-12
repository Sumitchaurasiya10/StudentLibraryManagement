import React from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Svg, {
  Circle,
  Defs,
  G,
  Line,
  LinearGradient,
  Path,
  Rect,
  Stop,
} from 'react-native-svg';
import { useTheme } from '../../context/ThemeContext';
import { BORDER_RADIUS } from '../../constants/theme';

/**
 * Full-bleed decorative background layer with soft mint-green waves,
 * subtle turquoise accents, and floating open-book vectors.
 * Positioned safely behind content so it never covers form inputs.
 */
export const StudentLoginBackdrop: React.FC = () => {
  const { isDark } = useTheme();
  const { width, height } = useWindowDimensions();

  const waveTopMain = isDark ? '#142B32' : '#E2F3EF';
  const waveTopSoft = isDark ? '#193740' : '#CFECE6';
  const waveBottomMain = isDark ? '#142B32' : '#DFF1EC';
  const waveBottomSoft = isDark ? '#17333B' : '#CBE8E1';
  const bookFill = isDark ? '#1E414A' : '#FFFFFF';
  const bookStroke = isDark ? '#53D6D0' : '#168B89';

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {/* Top Mint Wave + Floating Open Books + Subtle Turquoise Circles */}
      <Svg
        width={width}
        height={Math.round(height * 0.42)}
        viewBox="0 0 400 280"
        preserveAspectRatio="none"
        style={styles.topLayer}
      >
        <Defs>
          <LinearGradient id="topMintGrad" x1="0" y1="0" x2="400" y2="260" gradientUnits="userSpaceOnUse">
            <Stop offset="0%" stopColor={waveTopSoft} stopOpacity={isDark ? 0.85 : 0.9} />
            <Stop offset="100%" stopColor={waveTopMain} stopOpacity={isDark ? 0.35 : 0.45} />
          </LinearGradient>
        </Defs>

        {/* Soft Decorative Waves */}
        <Path
          d="M0 0 H400 V155 C325 198 220 120 130 165 C65 198 25 180 0 162 Z"
          fill="url(#topMintGrad)"
        />
        <Path
          d="M0 132 C88 175 185 102 280 140 C335 162 374 148 400 130"
          fill="none"
          stroke={isDark ? '#53D6D0' : '#55D0C6'}
          strokeOpacity={isDark ? 0.16 : 0.38}
          strokeWidth="2"
        />

        {/* Subtle Turquoise Decorative Halos & Dots */}
        <Circle cx="348" cy="48" r="34" fill="#55D0C6" fillOpacity={isDark ? 0.08 : 0.16} />
        <Circle cx="46" cy="96" r="22" fill="#168B89" fillOpacity={isDark ? 0.12 : 0.12} />
        <Circle cx="322" cy="112" r="5" fill="#55D0C6" fillOpacity={isDark ? 0.25 : 0.45} />
        <Circle cx="86" cy="54" r="4" fill="#168B89" fillOpacity={isDark ? 0.3 : 0.35} />

        {/* Floating Open Book (Upper-Left Accent) */}
        <G transform="translate(22, 58) rotate(-11)" opacity={isDark ? 0.55 : 0.78}>
          <Path
            d="M2 8 C11 5 20 7 26 12 V30 C20 26 11 25 2 27 Z"
            fill={bookFill}
            stroke={bookStroke}
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <Path
            d="M50 8 C41 5 32 7 26 12 V30 C32 26 41 25 50 27 Z"
            fill={bookFill}
            stroke={bookStroke}
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <Line x1="8" y1="14" x2="20" y2="16" stroke={bookStroke} strokeWidth="1.1" strokeOpacity={0.6} />
          <Line x1="32" y1="16" x2="44" y2="14" stroke={bookStroke} strokeWidth="1.1" strokeOpacity={0.6} />
        </G>

        {/* Floating Open Book (Upper-Right Accent) */}
        <G transform="translate(322, 68) rotate(12)" opacity={isDark ? 0.5 : 0.72}>
          <Path
            d="M2 7 C10 4 18 6 23 11 V26 C18 22 10 21 2 23 Z"
            fill={bookFill}
            stroke={bookStroke}
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <Path
            d="M44 7 C36 4 28 6 23 11 V26 C28 22 36 21 44 23 Z"
            fill={bookFill}
            stroke={bookStroke}
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
        </G>
      </Svg>

      {/* Bottom Mint-Green Waves + Subtle Turquoise Flourish */}
      <Svg
        width={width}
        height={Math.round(height * 0.24)}
        viewBox="0 0 400 180"
        preserveAspectRatio="none"
        style={styles.bottomLayer}
      >
        <Path
          d="M0 95 C95 45 215 135 320 78 C355 58 380 62 400 72 V180 H0 Z"
          fill={waveBottomMain}
          fillOpacity={isDark ? 0.65 : 0.75}
        />
        <Path
          d="M0 128 C110 88 230 164 400 105 V180 H0 Z"
          fill={waveBottomSoft}
          fillOpacity={isDark ? 0.55 : 0.68}
        />
        <Circle cx="52" cy="138" r="16" fill="#55D0C6" fillOpacity={isDark ? 0.12 : 0.24} />
        <Circle cx="352" cy="126" r="24" fill="#168B89" fillOpacity={isDark ? 0.12 : 0.14} />
      </Svg>
    </View>
  );
};

/**
 * Balanced StudyNest library architectural + reading student hero scene
 * placed cleanly above the login card without obscuring inputs.
 */
export const StudentLibraryHeroScene: React.FC = () => {
  const { isDark } = useTheme();
  const { height } = useWindowDimensions();

  // Responsive height for compact vs tall Android screens
  const sceneHeight = height < 700 ? 88 : height < 790 ? 104 : 118;

  const cardBg = isDark ? '#152B32' : '#E9F6F3';
  const cardBorder = isDark ? '#27464F' : '#CBE6E0';
  const deepTeal = isDark ? '#7CE7DF' : '#124F52';
  const midTeal = isDark ? '#53D6D0' : '#168B89';
  const softMint = isDark ? '#204049' : '#D5F0EA';
  const paper = isDark ? '#193138' : '#FFFFFF';
  const shelfWood = isDark ? '#2C545E' : '#B7DFD6';
  const amberAccent = isDark ? '#E5B16A' : '#D98A3C';
  const deskSurface = isDark ? '#264D56' : '#BEE3DA';

  return (
    <View style={[styles.heroBox, { backgroundColor: cardBg, borderColor: cardBorder }]}>
      <Svg width="100%" height={sceneHeight} viewBox="0 0 360 118" fill="none">
        {/* Soft Architectural Window Glow */}
        <Circle cx="182" cy="54" r="52" fill="#55D0C6" fillOpacity={isDark ? 0.1 : 0.22} />

        {/* 1. Modern Library Building Silhouette (Left-Center) */}
        <G transform="translate(14, 16)">
          {/* Pediment & Roof */}
          <Path d="M46 4 L86 24 H6 L46 4 Z" fill={softMint} stroke={midTeal} strokeWidth="1.6" strokeLinejoin="round" />
          <Rect x="10" y="24" width="72" height="6" rx="2" fill={midTeal} fillOpacity={0.85} />
          {/* Main Building Facade & Glass Arches */}
          <Rect x="12" y="30" width="68" height="54" rx="3" fill={paper} stroke={midTeal} strokeWidth="1.4" />
          {/* Columns */}
          <Rect x="18" y="32" width="5" height="50" rx="1.5" fill={softMint} />
          <Rect x="43" y="32" width="6" height="50" rx="1.5" fill={softMint} />
          <Rect x="69" y="32" width="5" height="50" rx="1.5" fill={softMint} />
          {/* Arched Library Windows */}
          <Path d="M27 56 V44 C27 39 39 39 39 44 V56 Z" fill={softMint} stroke={midTeal} strokeWidth="1.2" />
          <Path d="M53 56 V44 C53 39 65 39 65 44 V56 Z" fill={softMint} stroke={midTeal} strokeWidth="1.2" />
          {/* Entrance Arch */}
          <Path d="M39 84 V66 C39 61 53 61 53 66 V84 Z" fill={midTeal} fillOpacity={0.28} stroke={deepTeal} strokeWidth="1.3" />
          {/* Base Steps */}
          <Rect x="4" y="84" width="84" height="5" rx="2" fill={deskSurface} />
        </G>

        {/* 2. Bookshelves Filled with Books (Center Background) */}
        <G transform="translate(114, 22)">
          <Rect x="0" y="0" width="76" height="72" rx="6" fill={paper} stroke={midTeal} strokeWidth="1.4" />
          {/* Shelf Dividers */}
          <Rect x="4" y="23" width="68" height="3.5" rx="1.5" fill={shelfWood} />
          <Rect x="4" y="47" width="68" height="3.5" rx="1.5" fill={shelfWood} />

          {/* Top Shelf Books */}
          <Rect x="9" y="8" width="7" height="15" rx="1.5" fill={midTeal} />
          <Rect x="18" y="10" width="6" height="13" rx="1.5" fill="#55D0C6" />
          <Rect x="26" y="7" width="8" height="16" rx="1.5" fill={deepTeal} />
          <Rect x="36" y="11" width="6" height="12" rx="1.5" fill={amberAccent} />
          <Rect x="46" y="9" width="7" height="14" rx="1.5" fill={midTeal} />
          <Path d="M56 10 L62 8 L66 23 L60 23 Z" fill="#55D0C6" />

          {/* Middle Shelf Books */}
          <Rect x="9" y="31" width="8" height="16" rx="1.5" fill={amberAccent} />
          <Rect x="19" y="34" width="6" height="13" rx="1.5" fill={deepTeal} />
          <Rect x="27" y="30" width="7" height="17" rx="1.5" fill="#55D0C6" />
          <Rect x="38" y="33" width="8" height="14" rx="1.5" fill={midTeal} />
          <Rect x="48" y="31" width="7" height="16" rx="1.5" fill={deepTeal} />
          <Rect x="57" y="35" width="9" height="12" rx="1.5" fill="#55D0C6" />

          {/* Bottom Shelf Books */}
          <Rect x="10" y="54" width="7" height="15" rx="1.5" fill={midTeal} />
          <Rect x="19" y="56" width="8" height="13" rx="1.5" fill="#55D0C6" />
          <Rect x="31" y="53" width="6" height="16" rx="1.5" fill={amberAccent} />
          <Rect x="40" y="55" width="8" height="14" rx="1.5" fill={deepTeal} />
        </G>

        {/* 3. Student Sitting & Studying at Desk + Stack of Books (Right) */}
        <G transform="translate(204, 18)">
          {/* Study Desk Lamp */}
          <Path d="M18 70 V42 L29 33" stroke={deepTeal} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          <Path d="M25 29 L39 34 L31 40 Z" fill={midTeal} />
          <Path d="M29 39 L20 56 H40 Z" fill="#55D0C6" fillOpacity={isDark ? 0.12 : 0.2} />

          {/* Seated Student Studying */}
          {/* Chair */}
          <Path d="M84 48 V72 M84 72 H62 M76 72 V84" stroke={deepTeal} strokeWidth="2.4" strokeLinecap="round" />
          {/* Student Torso & Arms leaning slightly toward open book */}
          <Path
            d="M57 52 C59 40 73 39 76 51 L78 68 H54 Z"
            fill={midTeal}
          />
          <Path d="M58 50 L44 64 H54" stroke={deepTeal} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
          {/* Student Head */}
          <Circle cx="65" cy="30" r="8.5" fill={isDark ? '#D5E9E5' : '#F3D2B8'} />
          <Path d="M57 29 C57 22 68 19 73 25 C71 23 63 24 58 29 Z" fill={deepTeal} />

          {/* Open Book on Desk */}
          <Path d="M31 64 C37 62 43 63 47 66 V71 C43 69 37 69 31 70 Z" fill={paper} stroke={midTeal} strokeWidth="1.2" />
          <Path d="M63 64 C57 62 51 63 47 66 V71 C51 69 57 69 63 70 Z" fill={paper} stroke={midTeal} strokeWidth="1.2" />

          {/* Stack of Books on Right End of Desk */}
          <Rect x="94" y="63" width="32" height="6.5" rx="2" fill={deepTeal} />
          <Rect x="97" y="56" width="27" height="6.5" rx="2" fill={midTeal} />
          <Rect x="95" y="49" width="29" height="6.5" rx="2" fill={amberAccent} />
          <Rect x="99" y="42.5" width="22" height="6" rx="2" fill="#55D0C6" />

          {/* Desk Surface & Legs */}
          <Rect x="8" y="70" width="128" height="6" rx="3" fill={deskSurface} stroke={midTeal} strokeWidth="1" />
          <Line x1="18" y1="76" x2="18" y2="87" stroke={deepTeal} strokeWidth="2.4" strokeLinecap="round" />
          <Line x1="126" y1="76" x2="126" y2="87" stroke={deepTeal} strokeWidth="2.4" strokeLinecap="round" />
        </G>

        {/* Ground Baseline */}
        <Line
          x1="16"
          y1="106"
          x2="344"
          y2="106"
          stroke={midTeal}
          strokeOpacity={0.28}
          strokeWidth="2"
          strokeLinecap="round"
        />
      </Svg>
    </View>
  );
};

const styles = StyleSheet.create({
  topLayer: {
    position: 'absolute',
    top: 0,
    left: 0,
  },
  bottomLayer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
  },
  heroBox: {
    width: '100%',
    borderRadius: BORDER_RADIUS.xl,
    borderWidth: 1,
    paddingHorizontal: 6,
    paddingVertical: 4,
    overflow: 'hidden',
  },
});
