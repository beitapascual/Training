'use strict';

function parseRoutines(text) {
  const routines = JSON.parse(text);
  if (!Array.isArray(routines) || routines.length === 0 || routines.length > 50)
    throw Error('El archivo debe contener entre 1 y 50 rutinas.');
  return routines.map(routine => {
    if (typeof routine?.title !== 'string' || !routine.title.trim() ||
        !Array.isArray(routine.categories) || !routine.categories.length ||
        !routine.categories.every(i => Number.isInteger(i) && i >= 0 && i < categories.length) ||
        !Array.isArray(routine.exercises) || !routine.exercises.length)
      throw Error('Hay una rutina con un formato incorrecto.');
    const exercises = routine.exercises.map(exercise => {
      if (typeof exercise?.name !== 'string' || !exercise.name.trim() ||
          !Array.isArray(exercise.sets) || !exercise.sets.length || exercise.sets.length > 100)
        throw Error('Hay un ejercicio con un formato incorrecto.');
      const sets = exercise.sets.map(set => {
        if (!set || !['reps','kg','rest'].every(field => set[field] == null ||
            (typeof set[field] === 'number' && Number.isFinite(set[field]) && set[field] >= 0)))
          throw Error('Hay una serie con un formato incorrecto.');
        return {reps:set.reps??null,kg:set.kg??null,rest:set.rest??null,target:String(set.target??'')};
      });
      return {name:exercise.name,guide:String(exercise.guide??''),block:String(exercise.block??''),load:String(exercise.load??''),sets};
    });
    return {title:routine.title,categories:routine.categories,notes:String(routine.notes??''),exercises};
  });
}
