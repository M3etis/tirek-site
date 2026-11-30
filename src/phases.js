// Хронометраж пин-секции в «экранах» (1 единица = одна высота вьюпорта прокрутки).
// И 3D-сцены, и DOM-слои берут отрезки отсюда, поэтому их тайминг всегда совпадает.
export const P = {
  heroHold: [0, 0.45],
  disperse: [0.45, 1.3],
  descend: [0.55, 2.4],
  panelIn: [1.7, 2.6],
  assemble: [1.45, 2.55], // тягач собирается ещё на стропах, садится уже целым
  release: [2.9, 3.8],
  craneOut: [3.2, 4.2],
  toSide: [3.2, 4.4],
  track: [4.3, 9.3],
  panelOut: [9.2, 9.9],
  toRear: [9.3, 10.7],
  doors: [10.5, 11.3],
  dive: [11.1, 12.7],
  farDoors: [12.2, 12.9],
  flashA: [12.55, 13.35], // пик белого на 13.0, смена сцены
  sceneCity: 13.0,
  build: [13.5, 16.5],
  buildText: [13.2, 13.8],
  zoom: [16.6, 17.7],
  flashB: [17.4, 17.9],
  sceneInterior: 17.65,
  fitout: [17.9, 21.3],
  end: 21.6,
};

export const TOTAL = P.end;

export const range = (t, [a, b]) => Math.min(1, Math.max(0, (t - a) / (b - a)));
