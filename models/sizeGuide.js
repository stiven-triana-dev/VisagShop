'use strict';
const SOLD = { min: 37, max: 43 };

const table = (name, rows) => ({
  name,
  rows: rows.map(([co, us, eu, cm]) => ({ co, us, eu, cm, sold: co >= SOLD.min && co <= SOLD.max })),
});

const sizeTables = [
  table('Hombre', [
    [38, '7 - 7.5', 40, '25'],
    [39, '8 - 8.5', 41, '26'],
    [40, '8.5 - 9.5', 42, '27'],
    [41, '9.5 - 10', 43, '27.5'],
    [42, '10 - 10.5', 44, '28.5'],
    [43, '10.5 - 11', 45, '29'],
  ]),
  table('Mujer', [
    [34, '4.5 - 5', 35, '22'],
    [35, '5 - 5.5', 36, '22.5'],
    [36, '6 - 6.5', 37, '23'],
    [37, '6.5 - 7', 38, '24'],
    [38, '7 - 8', 39, '25'],
  ]),
];

module.exports = { SOLD, sizeTables };
