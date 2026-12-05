import { GRID_COLS, GRID_ROWS, TILE_EMPTY } from "./config.js";

const DIRS = [
  { dc: 0, dr: 1 },
  { dc: 1, dr: 0 },
  { dc: -1, dr: 0 },
  { dc: 0, dr: -1 },
];

function keyOf(col, row) {
  return row * GRID_COLS + col;
}

function heuristic(a, b) {
  return Math.abs(a.col - b.col) + Math.abs(a.row - b.row);
}

export function inBounds(col, row) {
  return col >= 0 && col < GRID_COLS && row >= 0 && row < GRID_ROWS;
}

/**
 * A* shortest path from start to goal on the 2D grid.
 * Returns an array of { col, row } from start to goal inclusive, or null if unreachable.
 */
export function findPath(grid, start, goal, extraBlocked = null) {
  const startKey = keyOf(start.col, start.row);
  const goalKey = keyOf(goal.col, goal.row);

  if (
    extraBlocked &&
    ((extraBlocked.col === start.col && extraBlocked.row === start.row) ||
      (extraBlocked.col === goal.col && extraBlocked.row === goal.row))
  ) {
    return null;
  }

  const open = [startKey];
  const inOpen = new Uint8Array(GRID_COLS * GRID_ROWS);
  const closed = new Uint8Array(GRID_COLS * GRID_ROWS);
  const gScore = new Int32Array(GRID_COLS * GRID_ROWS).fill(1e9);
  const fScore = new Int32Array(GRID_COLS * GRID_ROWS).fill(1e9);
  const cameFrom = new Int32Array(GRID_COLS * GRID_ROWS).fill(-1);

  gScore[startKey] = 0;
  fScore[startKey] = heuristic(start, goal);
  inOpen[startKey] = 1;

  while (open.length > 0) {
    let bestIdx = 0;
    let bestKey = open[0];
    let bestF = fScore[bestKey];
    for (let i = 1; i < open.length; i++) {
      const k = open[i];
      if (fScore[k] < bestF) {
        bestF = fScore[k];
        bestKey = k;
        bestIdx = i;
      }
    }

    if (bestKey === goalKey) {
      const path = [];
      let cur = goalKey;
      while (cur !== -1) {
        path.push({
          col: cur % GRID_COLS,
          row: Math.floor(cur / GRID_COLS),
        });
        cur = cameFrom[cur];
      }
      path.reverse();
      return path;
    }

    open.splice(bestIdx, 1);
    inOpen[bestKey] = 0;
    closed[bestKey] = 1;

    const curCol = bestKey % GRID_COLS;
    const curRow = Math.floor(bestKey / GRID_COLS);

    for (let i = 0; i < DIRS.length; i++) {
      const nc = curCol + DIRS[i].dc;
      const nr = curRow + DIRS[i].dr;
      if (!inBounds(nc, nr)) continue;

      const nk = keyOf(nc, nr);
      if (closed[nk]) continue;

      const isGoal = nc === goal.col && nr === goal.row;
      if (!isGoal) {
        if (grid[nr][nc] !== TILE_EMPTY) continue;
        if (extraBlocked && extraBlocked.col === nc && extraBlocked.row === nr) continue;
      }

      const tentativeG = gScore[bestKey] + 1;
      if (tentativeG < gScore[nk]) {
        cameFrom[nk] = bestKey;
        gScore[nk] = tentativeG;
        fScore[nk] = tentativeG + heuristic({ col: nc, row: nr }, goal);
        if (!inOpen[nk]) {
          open.push(nk);
          inOpen[nk] = 1;
        }
      }
    }
  }

  return null;
}
