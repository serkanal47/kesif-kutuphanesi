import React from 'react';
import {
  Apple,
  ArchiveX,
  Brain,
  Car,
  Carrot,
  Dog,
  Lamp,
  Microscope,
  Music,
  Rocket,
  TreeDeciduous,
  Wand2,
} from 'lucide-react-native';
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';
import { CategoryId } from '../types';

interface CategoryIconProps {
  categoryId: CategoryId;
  size?: number;
  color?: string;
}

export const CategoryIcon: React.FC<CategoryIconProps> = React.memo(
  ({ categoryId, size = 24, color = '#FFFFFF' }) => {
    switch (categoryId) {
      case 'hayvanlar':
        return <Dog size={size} color={color} strokeWidth={2.2} />;
      case 'doga':
        return <TreeDeciduous size={size} color={color} strokeWidth={2.2} />;
      case 'meslekler':
        return (
          <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
            <Rect
              x="2"
              y="7"
              width="20"
              height="14"
              rx="2"
              ry="2"
              stroke={color}
              strokeWidth="2.3"
            />
            <Path
              d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"
              stroke={color}
              strokeWidth="2.3"
            />
          </Svg>
        );
      case 'duygular':
        return (
          <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
            <Circle cx="12" cy="12" r="10" stroke={color} strokeWidth="2.3" />
            <Path
              d="M8 14s1.5 2 4 2 4-2 4-2"
              stroke={color}
              strokeWidth="2.3"
              strokeLinecap="round"
            />
            <Line
              x1="9"
              y1="9"
              x2="9.01"
              y2="9"
              stroke={color}
              strokeWidth="2.8"
              strokeLinecap="round"
            />
            <Line
              x1="15"
              y1="9"
              x2="15.01"
              y2="9"
              stroke={color}
              strokeWidth="2.8"
              strokeLinecap="round"
            />
          </Svg>
        );
      case 'vucudumuz':
        return <Brain size={size} color={color} strokeWidth={2.2} />;
      case 'bilim_teknoloji':
        return <Microscope size={size} color={color} strokeWidth={2.2} />;
      case 'archaeology':
        return <ArchiveX size={size} color={color} strokeWidth={2.2} />;
      case 'legenderis':
        return <Wand2 size={size} color={color} strokeWidth={2.2} />;
      case 'yapilar':
        return (
          <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
            <Path d="M3 21h18" stroke={color} strokeWidth="2.3" strokeLinecap="round" />
            <Path
              d="M9 8h1M9 12h1M9 16h1M14 8h1M14 12h1M14 16h1"
              stroke={color}
              strokeWidth="2.3"
              strokeLinecap="round"
            />
            <Path
              d="M5 21V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16"
              stroke={color}
              strokeWidth="2.3"
            />
          </Svg>
        );
      case 'meyveler':
        return <Apple size={size} color={color} strokeWidth={2.2} />;
      case 'sebzeler':
        return <Carrot size={size} color={color} strokeWidth={2.2} />;
      case 'tarim_bitkiler':
        return (
          <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
            <Path
              d="M12 22V10M12 10a5 5 0 0 1 5-5h1M12 14a4 4 0 0 0-4-4H7M12 10c-3 0-6 2.5-6 6"
              stroke={color}
              strokeWidth="2.3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </Svg>
        );
      case 'sanat_kultur':
        return <Music size={size} color={color} strokeWidth={2.2} />;
      case 'spor':
        return (
          <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
            <Circle cx="12" cy="12" r="10" stroke={color} strokeWidth="2.3" />
            <Path
              d="M6.5 6.5C9.5 9.5 9.5 14.5 6.5 17.5M17.5 6.5C14.5 9.5 14.5 14.5 17.5 17.5M12 2v20M2 12h20"
              stroke={color}
              strokeWidth="1.9"
              strokeLinecap="round"
            />
          </Svg>
        );
      case 'gida_besin':
        return (
          <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
            <Path
              d="M12 21a9 9 0 0 0 9-9H3a9 9 0 0 0 9 9Z"
              stroke={color}
              strokeWidth="2.3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <Path
              d="M12 12V3m0 0a9 9 0 0 1 9 9H3a9 9 0 0 1 9-9Z"
              stroke={color}
              strokeWidth="2.3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </Svg>
        );
      case 'esyalar':
        return <Lamp size={size} color={color} strokeWidth={2.2} />;
      case 'tasitlar':
        return <Car size={size} color={color} strokeWidth={2.2} />;
      case 'uzay':
        return <Rocket size={size} color={color} strokeWidth={2.2} />;
      default:
        return <Dog size={size} color={color} strokeWidth={2.2} />;
    }
  },
);
