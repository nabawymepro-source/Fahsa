import Svg, { Circle, Path } from 'react-native-svg';

export type IconName =
  | 'search' | 'flask' | 'scan' | 'box' | 'camera' | 'image' | 'home' | 'star' | 'pin' | 'clock' | 'phone'
  | 'map' | 'share' | 'gift' | 'check' | 'plus' | 'chevron' | 'bolt' | 'tag' | 'rx' | 'sort'
  | 'bell' | 'doc' | 'arrow' | 'send' | 'calendar' | 'lock' | 'drop' | 'sun' | 'pencil' | 'nav' | 'close' | 'chevronDown' | 'user' | 'trash';

/** Line icons on a 24 grid, one stroke weight everywhere. `star` is filled. */
export function Icon({ name, size = 20, color, strokeWidth = 2 }: { name: IconName; size?: number; color: string; strokeWidth?: number }) {
  const p = { stroke: color, strokeWidth, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none' };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {name === 'user' && (
        <>
          <Circle cx={12} cy={8} r={4} {...p} />
          <Path d="M4.5 20.5c1.4-3.6 4.2-5.5 7.5-5.5s6.1 1.9 7.5 5.5" {...p} />
        </>
      )}
      {name === 'trash' && <Path d="M4 7h16M10 11v6M14 11v6M6 7l1 12.2A2 2 0 0 0 9 21h6a2 2 0 0 0 2-1.8L18 7M9 7V4.5A1.5 1.5 0 0 1 10.5 3h3A1.5 1.5 0 0 1 15 4.5V7" {...p} />}
      {name === 'search' && (
        <>
          <Circle cx={11} cy={11} r={6} {...p} />
          <Path d="m20 20-4.2-4.2" {...p} />
        </>
      )}
      {name === 'flask' && (
        <>
          <Path d="M9 3h6M10 3v6.5L4.9 18.1A2 2 0 0 0 6.6 21h10.8a2 2 0 0 0 1.7-2.9L14 9.5V3" {...p} />
          <Path d="M7.2 15h9.6" {...p} />
        </>
      )}
      {name === 'scan' && (
        <>
          <Path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2" {...p} />
          <Circle cx={12} cy={12} r={3.5} {...p} />
        </>
      )}
      {name === 'box' && (
        <>
          <Path d="M21 8 12 3 3 8v8l9 5 9-5V8Z" {...p} />
          <Path d="m3 8 9 5 9-5M12 13v8" {...p} />
        </>
      )}
      {name === 'camera' && (
        <>
          <Path d="M4 8a2 2 0 0 1 2-2h2l1.5-2h5L16 6h2a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2Z" {...p} />
          <Circle cx={12} cy={13} r={3.5} {...p} />
        </>
      )}
      {name === 'image' && (
        <>
          <Path d="M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2Z" {...p} />
          <Circle cx={9} cy={9} r={1.6} {...p} />
          <Path d="m20 15-4.5-4.5L6 20" {...p} />
        </>
      )}
      {name === 'rx' && (
        <>
          <Path d="M7 3h7a3 3 0 0 1 0 6H7V3ZM7 9v12M11 9l8 12M19 13l-6 8" {...p} />
        </>
      )}
      {name === 'home' && (
        <>
          <Path d="M4 11 12 4l8 7" {...p} />
          <Path d="M6 9.5V20h12V9.5M10 20v-5h4v5" {...p} />
        </>
      )}
      {name === 'star' && <Path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9Z" fill={color} />}
      {name === 'pin' && (
        <>
          <Path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21Z" {...p} />
          <Circle cx={12} cy={9.5} r={2.5} {...p} />
        </>
      )}
      {name === 'clock' && (
        <>
          <Circle cx={12} cy={12} r={8.5} {...p} />
          <Path d="M12 7.5V12l3 2" {...p} />
        </>
      )}
      {name === 'phone' && <Path d="M5 4h3l2 5-2.5 1.5a11 11 0 0 0 6 6L15 14l5 2v3a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2Z" {...p} />}
      {name === 'map' && (
        <>
          <Path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2Z" {...p} />
          <Path d="M9 4v14M15 6v14" {...p} />
        </>
      )}
      {name === 'share' && (
        <>
          <Circle cx={18} cy={5} r={2.5} {...p} />
          <Circle cx={6} cy={12} r={2.5} {...p} />
          <Circle cx={18} cy={19} r={2.5} {...p} />
          <Path d="m8.2 13.3 7.6 4.4M15.8 6.3l-7.6 4.4" {...p} />
        </>
      )}
      {name === 'gift' && (
        <>
          <Path d="M4 11h16v9H4ZM3 7h18v4H3ZM12 7v13" {...p} />
          <Path d="M12 7S10.5 3 8.2 3.6 7.6 7 12 7Zm0 0s1.5-4 3.8-3.4S16.4 7 12 7Z" {...p} />
        </>
      )}
      {name === 'check' && <Path d="m5 12 5 5 9-10" {...p} />}
      {name === 'plus' && <Path d="M12 5v14M5 12h14" {...p} />}
      {name === 'chevron' && <Path d="m15 18-6-6 6-6" {...p} />}
      {name === 'bolt' && <Path d="M13 3 4.5 14H11l-1 7 8.5-11H12l1-7Z" {...p} />}
      {name === 'tag' && (
        <>
          <Path d="M3 12.2V4.5A1.5 1.5 0 0 1 4.5 3h7.7l8.8 8.8-9.2 9.2Z" {...p} />
          <Circle cx={8} cy={8} r={1.6} {...p} />
        </>
      )}
      {name === 'sort' && <Path d="M7 4v16M4 7l3-3 3 3M17 20V4M14 17l3 3 3-3" {...p} />}
      {name === 'bell' && (
        <>
          <Path d="M6 16v-5a6 6 0 0 1 12 0v5l1.5 2h-15Z" {...p} />
          <Path d="M10 20.5a2 2 0 0 0 4 0" {...p} />
        </>
      )}
      {name === 'doc' && (
        <>
          <Path d="M7 3h7l5 5v13H7Z" {...p} />
          <Path d="M14 3v5h5M10 13h6M10 17h4" {...p} />
        </>
      )}
      {name === 'arrow' && <Path d="M19 12H5M11 6l-6 6 6 6" {...p} />}
      {name === 'send' && <Path d="M21 3 3 10.5l7 3 3 7Z" {...p} />}
      {name === 'calendar' && (
        <>
          <Path d="M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z" {...p} />
          <Path d="M3 10h18M8 3v4M16 3v4" {...p} />
        </>
      )}
      {name === 'lock' && (
        <>
          <Path d="M7 11h10a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-6a2 2 0 0 1 2-2Z" {...p} />
          <Path d="M8 11V8a4 4 0 0 1 8 0v3" {...p} />
        </>
      )}
      {name === 'drop' && <Path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11Z" {...p} />}
      {name === 'sun' && (
        <>
          <Circle cx={12} cy={12} r={4} {...p} />
          <Path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" {...p} />
        </>
      )}
      {name === 'pencil' && <Path d="M4 20h4L19 9l-4-4L4 16ZM13.5 6.5l4 4" {...p} />}
      {name === 'nav' && <Path d="M3 11 21 3l-8 18-2-8Z" {...p} />}
      {name === 'close' && <Path d="M6 6l12 12M18 6 6 18" {...p} />}
      {name === 'chevronDown' && <Path d="m6 9 6 6 6-6" {...p} />}
    </Svg>
  );
}
