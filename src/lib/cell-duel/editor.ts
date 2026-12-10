import { BUDGET, Duel, LIMIT, type MapSize, generateScenario, territory } from './game';

export function initDuel(root: HTMLElement) {
  const get = <T extends HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
  const grid = get<HTMLElement>('[data-grid]');
  const status = get<HTMLElement>('[data-status]');
  const result = get<HTMLElement>('[data-result]');
  const start = get<HTMLButtonElement>('[data-start]');
  const pause = get<HTMLButtonElement>('[data-pause]');
  const step = get<HTMLButtonElement>('[data-step]');
  const clear = get<HTMLButtonElement>('[data-clear]');
  const retry = get<HTMLButtonElement>('[data-retry]');
  const speed = get<HTMLSelectElement>('[data-speed]');
  const obstacles = get<HTMLInputElement>('[data-obstacles]');
  const wrap = get<HTMLInputElement>('[data-wrap]');
  const sizeInput = get<HTMLSelectElement>('[data-size]');
  const options = get<HTMLFieldSetElement>('[data-options]');
  const events = new AbortController();
  let duel = new Duel();
  let selected = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const cells: HTMLButtonElement[] = [];
  const buildGrid = () => {
    const size = duel.size;
    grid.replaceChildren();
    cells.length = 0;
    selected = 0;
    grid.style.setProperty('--columns', String(size));
    grid.style.setProperty('--row-width', `${size / (size + 0.5) * 100}%`);
    grid.style.setProperty('--row-offset', `${0.5 / (size + 0.5) * 100}%`);
    grid.style.setProperty('--row-overlap', `${-0.2886751346 / (size + 0.5) * 100}%`);
    grid.setAttribute('aria-label', `Cell Duel hexagonal board, ${size} staggered rows of ${size} cells`);

    for (let y = 0; y < size; y++) {
      const row = document.createElement('div');
      row.setAttribute('role', 'row');
      for (let x = 0; x < size; x++) {
        const index = y * size + x;
        const wrapper = document.createElement('div');
        wrapper.setAttribute('role', 'gridcell');
        const cell = document.createElement('button');
        cell.type = 'button';
        cell.className = 'duel-cell';
        cell.dataset.index = String(index);
        cell.tabIndex = index === 0 ? 0 : -1;
        wrapper.append(cell);
        row.append(wrapper);
        cells.push(cell);
      }
      grid.append(row);
    }
  };
  buildGrid();
  const announce = (message: string) => { status.textContent = message; };
  const stop = () => { clearTimeout(timer); timer = undefined; };
  const render = (previous?: typeof duel.board) => {
    const counts = territory(duel.board, duel.terrain);
    root.dataset.phase = duel.phase;
    root.dataset.wrap = String(duel.wrap);
    options.disabled = duel.phase !== 'setup';
    get('[data-playable]').textContent = String(counts.playable);
    get('[data-topology]').textContent = duel.wrap
      ? 'Torus: left and right edges connect; top and bottom edges connect, following the staggered hex rows.'
      : 'Bounded board: territory cannot spread across the outer edges.';
    cells.forEach((cell, i) => {
      const value = duel.board[i];
      cell.dataset.owner = duel.terrain[i] ? 'blocked' : ['empty', 'blue', 'red'][value];
      cell.dataset.change = previous && previous[i] !== value ? (previous[i] ? 'captured' : 'claimed') : '';
      cell.dataset.beat = String(duel.generation % 2);
      cell.setAttribute('aria-label', `Row ${Math.floor(i / duel.size) + 1}, column ${i % duel.size + 1}: ${duel.terrain[i] ? 'blocked obstacle' : ['neutral land', 'blue territory', 'red territory'][value]}`);
      cell.setAttribute('aria-disabled', String(duel.placementError(i) !== null));
    });
    get('[data-remaining]').textContent = String(BUDGET - (duel.phase === 'setup' ? counts.blue : BUDGET));
    for (const color of ['blue', 'red', 'neutral'] as const) {
      get(`[data-${color}]`).textContent = String(counts[color]);
      get(`[data-${color}-percent]`).textContent = `${counts.percentages[color].toFixed(1)}%`;
      get(`[data-bar-${color}]`).style.width = `${counts.percentages[color]}%`;
    }
    get('[data-territory-bar]').setAttribute('aria-label', `Territory: blue ${counts.blue}, red ${counts.red}, neutral ${counts.neutral}, out of ${counts.playable} playable hexagons.`);
    get('[data-generation]').textContent = `${duel.generation} / ${LIMIT}`;
    get('[data-phase]').textContent = { setup: 'Choose your starting positions', running: 'Territory expanding', paused: 'Paused', finished: 'Round complete' }[duel.phase];
    start.disabled = duel.phase !== 'setup' || counts.blue !== BUDGET;
    clear.disabled = duel.phase !== 'setup' || !counts.blue;
    pause.disabled = duel.phase !== 'running' && duel.phase !== 'paused';
    pause.textContent = duel.phase === 'paused' ? 'Resume' : 'Pause';
    step.disabled = duel.phase !== 'paused';
    retry.disabled = duel.phase === 'setup';
    result.hidden = duel.result === null;
    if (duel.result) {
      const reasons = { settled: 'The borders have settled.', repeated: 'The board is repeating.', eliminated: 'One side has been eliminated.', limit: 'The 40-generation limit was reached.' };
      result.textContent = `${{ win: 'You win!', loss: 'Red wins.', draw: 'A draw.' }[duel.result]} Blue: ${counts.blue} (${counts.percentages.blue.toFixed(1)}%). Red: ${counts.red} (${counts.percentages.red.toFixed(1)}%). ${reasons[duel.ending!]} Retry to adjust your placement, or try a new map.`;
    }
  };
  const advance = () => {
    const previous = duel.board;
    duel.tick();
    render(previous);
    if (duel.result) { stop(); announce(result.textContent!); }
  };
  const schedule = () => {
    stop();
    if (duel.phase !== 'running') return;
    timer = setTimeout(() => { advance(); schedule(); }, 1500 / Number(speed.value));
  };
  const select = (index: number) => {
    cells[selected].tabIndex = -1;
    selected = index;
    cells[selected].tabIndex = 0;
    cells[selected].focus();
  };
  grid.addEventListener('click', event => {
    const cell = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-index]');
    if (!cell) return;
    const index = Number(cell.dataset.index);
    select(index);
    if (duel.toggle(index)) {
      render();
      announce(`${duel.board[index] ? 'Placed' : 'Removed'} blue cell at row ${Math.floor(index / duel.size) + 1}, column ${index % duel.size + 1}. ${BUDGET - territory(duel.board, duel.terrain).blue} cells left to place.`);
    } else {
      const messages = { blocked: 'Obstacles cannot be occupied.', enemy: 'Red starting cells cannot be moved or replaced.', budget: 'All 3 cells are placed. Remove a blue cell to move it.', locked: 'Placement is locked. Choose Retry to edit your starting positions.', invalid: 'Choose a hexagon on the board.' };
      announce(messages[duel.placementError(index)!]);
    }
  }, { signal: events.signal });
  grid.addEventListener('keydown', event => {
    const size = duel.size;
    const x = selected % size, y = Math.floor(selected / size);
    const moves: Record<string, number> = {
      ArrowLeft: y * size + (duel.wrap ? (x + size - 1) % size : Math.max(0, x - 1)), ArrowRight: y * size + (duel.wrap ? (x + 1) % size : Math.min(size - 1, x + 1)),
      ArrowUp: (duel.wrap ? (y + size - 1) % size : Math.max(0, y - 1)) * size + x, ArrowDown: (duel.wrap ? (y + 1) % size : Math.min(size - 1, y + 1)) * size + x,
      Home: y * size, End: y * size + size - 1,
    };
    if (event.key in moves) { event.preventDefault(); select(moves[event.key]); }
    // Native buttons provide Enter/Space activation.
  }, { signal: events.signal });
  start.addEventListener('click', () => {
    if (duel.start()) { render(); pause.focus(); announce('Simulation started. Placement is locked.'); schedule(); }
  }, { signal: events.signal });
  clear.addEventListener('click', () => { duel.clear(); render(); announce('Placement cleared. Place 3 starting cells anywhere empty.'); }, { signal: events.signal });
  pause.addEventListener('click', () => {
    if (duel.phase === 'running') { duel.phase = 'paused'; stop(); }
    else if (duel.phase === 'paused') { duel.phase = 'running'; schedule(); }
    render(); announce(duel.phase === 'paused' ? `Paused at generation ${duel.generation}.` : 'Simulation resumed.');
  }, { signal: events.signal });
  step.addEventListener('click', () => {
    if (duel.phase !== 'paused') return;
    advance();
    if (!duel.result) announce(`Generation ${duel.generation}. Blue: ${territory(duel.board, duel.terrain).blue}. Red: ${territory(duel.board, duel.terrain).red}.`);
  }, { signal: events.signal });
  speed.addEventListener('change', schedule, { signal: events.signal });
  retry.addEventListener('click', () => { stop(); duel.retry(); render(); announce('Starting placement restored. Adjust your blue cells and try again.'); }, { signal: events.signal });
  const newMap = () => {
    stop();
    duel = new Duel(generateScenario(Math.random, { obstacles: obstacles.checked, wrap: wrap.checked, size: Number(sizeInput.value) as MapSize }));
    buildGrid();
    render();
    announce(`New ${duel.size} by ${duel.size} map and red formation. Place 3 starting cells anywhere empty.`);
  };
  get('[data-new]').addEventListener('click', newMap, { signal: events.signal });
  obstacles.addEventListener('change', newMap, { signal: events.signal });
  wrap.addEventListener('change', newMap, { signal: events.signal });
  sizeInput.addEventListener('change', newMap, { signal: events.signal });
  const hide = () => {
    if (duel.phase === 'running') { duel.phase = 'paused'; stop(); render(); announce('Paused because the page was hidden. Choose Resume to continue.'); }
  };
  document.addEventListener('visibilitychange', () => { if (document.hidden) hide(); }, { signal: events.signal });
  window.addEventListener('pagehide', event => {
    hide(); stop();
    // Retain handlers for the back/forward cache; a normal departure releases them.
    if (!event.persisted) events.abort();
  }, { signal: events.signal });
  root.hidden = false;
  render();
  announce('Place 3 starting cells anywhere empty, then choose Start.');
}
