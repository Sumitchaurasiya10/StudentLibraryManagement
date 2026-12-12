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
import { useTheme } from '../context/ThemeContext';

/**
 * Lightweight StudyNest hero illustration rendered cleanly behind the Welcome Header:
 * soft mint ambient waves, subtle library building silhouette, trees, floating book,
 * and a focused student studying on a laptop with stacked books.
 */
export const DashboardHeroScene: React.FC = () => {
  const { isDark } = useTheme();
  const { width } = useWindowDimensions();

  const waveBgTop = isDark ? '#15323A' : '#DDF4EF';
  const waveBgMid = isDark ? '#122A31' : '#EBF8F5';
  const bldgWall = isDark ? '#1D444E' : '#F4FCFA';
  const bldgStroke = isDark ? '#2E626E' : '#BBE2DA';
  const bldgAccent = isDark ? '#24525D' : '#D3EFE9';
  const treeFill = isDark ? '#1A4B4E' : '#A9DFD4';
  const treeDeep = isDark ? '#143D40' : '#85CEC0';
  const hoodieFill = isDark ? '#168B89' : '#18968D';
  const hoodieShade = isDark ? '#126466' : '#12736D';
  const laptopFill = isDark ? '#0D2126' : '#173A41';
  const skinFill = isDark ? '#F0C7A8' : '#FAD5B8';
  const hairFill = isDark ? '#0E1F24' : '#1C3138';

  return (
    <View style={styles.container} pointerEvents="none">
      <Svg
        width={width}
        height={240}
        viewBox="0 0 390 240"
        preserveAspectRatio="xMidYMid slice"
      >
        <Defs>
          <LinearGradient id="heroWaveGrad" x1="0" y1="0" x2="390" y2="230" gradientUnits="userSpaceOnUse">
            <Stop offset="0%" stopColor={waveBgTop} stopOpacity={isDark ? 0.95 : 1} />
            <Stop offset="68%" stopColor={waveBgMid} stopOpacity={isDark ? 0.65 : 0.92} />
            <Stop offset="100%" stopColor={isDark ? '#101F25' : '#F4F8F5'} stopOpacity={0} />
          </LinearGradient>
        </Defs>

        {/* Soft Top Diagonal Mint Waves */}
        <Path
          d="M0 0 H390 V190 C315 215 225 182 140 202 C65 220 22 206 0 194 Z"
          fill="url(#heroWaveGrad)"
        />
        <Path
          d="M0 112 C95 72 200 135 305 92 C345 76 372 80 390 88"
          fill="none"
          stroke={isDark ? '#53D6D0' : '#8EDFD4'}
          strokeOpacity={isDark ? 0.14 : 0.5}
          strokeWidth="2"
        />

        {/* Soft Background Trees */}
        <G opacity={isDark ? 0.55 : 0.72}>
          <Circle cx="36" cy="186" r="16" fill={treeFill} />
          <Circle cx="54" cy="192" r="13" fill={treeDeep} />
          <Rect x="34" y="196" width="4" height="18" rx="2" fill={bldgStroke} />
          <Circle cx="236" cy="182" r="15" fill={treeFill} />
          <Circle cx="250" cy="190" r="12" fill={treeDeep} />
          <Circle cx="372" cy="176" r="18" fill={treeFill} />
        </G>

        {/* Modern Library Building Silhouette */}
        <G transform="translate(88, 134)" opacity={isDark ? 0.62 : 0.88}>
          <Rect x="0" y="18" width="136" height="58" rx="6" fill={bldgWall} stroke={bldgStroke} strokeWidth="1.4" />
          <Rect x="22" y="4" width="92" height="18" rx="4" fill={bldgAccent} stroke={bldgStroke} strokeWidth="1.3" />
          {/* Columns */}
          <Rect x="32" y="24" width="6" height="44" rx="2" fill={bldgAccent} />
          <Rect x="50" y="24" width="6" height="44" rx="2" fill={bldgAccent} />
          <Rect x="80" y="24" width="6" height="44" rx="2" fill={bldgAccent} />
          <Rect x="98" y="24" width="6" height="44" rx="2" fill={bldgAccent} />
          {/* Windows */}
          <Rect x="8" y="26" width="14" height="12" rx="2" fill={bldgAccent} />
          <Rect x="8" y="44" width="14" height="12" rx="2" fill={bldgAccent} />
          <Rect x="114" y="26" width="14" height="12" rx="2" fill={bldgAccent} />
          <Rect x="114" y="44" width="14" height="12" rx="2" fill={bldgAccent} />
          {/* Entrance */}
          <Rect x="60" y="40" width="16" height="36" rx="3" fill={isDark ? '#133138' : '#7ECBC0'} />
        </G>

        {/* Floating Open Book */}
        <G transform="translate(232, 92) rotate(-10)" opacity={0.9}>
          <Path
            d="M0 6 C8 2 15 4 20 8 V24 C15 20 8 19 0 22 Z"
            fill={isDark ? '#1D444E' : '#FFFFFF'}
            stroke={isDark ? '#53D6D0' : '#58C7BB'}
            strokeWidth="1.4"
          />
          <Path
            d="M40 6 C32 2 25 4 20 8 V24 C25 20 32 19 40 22 Z"
            fill={isDark ? '#24525D' : '#E7F8F5'}
            stroke={isDark ? '#53D6D0' : '#58C7BB'}
            strokeWidth="1.4"
          />
        </G>

        {/* Studying Student + Laptop + Stacked Books on Right */}
        <G transform="translate(254, 108)">
          {/* Hair + Head */}
          <Circle cx="52" cy="24" r="14" fill={skinFill} />
          <Path
            d="M38 22 C38 11 49 6 60 11 C67 14 68 23 64 27 C61 20 56 17 48 18 C43 19 40 22 38 22 Z"
            fill={hairFill}
          />
          <Circle cx="47" cy="24" r="1.4" fill={hairFill} />
          <Circle cx="56" cy="24" r="1.4" fill={hairFill} />
          <Path d="M49 29 Q52 32 55 29" stroke="#B6765C" strokeWidth="1.4" strokeLinecap="round" fill="none" />

          {/* Hoodie Torso */}
          <Path
            d="M28 74 C28 50 40 42 54 42 C68 42 78 52 80 74 Z"
            fill={hoodieFill}
          />
          <Path
            d="M42 44 C47 50 57 50 62 44"
            fill="none"
            stroke={hoodieShade}
            strokeWidth="3"
            strokeLinecap="round"
          />
          {/* Arm & Hand on Laptop */}
          <Path
            d="M66 56 L78 72 L56 76"
            fill="none"
            stroke={hoodieShade}
            strokeWidth="8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Laptop */}
          <Path d="M0 54 L36 54 L44 82 L8 82 Z" fill={laptopFill} />
          <Circle cx="22" cy="68" r="3" fill="#53D6D0" opacity={0.85} />
          <Rect x="32" y="80" width="28" height="5" rx="2.5" fill={laptopFill} />

          {/* Stack of Books */}
          <G transform="translate(80, 62)">
            <Rect x="0" y="0" width="38" height="8" rx="2.5" fill="#7CD9CD" />
            <Rect x="2" y="8" width="38" height="8" rx="2.5" fill="#187F83" />
            <Rect x="0" y="16" width="40" height="8" rx="2.5" fill="#123D43" />
            <Line x1="6" y1="4" x2="30" y2="4" stroke="#FFFFFF" strokeOpacity={0.5} strokeWidth="1.2" />
            <Line x1="8" y1="12" x2="32" y2="12" stroke="#FFFFFF" strokeOpacity={0.45} strokeWidth="1.2" />
          </G>
        </G>
      </Svg>
    </View>
  );
};

interface WorkspaceCardBackdropProps {
  isLive: boolean;
}

/**
 * Rich curved emerald-teal wave pattern rendered inside the Hero Workspace Seat card.
 */
export const WorkspaceCardBackdrop: React.FC<WorkspaceCardBackdropProps> = ({ isLive }) => {
  const { isDark } = useTheme();

  if (!isLive && !isDark) {
    return (
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <Svg width="100%" height="100%" viewBox="0 0 360 180" preserveAspectRatio="none">
          <Defs>
            <LinearGradient id="seatLightGrad" x1="0" y1="0" x2="360" y2="180" gradientUnits="userSpaceOnUse">
              <Stop offset="0%" stopColor="#FFFFFF" />
              <Stop offset="100%" stopColor="#EDF8F5" />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="360" height="180" fill="url(#seatLightGrad)" />
          <Path
            d="M190 0 C235 45 275 30 360 64 V0 Z"
            fill="#D8F0EC"
            fillOpacity={0.55}
          />
          <Path
            d="M220 180 C265 135 305 150 360 112 V180 Z"
            fill="#C7EAE3"
            fillOpacity={0.45}
          />
        </Svg>
      </View>
    );
  }

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg width="100%" height="100%" viewBox="0 0 360 180" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id="heroCardGrad" x1="0" y1="0" x2="360" y2="180" gradientUnits="userSpaceOnUse">
            <Stop offset="0%" stopColor="#0E4246" />
            <Stop offset="55%" stopColor="#126163" />
            <Stop offset="100%" stopColor="#188C88" />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="360" height="180" fill="url(#heroCardGrad)" />
        <Path
          d="M170 0 C225 65 290 28 360 86 V0 Z"
          fill="#26A69D"
          fillOpacity={0.34}
        />
        <Path
          d="M0 132 C85 95 165 152 255 114 C305 92 338 98 360 108 V180 H0 Z"
          fill="#0B3538"
          fillOpacity={0.42}
        />
      </Svg>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 240,
    overflow: 'hidden',
  },
  accountBgWrap: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    overflow: 'hidden',
  },
});

/**
 * Bookshelf & stacked-books mint illustration for the My Account top header banner,
 * matching the soft StudyNest mint-green library aesthetic in Light and Dark modes.
 */
export const AccountMenuBackdrop: React.FC = () => {
  const { isDark } = useTheme();
  const { width } = useWindowDimensions();

  const bannerBg = isDark ? '#142E35' : '#DEF2EE';
  const shelfFrame = isDark ? '#24525D' : '#BCE3DB';
  const shelfInner = isDark ? '#193B44' : '#CBEAE3';
  const bookA = isDark ? '#2A6B72' : '#9FD8CE';
  const bookB = isDark ? '#1D5258' : '#7BC6BA';
  const bookC = isDark ? '#389795' : '#65B5A9';

  return (
    <View style={styles.accountBgWrap} pointerEvents="none">
      <Svg width={width} height={190} viewBox="0 0 390 190" preserveAspectRatio="xMaxYMax slice">
        <Rect x="0" y="0" width="390" height="190" fill={bannerBg} />
        {/* Soft Arc Halo behind Bookshelf */}
        <Circle
          cx="345"
          cy="145"
          r="98"
          fill={isDark ? '#1A3E47' : '#D0ECE6'}
          fillOpacity={0.75}
        />

        {/* Subtle Library Bookshelf on Top Right */}
        <G transform="translate(274, 38)" opacity={isDark ? 0.55 : 0.72}>
          <Rect x="0" y="0" width="112" height="152" rx="4" fill={shelfInner} stroke={shelfFrame} strokeWidth="2" />
          {/* Shelf dividers */}
          <Rect x="4" y="42" width="104" height="5" fill={shelfFrame} />
          <Rect x="4" y="88" width="104" height="5" fill={shelfFrame} />
          <Rect x="4" y="132" width="104" height="5" fill={shelfFrame} />

          {/* Row 1 books */}
          <Rect x="10" y="10" width="10" height="32" rx="1.5" fill={bookA} />
          <Rect x="22" y="14" width="12" height="28" rx="1.5" fill={bookB} />
          <Rect x="36" y="8" width="11" height="34" rx="1.5" fill={bookC} />
          <Rect x="50" y="16" width="10" height="26" rx="1.5" fill={bookA} />
          <Rect x="64" y="11" width="13" height="31" rx="1.5" fill={bookB} />
          <Rect x="80" y="13" width="11" height="29" rx="1.5" fill={bookC} />

          {/* Row 2 books */}
          <Rect x="12" y="54" width="12" height="34" rx="1.5" fill={bookB} />
          <Rect x="26" y="60" width="10" height="28" rx="1.5" fill={bookC} />
          <Rect x="39" y="56" width="13" height="32" rx="1.5" fill={bookA} />
          <Rect x="56" y="52" width="11" height="36" rx="1.5" fill={bookB} />
          <Rect x="72" y="58" width="12" height="30" rx="1.5" fill={bookC} />

          {/* Row 3 books */}
          <Rect x="14" y="100" width="11" height="32" rx="1.5" fill={bookC} />
          <Rect x="28" y="96" width="12" height="36" rx="1.5" fill={bookA} />
          <Rect x="43" y="102" width="10" height="30" rx="1.5" fill={bookB} />
          <Rect x="56" y="98" width="12" height="34" rx="1.5" fill={bookC} />
          <Rect x="72" y="103" width="11" height="29" rx="1.5" fill={bookA} />
        </G>

        {/* Stacked Books resting on Bottom-Right Edge of Banner */}
        <G transform="translate(232, 152)" opacity={isDark ? 0.8 : 0.92}>
          <Rect x="4" y="0" width="76" height="11" rx="3" fill={isDark ? '#2B7D7D' : '#85CFC2'} />
          <Rect x="0" y="11" width="84" height="12" rx="3" fill={isDark ? '#1B5E63' : '#4EA99D'} />
          <Rect x="2" y="23" width="86" height="14" rx="3" fill={isDark ? '#124247' : '#266E6B'} />
          <Line x1="12" y1="5.5" x2="66" y2="5.5" stroke="#FFFFFF" strokeOpacity={0.5} strokeWidth="1.3" />
          <Line x1="10" y1="17" x2="72" y2="17" stroke="#FFFFFF" strokeOpacity={0.45} strokeWidth="1.3" />
          <Line x1="12" y1="30" x2="76" y2="30" stroke="#FFFFFF" strokeOpacity={0.4} strokeWidth="1.3" />
        </G>
      </Svg>
    </View>
  );
};
