export interface ExerciseCalorieSpec {
  name: string;
  aliases?: string[];
  muscleGroup: string;
  /** Baseline metabolic cost per rep before external/bodyweight load */
  baseRepKcal: number;
  /** Additional kcal per rep per kg of effective load */
  loadFactor: number;
  /** Fraction of user's body weight moved during the exercise */
  bodyWeightFraction: number;
}

export const EXERCISE_CATALOG: ExerciseCalorieSpec[] = [
  // Chest & Push
  {
    name: 'Bench Press',
    aliases: ['barbell bench press', 'flat bench', 'bankdrücken', 'bankdruecken'],
    muscleGroup: 'Chest',
    baseRepKcal: 0.25,
    loadFactor: 0.0055,
    bodyWeightFraction: 0,
  },
  {
    name: 'Incline Bench Press',
    aliases: ['incline dumbbell press', 'schrägbankdrücken', 'schraegbankdruecken'],
    muscleGroup: 'Chest',
    baseRepKcal: 0.24,
    loadFactor: 0.0055,
    bodyWeightFraction: 0,
  },
  {
    name: 'Dumbbell Chest Press',
    aliases: ['db bench press', 'kurzhantel bankdrücken'],
    muscleGroup: 'Chest',
    baseRepKcal: 0.24,
    loadFactor: 0.0056,
    bodyWeightFraction: 0,
  },
  {
    name: 'Chest Fly',
    aliases: ['cable fly', 'pec deck', 'butterfly', 'fliegende'],
    muscleGroup: 'Chest',
    baseRepKcal: 0.14,
    loadFactor: 0.004,
    bodyWeightFraction: 0,
  },
  {
    name: 'Push-Ups',
    aliases: ['pushups', 'push up', 'liegestütze', 'liegestuetze'],
    muscleGroup: 'Chest',
    baseRepKcal: 0.15,
    loadFactor: 0.0045,
    bodyWeightFraction: 0.65,
  },
  {
    name: 'Dips',
    aliases: ['chest dips', 'tricep dips', 'weighted dips'],
    muscleGroup: 'Chest / Triceps',
    baseRepKcal: 0.2,
    loadFactor: 0.0055,
    bodyWeightFraction: 0.85,
  },

  // Shoulders
  {
    name: 'Overhead Press',
    aliases: ['military press', 'shoulder press', 'ohp', 'schulterdrücken', 'schulterdruecken'],
    muscleGroup: 'Shoulders',
    baseRepKcal: 0.24,
    loadFactor: 0.006,
    bodyWeightFraction: 0,
  },
  {
    name: 'Lateral Raise',
    aliases: ['side raise', 'seitheben'],
    muscleGroup: 'Shoulders',
    baseRepKcal: 0.12,
    loadFactor: 0.0042,
    bodyWeightFraction: 0,
  },
  {
    name: 'Face Pull',
    aliases: ['face pulls', 'rear delt pull'],
    muscleGroup: 'Shoulders',
    baseRepKcal: 0.13,
    loadFactor: 0.0038,
    bodyWeightFraction: 0,
  },

  // Back & Pull
  {
    name: 'Deadlift',
    aliases: ['barbell deadlift', 'conventional deadlift', 'sumo deadlift', 'kreuzheben'],
    muscleGroup: 'Back / Posterior',
    baseRepKcal: 0.4,
    loadFactor: 0.0068,
    bodyWeightFraction: 0.5,
  },
  {
    name: 'Romanian Deadlift',
    aliases: ['rdl', 'rumänisches kreuzheben'],
    muscleGroup: 'Hamstrings / Back',
    baseRepKcal: 0.32,
    loadFactor: 0.0062,
    bodyWeightFraction: 0.4,
  },
  {
    name: 'Pull-Ups',
    aliases: ['pullups', 'pull up', 'chin-ups', 'chinups', 'klimmzüge', 'klimmzuege'],
    muscleGroup: 'Back',
    baseRepKcal: 0.25,
    loadFactor: 0.0065,
    bodyWeightFraction: 0.9,
  },
  {
    name: 'Lat Pulldown',
    aliases: ['latzug', 'pulldown'],
    muscleGroup: 'Back',
    baseRepKcal: 0.2,
    loadFactor: 0.005,
    bodyWeightFraction: 0,
  },
  {
    name: 'Barbell Row',
    aliases: ['bent over row', 'pendlay row', 'langhantelrudern', 'rudern'],
    muscleGroup: 'Back',
    baseRepKcal: 0.24,
    loadFactor: 0.0058,
    bodyWeightFraction: 0.2,
  },
  {
    name: 'Seated Cable Row',
    aliases: ['cable row', 'kabelrudern', 'dumbbell row'],
    muscleGroup: 'Back',
    baseRepKcal: 0.2,
    loadFactor: 0.005,
    bodyWeightFraction: 0,
  },

  // Legs
  {
    name: 'Back Squat',
    aliases: ['squat', 'squats', 'barbell squat', 'front squat', 'kniebeugen', 'kniebeuge'],
    muscleGroup: 'Legs',
    baseRepKcal: 0.35,
    loadFactor: 0.0065,
    bodyWeightFraction: 0.65,
  },
  {
    name: 'Leg Press',
    aliases: ['beinpresse'],
    muscleGroup: 'Legs',
    baseRepKcal: 0.26,
    loadFactor: 0.0042,
    bodyWeightFraction: 0,
  },
  {
    name: 'Bulgarian Split Squat',
    aliases: ['split squat'],
    muscleGroup: 'Legs',
    baseRepKcal: 0.28,
    loadFactor: 0.0062,
    bodyWeightFraction: 0.6,
  },
  {
    name: 'Lunges',
    aliases: ['walking lunges', 'ausfallschritte'],
    muscleGroup: 'Legs',
    baseRepKcal: 0.26,
    loadFactor: 0.0058,
    bodyWeightFraction: 0.65,
  },
  {
    name: 'Leg Extension',
    aliases: ['beinstrecker'],
    muscleGroup: 'Quads',
    baseRepKcal: 0.15,
    loadFactor: 0.004,
    bodyWeightFraction: 0,
  },
  {
    name: 'Leg Curl',
    aliases: ['hamstring curl', 'beinbeuger'],
    muscleGroup: 'Hamstrings',
    baseRepKcal: 0.15,
    loadFactor: 0.004,
    bodyWeightFraction: 0,
  },
  {
    name: 'Hip Thrust',
    aliases: ['barbell hip thrust', 'glute bridge'],
    muscleGroup: 'Glutes',
    baseRepKcal: 0.25,
    loadFactor: 0.0048,
    bodyWeightFraction: 0.3,
  },
  {
    name: 'Calf Raise',
    aliases: ['standing calf raise', 'wadenheben'],
    muscleGroup: 'Calves',
    baseRepKcal: 0.1,
    loadFactor: 0.0025,
    bodyWeightFraction: 0.5,
  },

  // Arms
  {
    name: 'Bicep Curl',
    aliases: ['barbell curl', 'dumbbell curl', 'hammer curl', 'bizepscurls', 'bizeps curl'],
    muscleGroup: 'Biceps',
    baseRepKcal: 0.12,
    loadFactor: 0.0038,
    bodyWeightFraction: 0,
  },
  {
    name: 'Tricep Pushdown',
    aliases: ['cable pushdown', 'trizepsdrücken', 'trizepsdruecken', 'skullcrusher', 'skull crushers'],
    muscleGroup: 'Triceps',
    baseRepKcal: 0.12,
    loadFactor: 0.0038,
    bodyWeightFraction: 0,
  },

  // Core & Full Body
  {
    name: 'Hanging Leg Raise',
    aliases: ['leg raise', 'beinheben'],
    muscleGroup: 'Core',
    baseRepKcal: 0.18,
    loadFactor: 0.0045,
    bodyWeightFraction: 0.35,
  },
  {
    name: 'Cable Crunch',
    aliases: ['crunches', 'sit-ups', 'situps', 'bauchpresse'],
    muscleGroup: 'Core',
    baseRepKcal: 0.14,
    loadFactor: 0.0035,
    bodyWeightFraction: 0.2,
  },
  {
    name: 'Kettlebell Swing',
    aliases: ['kb swing', 'kettlebell swings'],
    muscleGroup: 'Full Body',
    baseRepKcal: 0.32,
    loadFactor: 0.007,
    bodyWeightFraction: 0.25,
  },
  {
    name: 'Burpees',
    aliases: ['burpee'],
    muscleGroup: 'Full Body',
    baseRepKcal: 0.45,
    loadFactor: 0.0085,
    bodyWeightFraction: 0.85,
  },
];

export function findExerciseSpec(exerciseName: string): ExerciseCalorieSpec | null {
  const normalized = exerciseName.trim().toLowerCase();
  if (!normalized) return null;

  // Exact match on name or alias
  for (const spec of EXERCISE_CATALOG) {
    if (spec.name.toLowerCase() === normalized) return spec;
    if (spec.aliases?.some((a) => a === normalized)) return spec;
  }

  // Substring match (prefer longer specific names first)
  const sorted = [...EXERCISE_CATALOG].sort((a, b) => b.name.length - a.name.length);
  for (const spec of sorted) {
    if (normalized.includes(spec.name.toLowerCase())) return spec;
    if (spec.aliases?.some((a) => normalized.includes(a))) return spec;
  }

  return null;
}

export function estimateExerciseCalories(params: {
  exerciseName: string;
  sets: number;
  reps: number;
  weightKg: number;
  bodyWeightKg: number;
}): { totalKcal: number; kcalPerRep: number; matchedName: string | null } {
  const sets = Math.max(0, Number(params.sets) || 0);
  const reps = Math.max(0, Number(params.reps) || 0);
  const weightKg = Math.max(0, Number(params.weightKg) || 0);
  const bodyWeightKg = Math.max(30, Number(params.bodyWeightKg) || 80);

  if (sets === 0 || reps === 0) {
    return { totalKcal: 0, kcalPerRep: 0, matchedName: null };
  }

  const spec = findExerciseSpec(params.exerciseName);

  const baseRepKcal = spec ? spec.baseRepKcal : 0.2;
  const loadFactor = spec ? spec.loadFactor : 0.0048;
  // Unlisted bodyweight exercise (weight === 0) assumes 40% body weight resistance
  const bwFraction = spec ? spec.bodyWeightFraction : weightKg === 0 ? 0.4 : 0;

  const effectiveLoadKg = weightKg + bodyWeightKg * bwFraction;
  const kcalPerRep = Math.round((baseRepKcal + effectiveLoadKg * loadFactor) * 100) / 100;
  const totalKcal = Math.max(1, Math.round(sets * reps * kcalPerRep));

  return {
    totalKcal,
    kcalPerRep,
    matchedName: spec?.name ?? null,
  };
}

export function sumExerciseCalories(
  exercises: Array<{ calories_burned?: number }>
): number {
  return exercises.reduce((acc, ex) => acc + Math.max(0, Math.round(Number(ex.calories_burned) || 0)), 0);
}
