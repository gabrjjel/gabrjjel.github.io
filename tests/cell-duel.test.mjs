import assert from 'node:assert/strict';
import test from 'node:test';
import { BUDGET, RED_BUDGET, BLOCKED, MAP_SIZES, blockedCount, Duel, LIMIT, SIZE, connected, emptyBoard, emptyTerrain, endingReason, evolve, fallbackTerrain, generateScenario, generateTerrain, neighbors, outcome, signature, territory } from '../src/lib/cell-duel/game.ts';

const at = (x, y) => y * SIZE + x;
const boardWith = entries => { const board = emptyBoard(); for (const [x,y,color] of entries) board[at(x,y)] = color; return board; };
const seeded = seed => () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32);
const open = emptyTerrain();
const swap = board => board.map(c => c ? 3-c : 0);

function validateTerrain(terrain) {
  assert.equal(terrain.filter(Boolean).length,BLOCKED);
  assert.ok(connected(terrain));
  assert.ok(Object.isFrozen(terrain));
  terrain.forEach((blocked,i)=>{
    assert.equal(blocked,terrain[at(SIZE-1-i%SIZE,Math.floor(i/SIZE))]);
    if(blocked)assert.ok(i%SIZE>=3 && i%SIZE<9);
  });
}

test('neutral expansion, ties, persistence, and simultaneous updates',()=>{
  const single=boardWith([[5,5,1]]);const next=evolve(single,open);
  assert.equal(territory(next,open).blue,7);
  assert.equal(next[at(5,3)],0,'new territory does not spread in the same tick');
  assert.equal(single[at(5,4)],0,'input is not mutated');
  assert.equal(evolve(boardWith([[4,5,1],[6,5,2]]),open)[at(5,5)],0);
  assert.equal(evolve(boardWith([[4,5,1],[6,5,2],[5,4,1]]),open)[at(5,5)],1);
  const crowded=Array(144).fill(1);assert.deepEqual(evolve(crowded,open),crowded);
  assert.equal(evolve(single,open)[at(5,5)],1,'isolation never removes ownership');
});

test('capture requires at least two enemies and strictly greater enemy pressure',()=>{
  assert.equal(evolve(boardWith([[5,5,1],[4,5,2]]),open)[at(5,5)],1);
  assert.equal(evolve(boardWith([[5,5,1],[4,5,2],[6,5,2]]),open)[at(5,5)],2);
  assert.equal(evolve(boardWith([[5,5,1],[4,5,2],[6,5,2],[5,4,1],[5,6,1]]),open)[at(5,5)],1);
  const board=boardWith([[5,5,1],[4,5,2],[6,5,2],[5,4,1]]);
  assert.deepEqual(evolve(swap(board),open),swap(evolve(board,open)));
});

test('six edge-sharing neighbors match both staggered rows and have reciprocal torus seams',()=>{
  const expectedEven=[[3,4],[5,4],[4,3],[3,3],[4,5],[3,5]].map(([x,y])=>at(x,y));
  const expectedOdd=[[3,5],[5,5],[4,4],[5,4],[4,6],[5,6]].map(([x,y])=>at(x,y));
  assert.deepEqual(neighbors(at(4,4)),expectedEven);
  assert.deepEqual(neighbors(at(4,5)),expectedOdd);
  for(const wrap of [false,true])for(let i=0;i<144;i++) {
    const adjacent=neighbors(i,wrap);
    assert.equal(new Set(adjacent).size,adjacent.length);
    assert.ok(!adjacent.includes(i));
    if(wrap)assert.equal(adjacent.length,6);
    for(const j of adjacent)assert.ok(neighbors(j,wrap).includes(i));
  }
});

test('rocks are impassable hexes, not diagonal corner barriers; bounded edges do not wrap',()=>{
  const terrain=[...open];terrain[at(6,5)]=true;
  const next=evolve(boardWith([[5,5,1]]),terrain);
  assert.equal(next[at(6,5)],0);
  assert.equal(next[at(6,4)],1,'an adjacent rock cannot block a directly shared hex edge');
  assert.equal(evolve(boardWith([[6,5,2]]),terrain)[at(6,4)],0,'rocks never exert influence');
  const corner=evolve(boardWith([[0,0,1]]),open);
  assert.equal(territory(corner,open).blue,3);
  assert.equal(corner[at(11,11)],0);assert.equal(corner[at(11,0)],0);
});

test('terrain generation is symmetric, connected, reproducible, and bounded',()=>{
  validateTerrain(fallbackTerrain());
  assert.deepEqual(generateScenario(seeded(7)),generateScenario(seeded(7)));
  for(let seed=1;seed<=100;seed++) {
    const {terrain,board}=generateScenario(seeded(seed));validateTerrain(terrain);
    assert.equal(territory(board,terrain).red,RED_BUDGET);
    board.forEach((cell,i)=>{if(cell)assert.ok(i%SIZE>=9 && cell===2);});
  }
  // Always choose the same disconnected pair of solid vertical walls.
  const selected=Array.from({length:12},(_,y)=>at(3,y));
  let calls=0,positions=[];
  const random=()=>{
    const i=calls++%12;
    if(i===0)positions=Array.from({length:36},(_,j)=>Math.floor(j/3)*12+3+j%3);
    const j=positions.indexOf(selected[i]);
    [positions[i],positions[j]]=[positions[j],positions[i]];
    return (j-i+0.1)/(36-i);
  };
  assert.deepEqual(generateTerrain(random),fallbackTerrain());
  assert.equal(calls,200*12);
});

test('territory totals and percentages exclude rocks',()=>{
  const {terrain,board}=generateScenario(seeded(3));const stats=territory(board,terrain);
  assert.equal(stats.playable,120);assert.equal(stats.red,8);assert.equal(stats.neutral,112);
  assert.equal(stats.percentages.red,8/120*100);
  assert.equal(stats.blue+stats.red+stats.neutral,120);
  assert.ok(Math.abs(Object.values(stats.percentages).reduce((a,b)=>a+b,0)-100)<1e-10);
});

test('every ending reason scores the displayed board, with color symmetry',()=>{
  const before=boardWith([[0,0,1],[11,11,2]]),next=evolve(before,open);
  assert.equal(endingReason(next,before,open,1,new Set([signature(before)])),null);
  assert.equal(endingReason(before,before,open,2,new Set()),'settled');
  assert.equal(endingReason(next,before,open,2,new Set([signature(next)])),'repeated');
  assert.equal(endingReason(next,before,open,LIMIT,new Set()),'limit');
  const onlyBlue=boardWith([[0,0,1]]);
  assert.equal(endingReason(onlyBlue,before,open,1,new Set()),'eliminated');
  assert.equal(outcome(onlyBlue,open),'win');assert.equal(outcome(swap(onlyBlue),open),'loss');
  assert.equal(outcome(before,open),'draw');
});

test('deployment limits, immutable snapshots, retry, and round state',()=>{
  const scenario=generateScenario(seeded(2)),game=new Duel(scenario);
  assert.equal(game.start(),false);
  assert.equal(game.placementError(-1),'invalid');
  assert.equal(game.placementError(game.terrain.indexOf(true)),'blocked');
  assert.equal(game.placementError(game.board.indexOf(2)),'enemy');
  const positions=[0, game.board.findIndex((cell,i)=>!cell && !game.terrain[i] && i%12>=3 && i%12<9), game.board.findIndex((cell,i)=>!cell && i%12>=9)];
  for(const i of positions)assert.ok(game.toggle(i));
  assert.equal(game.placementError(26),'budget');assert.equal(game.toggle(26),false);
  game.toggle(0);assert.ok(game.toggle(26));
  const initial=game.board.slice(),terrain=game.terrain.slice();
  assert.ok(game.start());assert.equal(game.toggle(1),false);
  game.phase='paused';game.tick();assert.equal(game.generation,1);
  game.retry();assert.deepEqual(game.board,initial);assert.deepEqual(game.terrain,terrain);
  assert.deepEqual(game.initial.terrain,terrain);assert.equal(game.ending,null);
  game.clear();assert.deepEqual(game.board,scenario.board);
  for(const i of positions)game.toggle(i);
  game.start();for(let i=0;i<80;i++)game.tick();
  assert.equal(game.phase,'finished');assert.ok(game.generation<=LIMIT);
  const final=game.board.slice();game.tick();assert.deepEqual(game.board,final);
  game.retry();game.start();while(game.phase!=='finished')game.tick();assert.deepEqual(game.board,final);
});

test('actual oscillations end on the first repeated board',()=>{
  const terrain=Array(144).fill(true),board=emptyBoard();
  for(let y=0;y<3;y++)for(let x=0;x<2;x++) {
    terrain[at(x,y)]=false;board[at(x,y)]=(x+y)%2+1;
  }
  const game=new Duel({terrain,board});assert.ok(game.start());
  game.tick();assert.equal(game.result,null);game.tick();
  assert.equal(game.ending,'repeated');assert.equal(game.result,'draw');assert.equal(game.generation,2);
});

test('valid starting placements produce wins, losses, and draws',()=>{
  const random=seeded(19),found=new Set();
  const scenario=generateScenario(seeded(1));
  for(let attempt=0;attempt<2000 && found.size<3;attempt++) {
    const game=new Duel(scenario);
    const positions=game.board.flatMap((cell,i)=>!cell && !game.terrain[i]?[i]:[]);
    for(let i=0;i<BUDGET;i++) {const j=i+Math.floor(random()*(positions.length-i));[positions[i],positions[j]]=[positions[j],positions[i]];game.toggle(positions[i]);}
    assert.ok(game.start());while(game.phase!=='finished')game.tick();found.add(game.result);
    let reversed=swap(game.initial.board);
    for(let i=0;i<game.generation;i++)reversed=evolve(reversed,scenario.terrain);
    assert.deepEqual(reversed,swap(game.board));
    assert.equal(outcome(reversed,scenario.terrain),{win:'loss',loss:'win',draw:'draw'}[game.result]);
  }
  assert.deepEqual([...found].sort(),['draw','loss','win']);
});


test('torus wraps six hex neighbors and rocks still occupy only their own hex',()=>{
  const board=boardWith([[0,0,1]]);
  const wrapped=evolve(board,open,true),bounded=evolve(board,open,false);
  assert.equal(territory(wrapped,open).blue,7);
  assert.equal(territory(bounded,open).blue,3);
  for(const [x,y] of [[11,0],[0,11],[11,11],[11,1]])assert.equal(wrapped[at(x,y)],1);
  assert.equal(wrapped[at(1,11)],0,'not an edge-sharing neighbor');
  const attacked=boardWith([[0,0,1],[11,0,2],[0,11,2]]);
  assert.equal(evolve(attacked,open,true)[0],2);
  assert.equal(evolve(attacked,open,false)[0],1);
  for(const rock of [at(11,0),at(0,11)]) {
    const terrain=[...open];terrain[rock]=true;
    const next=evolve(board,terrain,true);
    assert.equal(next[at(11,11)],1);
    assert.equal(next[rock],0);
  }
});

test('all four map options keep eight red cells; retry retains torus and open terrain',()=>{
  for(const obstacles of [false,true])for(const wrap of [false,true]) {
    const options={obstacles,wrap};const scenario=generateScenario(seeded(1),options);
    assert.deepEqual(scenario,generateScenario(seeded(1),options));
    assert.equal(scenario.terrain.filter(Boolean).length,obstacles?24:0);
    const stats=territory(scenario.board,scenario.terrain);
    assert.equal(stats.red,8);assert.equal(stats.playable,obstacles?120:144);
    assert.equal(stats.neutral,stats.playable-8);
    const game=new Duel(scenario);
    for(const i of [0,1,2])game.toggle(i);
    const initial=game.board.slice();assert.ok(game.start());
    assert.deepEqual((game.tick(),game.board),evolve(initial,scenario.terrain,wrap));
    game.retry();assert.equal(game.wrap,wrap);assert.equal(game.initial.wrap,wrap);
    assert.deepEqual(game.board,initial);assert.deepEqual(game.terrain,scenario.terrain);
  }
});


test('all sizes preserve hex topology, terrain density, map options, and exact retry', () => {
  for (const size of MAP_SIZES) {
    const fallback = fallbackTerrain(size);
    assert.equal(fallback.length, size * size);
    assert.equal(fallback.filter(Boolean).length, blockedCount(size));
    assert.ok(connected(fallback));
    for (const wrap of [false, true]) for (let i = 0; i < size * size; i++) {
      const adjacent = neighbors(i, wrap, size);
      assert.equal(new Set(adjacent).size, adjacent.length);
      if (wrap) assert.equal(adjacent.length, 6);
      for (const j of adjacent) {
        assert.ok(j >= 0 && j < size * size && j !== i);
        assert.ok(neighbors(j, wrap, size).includes(i));
      }
    }
    for (const obstacles of [false, true]) for (const wrap of [false, true]) {
      const options = { size, obstacles, wrap };
      for (let seed = 0; seed < 10; seed++) {
        const scenario = generateScenario(seeded(seed), options);
        assert.deepEqual(scenario, generateScenario(seeded(seed), options));
        assert.equal(scenario.board.length, size * size);
        assert.equal(scenario.terrain.length, size * size);
        assert.equal(scenario.terrain.filter(Boolean).length, obstacles ? blockedCount(size) : 0);
        assert.ok(connected(scenario.terrain));
        scenario.terrain.forEach((rock, i) => {
          assert.equal(rock, scenario.terrain[Math.floor(i / size) * size + size - 1 - i % size]);
          if (rock) assert.ok(i % size >= 3 && i % size < size - 3);
          if (scenario.board[i] === 2) assert.ok(i % size >= size - 3);
        });
        const counts = territory(scenario.board, scenario.terrain);
        assert.equal(counts.red, RED_BUDGET);
        assert.equal(counts.playable, size * size - (obstacles ? blockedCount(size) : 0));
        assert.equal(counts.neutral, counts.playable - RED_BUDGET);
        assert.ok(Math.abs(Object.values(counts.percentages).reduce((a, b) => a + b) - 100) < 1e-9);
        const game = new Duel(scenario);
        for (const i of [0, size * (size - 1), size * (size - 1) + 1]) assert.ok(game.toggle(i));
        assert.equal(game.placementError(size * size), 'invalid');
        assert.equal(game.placementError(1), 'budget');
        const initial = game.board.slice();
        assert.ok(game.start()); game.tick();
        assert.deepEqual(game.board, evolve(initial, scenario.terrain, wrap, size));
        while (game.phase !== 'finished') game.tick();
        assert.ok(game.generation <= LIMIT);
        game.retry();
        assert.equal(game.size, size); assert.equal(game.initial.size, size);
        assert.equal(game.wrap, wrap); assert.deepEqual(game.board, initial);
        assert.deepEqual(game.terrain, scenario.terrain);
      }
    }
  }
});
