import { GRID_COLS, GRID_ROWS, TILE_EMPTY } from "./config.js";

const GRID_SIZE = GRID_COLS * GRID_ROWS;
const DIRS = [
  { dc: 0, dr: 1 },
  { dc: 1, dr: 0 },
  { dc: -1, dr: 0 },
  { dc: 0, dr: -1 },
];

// Reusable scratch buffers to avoid per-call TypedArray GC churn
const inOpen = new Uint8Array(GRID_SIZE);
const closed = new Uint8Array(GRID_SIZE);
const gScore = new Int32Array(GRID_SIZE);
const fScore = new Int32Array(GRID_SIZE);
const cameFrom = new Int32Array(GRID_SIZE);
const openList = new Int32Array(GRID_SIZE);

function keyOf(col, row) {
  return row * GRID_COLS + col;
}

function heuristic(colA, rowA, colB, rowB) {
  return Math.abs(colA - colB) + Math.abs(rowA - rowB);
}

export function inBounds(col, row) {
  return col >= 0 && col < GRID_COLS && row >= 0 && row < GRID_ROWS;
}

/**
 * A* shortest path from start to goal on the 2D grid.
 * Returns an array of { col, row } from start to goal inclusive, or null if unreachable.
 */
export function findPath(grid, start, goal, extraBlocked = null) {
  if (!start || !goal || !inBounds(start.col, start.row) || !inBounds(goal.col, goal.row)) {
    return null;
  }

  const startKey = keyOf(start.col, start.row);
  const goalKey = keyOf(goal.col, goal.row);

  if (
    extraBlocked &&
    ((extraBlocked.col === start.col && extraBlocked.row === start.row) ||
      (extraBlocked.col === goal.col && extraBlocked.row === goal.row))
  ) {
    return null;
  }

  inOpen.fill(0);
  closed.fill(0);
  gScore.fill(1000000);
  fScore.fill(1000000);
  cameFrom.fill(-1);

  let openLen = 1;
  openList[0] = startKey;
  gScore[startKey] = 0;
  fScore[startKey] = heuristic(start.col, start.row, goal.col, goal.row);
  inOpen[startKey] = 1;

  while (openLen > 0) {
    let bestIdx = 0;
    let bestKey = openList[0];
    let bestF = fScore[bestKey];
    for (let i = 1; i < openLen; i++) {
      const k = openList[i];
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

    // Swap-remove from openList (order doesn't matter since we scan min fScore)
    openLen -= 1;
    openList[bestIdx] = openList[openLen];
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
        fScore[nk] = tentativeG + heuristic(nc, nr, goal.col, goal.row);
        if (!inOpen[nk]) {
          openList[openLen++] = nk;
          inOpen[nk] = 1;
        }
      }
    }
  }

  return null;
}
