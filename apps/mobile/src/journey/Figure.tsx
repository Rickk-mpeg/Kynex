import Svg, { G, Path } from 'react-native-svg';
import type { Region } from './muscles';
import { useColors } from '../ui/kit';

export type FigureProps = {
  back: boolean;
  colors: Record<Region, string>;
  focus: Region;
  select: (r: Region) => void;
};
type Part = [Region, string];
const limbs: Part[] = [
  ['Deltoides', 'M49 45Q34 44 31 63L30 74Q36 66 46 64L53 56Z'],
  ['Antebraços', 'M25 104Q17 109 16 130L9 153L17 156Q27 140 31 128L34 108Z'],
  [
    'Panturrilhas',
    'M40 238Q33 260 42 284L47 309L53 307L55 270L50 245Z M53 245L57 282Q67 269 62 245Z',
  ],
];
const front: Part[] = [
  ['Trapézio', 'M66 35L48 43L66 44Z'],
  ['Peitoral', 'M78 47Q63 43 52 48L46 65Q51 78 75 75L79 69Z'],
  ['Bíceps', 'M31 73L44 67Q45 89 33 103L25 101Q25 87 31 73Z'],
  [
    'Abdômen',
    'M78 79L65 80L65 92L78 92Z M78 95H65V106H78Z M78 109H65L67 120L78 121Z M78 124L67 123Q68 138 78 146Z',
  ],
  ['Oblíquos', 'M51 75L62 80L61 109L65 129L55 119Q56 97 51 75Z'],
  ['Abdutores', 'M53 130Q43 147 43 175L51 162L58 136Z'],
  [
    'Quadríceps',
    'M54 151Q43 174 42 195L46 218L53 222Q53 192 61 166Z M62 166Q52 195 57 218L65 224L70 201Z',
  ],
  ['Adutores', 'M63 150L78 166L72 196L64 169Z'],
];
const rear: Part[] = [
  ['Trapézio', 'M78 37L69 36L49 45L55 56L78 86Z'],
  ['Dorsais', 'M48 67L54 59L76 89L73 105L56 111Q53 87 48 67Z'],
  ['Lombar', 'M76 101L62 112L57 126L78 132Z'],
  ['Tríceps', 'M31 72L44 67Q43 84 35 101L26 99Q25 87 31 72Z'],
  ['Abdutores', 'M53 127L60 130Q46 144 43 157Z'],
  ['Glúteos', 'M62 130Q51 140 46 162Q58 175 77 163L78 136Z'],
  [
    'Posteriores',
    'M45 166L57 172L53 219L46 227Q39 199 45 166Z M60 172L74 168Q67 198 62 226L55 219Z',
  ],
  ['Adutores', 'M76 167L70 196L67 215L72 205Z'],
];
// Original technical silhouettes, drawn in two mirrored halves. Region identifiers are shared.
export function Figure({
  back,
  colors,
  focus,
  select,
  shape = 'neutral',
}: FigureProps & { shape?: 'neutral' | 'male' | 'female' }) {
  const c = useColors();
  const waist = shape === 'female' ? 59 : shape === 'male' ? 50 : 55;
  const hip = shape === 'female' ? 36 : shape === 'male' ? 44 : 41;
  const shoulder = shape === 'female' ? 36 : shape === 'male' ? 28 : 32;
  const outline =
    'M80 30L69 30L67 36L48 42Q' +
    shoulder +
    ' 42 28 62L22 101Q15 108 13 129L6 154L2 166L3 181L10 184L16 174L20 160Q34 136 37 108L47 77Q' +
    waist +
    ' 100 ' +
    waist +
    ' 112Q' +
    hip +
    ' 152 ' +
    hip +
    ' 181L42 222L39 237Q32 257 41 291L44 312L34 324L35 330L56 330L57 312L62 284Q69 260 65 241L68 220L79 172L80 171Z';
  return (
    <Svg width="100%" height={300} viewBox="0 0 160 338">
      <Path
        d="M80 3C61 3 61 16 65 27L72 36Q80 42 88 36L95 27C99 16 99 3 80 3Z"
        fill={c.soft}
        stroke={c.line}
      />
      {[false, true].map((mirror) => (
        <G
          key={String(mirror)}
          transform={mirror ? 'translate(160,0) scale(-1,1)' : 'translate(0,0)'}
        >
          <Path d={outline} fill={c.soft} stroke={c.line} strokeWidth={1.1} />
          {[...limbs, ...(back ? rear : front)].map(([region, path]) => (
            <Path
              key={region}
              transform={
                shape === 'female'
                  ? ['Glúteos', 'Quadríceps', 'Abdutores', 'Posteriores', 'Adutores'].includes(
                      region,
                    )
                    ? 'translate(-8 0) scale(1.10 1)'
                    : 'translate(8 0) scale(0.90 1)'
                  : undefined
              }
              d={path}
              fill={colors[region]}
              stroke={focus === region ? c.ink : c.paper}
              strokeWidth={focus === region ? 1.7 : 0.8}
              strokeLinejoin="round"
              onPress={() => select(region)}
            />
          ))}
          <Path d="M45 230Q54 224 63 231M9 154L17 157M45 311L56 310" stroke={c.line} fill="none" />
        </G>
      ))}
    </Svg>
  );
}
