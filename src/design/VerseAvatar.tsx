import React from 'react';
import { View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg';

interface VerseAvatarProps {
  size?: number;
  accessibilityLabel?: string;
}

/**
 * Verse AI companion avatar — smiling sunrise peach-to-marigold orb
 * crowned with botanical teal sprout leaves.
 * Crisp pure vector replica of the Figma master avatar component.
 */
export const VerseAvatar = React.memo(function VerseAvatar({
  size = 40,
  accessibilityLabel = 'Verse AI avatar',
}: VerseAvatarProps) {
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
      style={{ width: size, height: size }}
    >
      <Svg width={size} height={size} viewBox="0 0 120 120" fill="none">
      <Defs>
        <LinearGradient id="verseOrbGrad" x1="18" y1="30" x2="102" y2="112" gradientUnits="userSpaceOnUse">
          <Stop offset="0%" stopColor="#FFAB91" />
          <Stop offset="48%" stopColor="#FF9E6D" />
          <Stop offset="100%" stopColor="#F5B73B" />
        </LinearGradient>
        <LinearGradient id="verseLeafLeft" x1="46" y1="10" x2="60" y2="28" gradientUnits="userSpaceOnUse">
          <Stop offset="0%" stopColor="#0F766E" />
          <Stop offset="100%" stopColor="#0D9488" />
        </LinearGradient>
        <LinearGradient id="verseLeafRight" x1="60" y1="10" x2="75" y2="28" gradientUnits="userSpaceOnUse">
          <Stop offset="0%" stopColor="#14B8A6" />
          <Stop offset="100%" stopColor="#2DD4BF" />
        </LinearGradient>
      </Defs>

      {/* Botanical teal sprout leaves */}
      <Path
        d="M59.5 27.5C59.5 18 53.5 11.5 46.5 11.5C46.5 20.5 51.5 27.5 59.5 27.5Z"
        fill="url(#verseLeafLeft)"
      />
      <Path
        d="M60.5 27.5C60.5 18 66.5 11.5 73.5 11.5C73.5 20.5 68.5 27.5 60.5 27.5Z"
        fill="url(#verseLeafRight)"
      />

      {/* Warm sunlit companion orb */}
      <Circle cx="60" cy="71" r="41" fill="url(#verseOrbGrad)" />

      {/* Soft morning highlight arc */}
      <Path
        d="M32 61C34.5 49 43 40.5 54 38"
        stroke="#FFF3E0"
        strokeWidth="5.5"
        strokeLinecap="round"
        strokeOpacity="0.72"
      />

      {/* Peaceful smiling crescent eyes */}
      <Path
        d="M38 71.5C41.2 76.2 48.2 76.2 51.4 71.5"
        stroke="#3D2B1F"
        strokeWidth="4.6"
        strokeLinecap="round"
      />
      <Path
        d="M68.6 71.5C71.8 76.2 78.8 76.2 82 71.5"
        stroke="#3D2B1F"
        strokeWidth="4.6"
        strokeLinecap="round"
      />

      {/* Calm warm smile */}
      <Path
        d="M53.5 85.2C56.8 89.2 63.2 89.2 66.5 85.2"
        stroke="#3D2B1F"
        strokeWidth="4.2"
        strokeLinecap="round"
      />
      </Svg>
    </View>
  );
});
