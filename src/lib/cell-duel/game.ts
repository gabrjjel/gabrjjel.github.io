export const SIZE = 12;
export const MAP_SIZES = [12, 18, 24] as const;
export type MapSize = typeof MAP_SIZES[number];
export const blockedCount = (size: number) => Math.round(size * size / 12) * 2;
export const BUDGET = 3;
export const RED_BUDGET = 8;
export const LIMIT = 40;
export const BLOCKED = 24;
export type Cell = 0 | 1 | 2;
export type Board = Cell[];
export type Terrain = readonly boolean[];
export type MapOptions = { obstacles: boolean; wrap: boolean; size?: MapSize };
export const DEFAULT_OPTIONS: Readonly<MapOptions> = Object.freeze({ obstacles: true, wrap: false, size: SIZE });
export type Scenario = { terrain: Terrain; board: Board; wrap?: boolean; size?: MapSize };
export type Outcome = 'win' | 'loss' | 'draw';
export type Phase = 'setup' | 'running' | 'paused' | 'finished';
export type Ending = 'settled' | 'repeated' | 'eliminated' | 'limit';
export const emptyBoard = (size = SIZE): Board => Array<Cell>(size * size).fill(0);
export const emptyTerrain = (size = SIZE): Terrain => Object.freeze(Array<boolean>(size * size).fill(false));

export function territory(board: Board, terrain: Terrain) {
  const counts = { blue: 0, red: 0, neutral: 0, playable: 0 };
  board.forEach((cell, i) => {
    if (terrain[i]) return;
    counts.playable++;
    if (cell === 1) counts.blue++;
    else if (cell === 2) counts.red++;
    else counts.neutral++;
  });
  const percent = (n: number) => counts.playable ? n * 100 / counts.playable : 0;
  return { ...counts, percentages: { blue: percent(counts.blue), red: percent(counts.red), neutral: percent(counts.neutral) } };
}

/** Pointy-top hexagons: odd-numbered rows are shifted half a cell right.
 * Supported board sizes are even, so wrapping the rows preserves reciprocal hex adjacency. */
export function neighbors(index: number, wrap = false, size = SIZE): number[] {
  const x = index % size, y = Math.floor(index / size);
  const diagonal = y % 2 ? 1 : -1;
  const offsets = [[-1, 0], [1, 0], [0, -1], [diagonal, -1], [0, 1], [diagonal, 1]];
  const adjacent: number[] = [];
  for (const [dx, dy] of offsets) {
    const nx = x + dx, ny = y + dy;
    if (!wrap && (nx < 0 || nx >= size || ny < 0 || ny >= size)) continue;
    adjacent.push(((ny + size) % size) * size + (nx + size) % size);
  }
  return adjacent;
}

export function evolve(board: Board, terrain: Terrain, wrap = false, size = Math.sqrt(board.length)): Board {
  return board.map((cell, index) => {
    if (terrain[index]) return 0;
    let blue = 0, red = 0;
    for (const neighbor of neighbors(index, wrap, size)) {
      if (terrain[neighbor]) continue;
      if (board[neighbor] === 1) blue++;
      if (board[neighbor] === 2) red++;
    }
    if (!cell) return blue > red ? 1 : red > blue ? 2 : 0;
    const friends = cell === 1 ? blue : red;
    const enemies = cell === 1 ? red : blue;
    return enemies >= 2 && enemies > friends ? (cell === 1 ? 2 : 1) : cell;
  });
}

export const signature = (board: Board) => board.join('');

export function endingReason(board: Board, previous: Board, terrain: Terrain, generation: number, history: ReadonlySet<string>): Ending | null {
  const { blue, red } = territory(board, terrain);
  if (!blue || !red) return 'eliminated';
  if (board.every((cell, i) => cell === previous[i])) return 'settled';
  if (history.has(signature(board))) return 'repeated';
  return generation >= LIMIT ? 'limit' : null;
}

export function outcome(board: Board, terrain: Terrain): Outcome {
  const { blue, red } = territory(board, terrain);
  return blue === red ? 'draw' : blue > red ? 'win' : 'loss';
}

export function connected(terrain: Terrain, size = Math.sqrt(terrain.length)): boolean {
  const start = terrain.indexOf(false);
  if (start < 0) return false;
  const visited = new Set([start]);
  const queue = [start];
  for (let i = 0; i < queue.length; i++) {
    for (const next of neighbors(queue[i], false, size)) {
      if (!terrain[next] && !visited.has(next)) { visited.add(next); queue.push(next); }
    }
  }
  return visited.size === terrain.filter(blocked => !blocked).length;
}

function sample(positions: number[], count: number, random: () => number): number[] {
  for (let i = 0; i < count; i++) {
    const j = i + Math.floor(random() * (positions.length - i));
    [positions[i], positions[j]] = [positions[j], positions[i]];
  }
  return positions.slice(0, count);
}

export function fallbackTerrain(size = SIZE): Terrain {
  const terrain = [...emptyTerrain(size)];
  if (size !== SIZE) {
    // Leave every odd row and both outer strips open, guaranteeing connectivity.
    let pairs = blockedCount(size) / 2;
    for (let y = 0; y < size && pairs; y += 2) {
      for (let x = 3; x < size / 2 && pairs; x++, pairs--) {
        terrain[y * size + x] = true;
        terrain[y * size + size - 1 - x] = true;
      }
    }
    return Object.freeze(terrain);
  }
  for (const y of [0, 1, 2, 4, 5, 7, 8, 9, 11]) for (const x of [4, 7]) terrain[y * SIZE + x] = true;
  for (const y of [0, 5, 11]) for (const x of [5, 6]) terrain[y * SIZE + x] = true;
  return Object.freeze(terrain);
}

export function generateTerrain(random: () => number = Math.random, size = SIZE): Terrain {
  const halfWidth = size / 2 - 3;
  for (let attempt = 0; attempt < 200; attempt++) {
    const terrain = [...emptyTerrain(size)];
    const positions = Array.from({ length: size * halfWidth }, (_, i) => Math.floor(i / halfWidth) * size + 3 + i % halfWidth);
    for (const index of sample(positions, blockedCount(size) / 2, random)) {
      terrain[index] = true;
      terrain[Math.floor(index / size) * size + size - 1 - index % size] = true;
    }
    if (connected(terrain, size)) return Object.freeze(terrain);
  }
  return fallbackTerrain(size);
}

export function generateScenario(random: () => number = Math.random, options: Readonly<MapOptions> = DEFAULT_OPTIONS): Scenario {
  const size = options.size ?? SIZE;
  if (!MAP_SIZES.includes(size)) throw new RangeError('Unsupported map size');
  const terrain = options.obstacles ? generateTerrain(random, size) : emptyTerrain(size);
  const board = emptyBoard(size);
  const zone = Array.from({ length: size * 3 }, (_, i) => Math.floor(i / 3) * size + size - 3 + i % 3);
  for (const index of sample(zone, RED_BUDGET, random)) board[index] = 2;
  return { terrain, board, wrap: options.wrap, size };
}

/** Owns round snapshots and history; timing and DOM remain in the editor. */
export class Duel {
  readonly terrain: Terrain;
  readonly wrap: boolean;
  readonly size: MapSize;
  board: Board;
  initial: Scenario;
  phase: Phase = 'setup';
  generation = 0;
  result: Outcome | null = null;
  ending: Ending | null = null;
  private history = new Set<string>();
  constructor(scenario: Scenario = generateScenario()) {
    this.size = scenario.size ?? SIZE;
    this.terrain = Object.freeze([...scenario.terrain]);
    this.wrap = scenario.wrap ?? false;
    this.board = scenario.board.slice();
    this.initial = { terrain: this.terrain, board: this.board.slice(), wrap: this.wrap, size: this.size };
  }
  placementError(index: number): 'locked' | 'invalid' | 'blocked' | 'enemy' | 'budget' | null {
    if (this.phase !== 'setup') return 'locked';
    if (!Number.isInteger(index) || index < 0 || index >= this.size * this.size) return 'invalid';
    if (this.terrain[index]) return 'blocked';
    if (this.board[index] === 2) return 'enemy';
    if (!this.board[index] && territory(this.board, this.terrain).blue >= BUDGET) return 'budget';
    return null;
  }
  toggle(index: number): boolean {
    if (this.placementError(index)) return false;
    this.board[index] = this.board[index] ? 0 : 1;
    return true;
  }
  clear() {
    if (this.phase === 'setup') this.board = this.board.map(cell => cell === 1 ? 0 : cell);
  }
  start(): boolean {
    if (this.phase !== 'setup' || territory(this.board, this.terrain).blue !== BUDGET) return false;
    this.initial = { terrain: this.terrain, board: this.board.slice(), wrap: this.wrap, size: this.size };
    this.history = new Set([signature(this.board)]);
    this.phase = 'running';
    return true;
  }
  tick() {
    if (this.phase !== 'running' && this.phase !== 'paused') return;
    const previous = this.board;
    this.board = evolve(previous, this.terrain, this.wrap, this.size);
    this.generation++;
    this.ending = endingReason(this.board, previous, this.terrain, this.generation, this.history);
    this.history.add(signature(this.board));
    if (this.ending) { this.result = outcome(this.board, this.terrain); this.phase = 'finished'; }
  }
  retry() {
    this.board = this.initial.board.slice();
    this.generation = 0;
    this.result = null;
    this.ending = null;
    this.history.clear();
    this.phase = 'setup';
  }
}
