import { normalize } from '../normalize.ts';
import { anatomy, musclesFor } from '../journey/muscles.ts';
import type { Exercise } from './model';

const originalExercises = [
  { id: 'floor_calf_raise', name: 'Elevação de panturrilha no chão', muscle: 'Panturrilhas', equipment: 'Peso corporal', instructions: 'Em pé, eleve os calcanhares e depois retorne ao apoio de todo o pé.' },
  { id: 'side_plank', name: 'Prancha lateral', muscle: 'Oblíquos', equipment: 'Peso corporal', modality: 'Isometria', instructions: 'De lado, o antebraço apoia o corpo enquanto o quadril se mantém elevado.' },
  { id: 'forearm_plank', name: 'Prancha de antebraços', muscle: 'Abdômen', equipment: 'Peso corporal', modality: 'Isometria', instructions: 'Os antebraços e os pés apoiam o corpo enquanto o tronco se mantém alinhado.' },
  { id: 'side_lying_abduction', name: 'Abdução lateral de quadril', muscle: 'Abdutores', equipment: 'Peso corporal', instructions: 'De lado, eleve a perna de cima e retorne sem girar o quadril.' },
  { id: 'side_lying_adduction', name: 'Adução de quadril deitada', muscle: 'Adutores', equipment: 'Peso corporal', instructions: 'De lado, com o pé de cima apoiado à frente, eleve e abaixe a perna de baixo.' },
  { id: 'dumbbell_shrug', name: 'Encolhimento com halteres', muscle: 'Trapézio', equipment: 'Halteres', instructions: 'Com os braços ao lado do corpo, os ombros sobem e retornam sem rodar.' },
  { id: 'dumbbell_wrist_curl', name: 'Flexão de punho com halter', muscle: 'Antebraços', equipment: 'Halteres', instructions: 'Com o antebraço apoiado e a palma para cima, a mão sobe pela flexão do punho e retorna.' },
  { id: 'bird_dog', name: 'Extensão alternada em quatro apoios', muscle: 'Lombar', equipment: 'Peso corporal', instructions: 'Em quatro apoios, estenda um braço e a perna oposta mantendo o tronco estável, depois retorne ao apoio.' },
  { id: 'band_pull_apart', name: 'Abertura de braços com faixa', muscle: 'Deltoides', equipment: 'Faixa', instructions: 'Com os braços à frente, a faixa se afasta pelas laterais e retorna.' },
  { id: 'wall_push_up', name: 'Flexão na parede', muscle: 'Peitoral', equipment: 'Peso corporal', instructions: 'Com as mãos na parede, flexione os cotovelos para se aproximar do apoio e depois retorne pela extensão dos braços.' },
] satisfies Exercise[];

const items = [
  [
    '73',
    'Supino reto',
    'Peito',
    'Barra',
    'Deitado no banco, a barra desce em direção ao peito e retorna com a extensão dos cotovelos.',
  ],
  [
    '75',
    'Supino com halteres',
    'Peito',
    'Halteres',
    'No banco, os halteres descem ao lado do peito e sobem em conjunto.',
  ],
  [
    '76',
    'Supino fechado',
    'Tríceps',
    'Barra',
    'A pegada mais próxima mantém os cotovelos junto ao tronco durante a flexão e extensão.',
  ],
  [
    '83',
    'Remada curvada',
    'Costas',
    'Barra',
    'Com o tronco inclinado e estável, a barra se aproxima do abdômen e retorna.',
  ],
  [
    '84',
    'Remada supinada',
    'Costas',
    'Barra',
    'Com palmas voltadas para frente e tronco inclinado, a barra se aproxima da cintura.',
  ],
  [
    '91',
    'Rosca direta',
    'Bíceps',
    'Barra',
    'Os cotovelos ficam ao lado do corpo enquanto a barra sobe e desce.',
  ],
  [
    '92',
    'Rosca com halteres',
    'Bíceps',
    'Halteres',
    'Com palmas voltadas para cima, flexione os cotovelos e retorne sem balançar o tronco.',
  ],
  [
    '95',
    'Rosca na polia',
    'Bíceps',
    'Polia',
    'O puxador da polia baixa sobe com a flexão dos cotovelos e retorna sob controle.',
  ],
  [
    '135',
    'Voador',
    'Peito',
    'Máquina',
    'Sentado com as costas apoiadas, aproxime os braços à frente e retorne.',
  ],
  [
    '171',
    'Abdominal inclinado',
    'Abdômen',
    'Banco',
    'No banco inclinado, aproxime o tórax da pelve sem tracionar o pescoço.',
  ],
  [
    '197',
    'Tríceps no banco',
    'Tríceps',
    'Banco',
    'As mãos ficam apoiadas no banco enquanto os cotovelos flexionam e estendem em amplitude confortável.',
  ],
  [
    '257',
    'Agachamento frontal',
    'Quadríceps',
    'Barra',
    'A barra fica apoiada à frente dos ombros enquanto quadris e joelhos flexionam e estendem.',
  ],
  [
    '272',
    'Rosca martelo',
    'Bíceps',
    'Halteres',
    'As palmas ficam voltadas uma para a outra durante a flexão e extensão dos cotovelos.',
  ],
  [
    '348',
    'Elevação lateral',
    'Ombros',
    'Halteres',
    'Os braços se afastam pelas laterais do corpo e voltam de forma controlada.',
  ],
  [
    'Pushups',
    'Flexão de braços',
    'Peito',
    'Peso corporal',
    'Com mãos apoiadas, o corpo se aproxima do chão em bloco e volta pela extensão dos braços.',
  ],
  [
    'Bodyweight_Squat',
    'Agachamento livre',
    'Quadríceps',
    'Peso corporal',
    'Flexione quadris e joelhos mantendo os pés apoiados e retorne à posição em pé.',
  ],
  [
    'Leg_Press',
    'Leg press',
    'Quadríceps',
    'Máquina',
    'Com as costas apoiadas, afaste a plataforma com os pés e retorne sem tirar a pelve do encosto.',
  ],
  [
    'Leg_Extensions',
    'Cadeira extensora',
    'Quadríceps',
    'Máquina',
    'Sentado, alinhe os joelhos ao eixo da máquina e estenda as pernas contra o apoio.',
  ],
  [
    'Lying_Leg_Curls',
    'Mesa flexora',
    'Posteriores',
    'Máquina',
    'Deitado de barriga para baixo, flexione os joelhos trazendo o apoio em direção aos glúteos.',
  ],
  [
    'Barbell_Deadlift',
    'Levantamento terra',
    'Posteriores',
    'Barra',
    'O movimento parte da flexão dos quadris e joelhos. A barra permanece próxima ao corpo na subida e descida.',
  ],
  [
    'Dumbbell_Lunges',
    'Avanço com halteres',
    'Glúteos',
    'Halteres',
    'Com os pés afastados à frente e atrás, flexione os joelhos e retorne com o tronco estável.',
  ],
  [
    'Glute_Kickback',
    'Extensão de quadril',
    'Glúteos',
    'Peso corporal',
    'Em quatro apoios, leve uma coxa para trás mantendo a pelve estável e retorne.',
  ],
  [
    'Dumbbell_Shoulder_Press',
    'Desenvolvimento',
    'Ombros',
    'Halteres',
    'Os halteres partem da altura dos ombros e sobem com a extensão dos cotovelos.',
  ],
  [
    'One-Arm_Dumbbell_Row',
    'Remada unilateral',
    'Costas',
    'Halteres',
    'Com uma mão apoiada e tronco estável, leve o halter em direção à cintura e retorne.',
  ],
  [
    'Wide-Grip_Lat_Pulldown',
    'Puxada aberta',
    'Costas',
    'Polia',
    'Sentado, aproxime o puxador da parte superior do peito e retorne sob controle.',
  ],
  [
    'Reverse_Crunch',
    'Abdominal reverso',
    'Abdômen',
    'Peso corporal',
    'Deitado de costas, eleve suavemente a pelve aproximando os joelhos do tronco e retorne.',
  ],
  [
    'Triceps_Pushdown',
    'Tríceps na polia',
    'Tríceps',
    'Polia',
    'Com os cotovelos ao lado do tronco, estenda os braços para baixo e retorne.',
  ],
  [
    'Standing_Calf_Raises',
    'Panturrilha em pé',
    'Panturrilhas',
    'Máquina',
    'Com os ombros sob o apoio, eleve os calcanhares e retorne com controle.',
  ],
  [
    'Calf_Raises_-_With_Bands',
    'Panturrilha com faixa',
    'Panturrilhas',
    'Faixa',
    'Com a faixa sob os antepés e as pontas firmes nas mãos, eleve e abaixe os calcanhares.',
  ],
  [
    'seated_curl',
    'Cadeira flexora',
    'Posteriores',
    'Máquina',
    'Ajuste o eixo na altura dos joelhos e flexione as pernas mantendo o quadril apoiado.',
  ],
  [
    'standing_curl',
    'Flexora em pé unilateral',
    'Posteriores',
    'Máquina',
    'Com a coxa apoiada, aproxime o calcanhar do quadril sem girar o tronco.',
  ],
  [
    'cable_curl_leg',
    'Flexão de joelho na polia',
    'Posteriores',
    'Polia',
    'Com a tornozeleira na polia baixa e apoio estável, dobre o joelho e retorne devagar.',
  ],
  [
    'bridge',
    'Ponte de glúteos',
    'Glúteos',
    'Peso corporal',
    'De costas, mantenha os pés apoiados e eleve o quadril sem arquear a lombar.',
  ],
  [
    'row_cable',
    'Remada baixa na polia',
    'Dorsais',
    'Polia',
    'Puxe em direção ao abdômen com o tronco estável.',
  ],
  [
    'row_machine',
    'Remada articulada',
    'Dorsais',
    'Máquina',
    'Mantenha o peito apoiado e aproxime as alças do tronco.',
  ],
  [
    'assisted_pull',
    'Barra fixa assistida no Gravitron',
    'Dorsais',
    'Máquina',
    'Apoie os joelhos na plataforma e aproxime o peito da barra com controle.',
  ],
  [
    'chest_press',
    'Supino articulado',
    'Peitoral',
    'Máquina',
    'Com as costas apoiadas, empurre as alças à frente do peito.',
  ],
  [
    'press_machine',
    'Desenvolvimento na máquina',
    'Deltoides',
    'Máquina',
    'Empurre as alças para cima mantendo o tronco apoiado.',
  ],
  [
    'raise_cable',
    'Elevação lateral unilateral na polia',
    'Deltoides',
    'Polia',
    'Eleve o braço lateralmente sem inclinar o tronco.',
  ],
  [
    'triceps_overhead',
    'Tríceps francês na polia',
    'Tríceps',
    'Polia',
    'De costas para a polia, estenda os cotovelos mantendo os braços estáveis.',
  ],
  ['biceps_cable', 'Rosca na polia', 'Bíceps', 'Polia', 'Flexione os cotovelos junto ao tronco.'],
  [
    'calf_seated',
    'Panturrilha sentada',
    'Panturrilhas',
    'Máquina',
    'Com os joelhos sob o apoio, eleve os calcanhares e retorne devagar.',
  ],
  [
    'cable_crunch',
    'Abdominal na polia',
    'Abdômen',
    'Polia',
    'Com a corda junto aos ombros, aproxime o tronco do quadril sem puxar o pescoço.',
  ],
] as const;
export const catalog: Exercise[] = [
  ...items.map(([id, name, muscle, equipment, instructions]) => ({
    id,
    muscles: anatomy[id],
    name,
    muscle,
    equipment,
    instructions,
  })),
  ...originalExercises,
];
export { normalize };
export const isManualCatalogExercise = (id: string) => originalExercises.some((exercise) => exercise.id === id);
export const isCatalogDuplicate = (id: string) => id === 'biceps_cable';
export const catalogSource = (id: string) =>
  /^\d+$/.test(id) ? 'wger' : /^[A-Z]/.test(id) ? 'Free Exercise DB' : 'KYNEX';

const aliases = new Map<string, readonly string[]>([
  ['73', ['bench press', 'supino plano']],
  ['75', ['dumbbell bench press', 'supino reto halteres']],
  ['135', ['peck deck', 'pec deck', 'crucifixo na máquina']],
  ['95', ['rosca cabo', 'rosca no cabo']],
  ['Pushups', ['push-up', 'pushup', 'flexão de chão', 'apoio']],
  ['Bodyweight_Squat', ['squat', 'agachamento peso do corpo']],
  ['Dumbbell_Lunges', ['afundo', 'passada', 'lunge']],
  ['Glute_Kickback', ['coice', 'quatro apoios']],
  ['One-Arm_Dumbbell_Row', ['serrote']],
  ['Barbell_Deadlift', ['deadlift', 'terra']],
  ['assisted_pull', ['barra assistida', 'gravitron']],
  ['bridge', ['elevação pélvica', 'glute bridge']],
  ['bird_dog', ['bird dog', 'superman alternado']],
  ['forearm_plank', ['prancha frontal', 'plank']],
  ['side_plank', ['side plank']],
]);

const synonyms = new Map<string, readonly string[]>([
  ['peitoral', ['peito']],
  ['dorsais', ['costas', 'dorsal']],
  ['deltoides', ['ombros', 'ombro', 'deltoide']],
  ['abdomen', ['core', 'abdominal', 'abdome']],
  ['posteriores', ['posterior de coxa', 'isquiotibiais']],
  ['panturrilhas', ['panturrilha', 'gémeos', 'gêmeos']],
  ['polia', ['cabo', 'crossover']],
  ['peso corporal', ['peso do corpo', 'sem equipamento', 'calistenia']],
  ['faixa', ['elástico', 'banda']],
]);
function searchText(value: string) {
  return normalize(value).replace(/[^a-z0-9]+/g, ' ').trim();
}
export function exerciseIndex(e: Exercise) {
  const muscles = musclesFor(e);
  const terms = [e.muscle, e.equipment, muscles?.primary ?? '', ...(muscles?.secondary ?? [])];
  return searchText([
    e.name,
    ...(aliases.get(e.id) ?? []),
    ...terms,
    ...terms.flatMap((term) => synonyms.get(normalize(term)) ?? []),
  ].join(' '));
}
export const exerciseQuery = (query: string) => searchText(query).split(' ').filter(Boolean);
export const matchesExercise = (index: string, tokens: string[]) =>
  tokens.every((token) => index.includes(token));
