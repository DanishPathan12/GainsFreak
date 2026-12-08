// Weekday numbers follow JavaScript's Date.getDay(): Sunday = 0.
export const defaultPlan = {
  split: 'PPL + Upper/Lower',
  days: [
    { day: 1, title: 'Push', exercises: [
      'Flat dumbbell press (3 sets × 6-10 reps)',
      'Incline machine press (2 sets × 8-12 reps)',
      'Cable fly (2 sets × 12-20 reps)',
      'Cable lateral raise (3 sets × 12-20 reps)',
      'Overhead cable triceps extension (3 sets × 10-15 reps)',
    ] },
    { day: 2, title: 'Pull', exercises: [
      'Lat pulldown (3 sets × 8-12 reps)',
      'Chest-supported row (3 sets × 8-12 reps)',
      'Reverse pec deck (3 sets × 12-20 reps)',
      'Incline dumbbell curl (3 sets × 10-15 reps)',
    ] },
    { day: 3, title: 'Legs', exercises: [
      'Hack squat (3 sets × 6-10 reps)',
      'Romanian deadlift (3 sets × 6-10 reps)',
      'Leg extension (2 sets × 10-15 reps)',
      'Seated leg curl (3 sets × 10-15 reps)',
      'Standing calf raise (3 sets × 10-15 reps)',
      'Cable crunch (2 sets × 10-15 reps)',
    ] },
    { day: 5, title: 'Upper', exercises: [
      'Incline dumbbell press (3 sets × 8-12 reps)',
      'Neutral-grip pulldown (3 sets × 8-12 reps)',
      'Seated cable row (3 sets × 8-12 reps)',
      'Cable lateral raise (3 sets × 12-20 reps)',
      'Cable curl (2 sets × 10-15 reps)',
      'Triceps pushdown (2 sets × 10-15 reps)',
    ] },
    { day: 6, title: 'Lower', exercises: [
      'Leg press (3 sets × 8-12 reps)',
      'Bulgarian split squat (2 sets × 8-12 reps per leg)',
      'Seated leg curl (3 sets × 10-15 reps)',
      'Seated calf raise (3 sets × 12-20 reps)',
      'Cable crunch (2 sets × 10-15 reps)',
    ] },
  ],
};
