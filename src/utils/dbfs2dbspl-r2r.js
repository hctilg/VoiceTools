/**
 * Fit quadratic regression:
 * y = a*x² + b*x + c
 *
 * points = [
 *   {x: -60, y: 40},
 *   {x: -50, y: 50},
 *   ...
 * ]
 */
const quadraticRegression = points => {
  const n = points.length;

  let sx = 0;
  let sx2 = 0;
  let sx3 = 0;
  let sx4 = 0;

  let sy = 0;
  let sxy = 0;
  let sx2y = 0;

  for (const p of points) {
    const x = p.x;
    const y = p.y;

    const x2 = x * x;
    const x3 = x2 * x;
    const x4 = x3 * x;

    sx += x;
    sx2 += x2;
    sx3 += x3;
    sx4 += x4;

    sy += y;
    sxy += x * y;
    sx2y += x2 * y;
  }

  const A = [
    [sx4, sx3, sx2],
    [sx3, sx2, sx],
    [sx2, sx, n]
  ];

  const B = [
    sx2y,
    sxy,
    sy
  ];

  return solve3x3(A, B);
}

const solve3x3 = (A, B) => {
  for (let i = 0; i < 3; i++) {
    let max = i;
    for (let j = i + 1; j < 3; j++)
      if (Math.abs(A[j][i]) > Math.abs(A[max][i]))
        max = j;

    [A[i], A[max]] = [A[max], A[i]];
    [B[i], B[max]] = [B[max], B[i]];

    const pivot = A[i][i];

    for (let k = i; k < 3; k++)
      A[i][k] /= pivot;

    B[i] /= pivot;

    for (let j = 0; j < 3; j++) {
      if (j === i) continue;
      const factor = A[j][i];

      for (let k = i; k < 3; k++)
        A[j][k] -= factor * A[i][k];

      B[j] -= factor * B[i];
    }
  }

  return { a: B[0], b: B[1], c: B[2] };
}

const calibration = [
  {x:-90,y:18.4},
  {x:-89,y:18.8},
  {x:-88,y:19.1},
  {x:-87,y:19.4},
  {x:-86,y:20.0},
  {x:-85,y:20.6},
  {x:-84,y:21.2},
  {x:-83,y:21.7},
  {x:-82,y:22.5},
  {x:-81,y:23.2},
  {x:-80,y:24.1},
  {x:-79,y:25.0},
  {x:-78,y:25.7},
  {x:-77,y:26.6},
  {x:-76,y:27.5},
  {x:-75,y:28.4},
  {x:-74,y:29.6},
  {x:-73,y:30.5},
  {x:-72,y:31.8},
  {x:-71,y:32.8},
  {x:-70,y:34.0},
  {x:-69,y:35.3},
  {x:-68,y:36.8},
  {x:-67,y:38.0},
  {x:-66,y:39.5},
  {x:-65,y:41.0},
  {x:-64,y:42.4},
  {x:-63,y:44.0},
  {x:-62,y:45.8},
  {x:-61,y:47.3},
  {x:-60,y:49.0},
  {x:-59,y:50.9},
  {x:-58,y:52.8},
  {x:-57,y:54.5},
  {x:-56,y:56.5},
  {x:-55,y:58.4},
  {x:-54,y:60.4},
  {x:-53,y:62.5},
  {x:-52,y:64.5},
  {x:-51,y:66.7},
  {x:-50,y:68.9},
  {x:-49,y:71.2},
  {x:-48,y:73.4},
  {x:-47,y:75.7},
  {x:-46,y:78.0},
  {x:-45,y:80.4},
  {x:-44,y:82.7},
  {x:-43,y:84.9},
  {x:-42,y:87.1},
  {x:-41,y:89.2},
  {x:-40,y:91.3},
  {x:-39,y:93.3},
  {x:-38,y:95.2},
  {x:-37,y:97.0},
  {x:-36,y:98.7},
  {x:-35,y:100.2},
  {x:-34,y:101.7},
  {x:-33,y:103.0},
  {x:-32,y:104.2},
  {x:-31,y:105.3},
  {x:-30,y:106.2},
  {x:-29,y:107.0},
  {x:-28,y:107.7},
  {x:-27,y:108.3},
  {x:-26,y:108.8},
  {x:-25,y:109.2},
  {x:-24,y:109.5},
  {x:-23,y:109.8},
  {x:-22,y:110.0},
  {x:-21,y:110.1},
  {x:-20,y:110.2}
];

// const coeff = quadraticRegression(calibration);
// const dbfsToSpl = (dbfs) => {
//   return (
//     coeff.a * dbfs * dbfs +
//     coeff.b * dbfs +
//     coeff.c
//   );
// }