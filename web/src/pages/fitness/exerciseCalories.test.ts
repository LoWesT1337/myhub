import { describe, expect, it } from 'vitest';
import { estimateExerciseCalories, sumExerciseCalories } from './exerciseCalories';

describe('Exercise calorie estimation', () => {
  it('estimates realistic kcal for weighted Bench Press at 100 kg', () => {
    const oneRep = estimateExerciseCalories({
      exerciseName: 'Bench Press',
      sets: 1,
      reps: 1,
      weightKg: 100,
      bodyWeightKg: 80,
    });
    expect(oneRep.matchedName).toBe('Bench Press');
    expect(oneRep.kcalPerRep).toBe(0.8);

    const fourByEight = estimateExerciseCalories({
      exerciseName: 'Bench Press',
      sets: 4,
      reps: 8,
      weightKg: 100,
      bodyWeightKg: 80,
    });
    expect(fourByEight.totalKcal).toBe(26);
  });

  it('matches German/Austrian exercise aliases like Bankdrücken', () => {
    const res = estimateExerciseCalories({
      exerciseName: 'Bankdrücken',
      sets: 4,
      reps: 8,
      weightKg: 100,
      bodyWeightKg: 80,
    });
    expect(res.matchedName).toBe('Bench Press');
    expect(res.totalKcal).toBe(26);
  });

  it('scales bodyweight exercises using user body weight', () => {
    const light = estimateExerciseCalories({
      exerciseName: 'Pull-Ups',
      sets: 4,
      reps: 10,
      weightKg: 0,
      bodyWeightKg: 65,
    });
    const heavy = estimateExerciseCalories({
      exerciseName: 'Pull-Ups',
      sets: 4,
      reps: 10,
      weightKg: 0,
      bodyWeightKg: 95,
    });
    expect(heavy.totalKcal).toBeGreaterThan(light.totalKcal);
  });

  it('handles custom unlisted exercises and sums workout totals', () => {
    const custom = estimateExerciseCalories({
      exerciseName: 'Sled Drag',
      sets: 4,
      reps: 12,
      weightKg: 60,
      bodyWeightKg: 80,
    });
    expect(custom.matchedName).toBeNull();
    expect(custom.totalKcal).toBeGreaterThan(0);

    expect(
      sumExerciseCalories([{ calories_burned: 26 }, { calories_burned: 43 }, { calories_burned: 15 }])
    ).toBe(84);
  });
});
