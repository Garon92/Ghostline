// Two lights for every kind of program and every character.
const c = { red: [1, 0.24, 0.1], teal: [0.08, 0.85, 0.75], violet: [0.5, 0.28, 1], blue: [0.1, 0.5, 0.85], green: [0.4, 0.95, 0.2], amber: [1, 0.6, 0.1], orange: [1, 0.35, 0.12], pink: [1, 0.25, 0.6], hot: [1, 0.12, 0.1], grey: [0.35, 0.5, 0.48], dirty: [0.55, 0.4, 0.2] }
const table = {
  utok: { '*': ['red', 'blue'], zero: ['red', 'teal'], koi: ['red', 'green'], panther: ['hot', 'amber'], echo: ['red', 'violet'] },
  trik: { '*': ['teal', 'orange'], zero: ['teal', 'pink'], koi: ['teal', 'green'], panther: ['teal', 'hot'], echo: ['teal', 'violet'] },
  proces: { '*': ['violet', 'teal'], zero: ['violet', 'teal'], koi: ['violet', 'green'], panther: ['violet', 'hot'], echo: ['violet', 'pink'] },
  smeti: { '*': ['grey', 'dirty'] },
}
export const colors = (type, who) => [...(table[type][who] ?? table[type]['*']).map((k) => c[k]), [0.8, 0.9, 1]]
