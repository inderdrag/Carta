import {build} from 'esbuild';
import assert from 'node:assert/strict';
const {outputFiles} = await build({stdin:{contents:`
export * from './src/core/cards'
export * from './src/core/pokerEval'
export * from './src/core/gameCatalog'
export * from './src/core/guides'
export * from './src/core/covers'
`,resolveDir:process.cwd()},bundle:true,write:false,platform:'node',format:'esm'});
const {createDeck,createShoe,shuffleCards,evaluatePokerHand,evaluateFiveCards,GAMES_CATALOG,GUIDES,covers} =
  await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'));
assert.equal(GAMES_CATALOG.length,18);
assert.equal(new Set(GAMES_CATALOG.map(g=>covers[g.id][0])).size,18);
for (const {id} of GAMES_CATALOG) {
  const {sections,quiz}=GUIDES[id];
  assert.ok(sections.length>=4 && quiz.options[quiz.correct] && quiz.why);
}
for (const n of [24,36,52,54]) {
  const deck=createDeck(String(n));
  assert.equal(deck.length,n);
  for (let i=0;i<100;i++) assert.deepEqual(shuffleCards(deck).map(c=>c.id).sort(),deck.map(c=>c.id).sort());
}
assert.equal(new Set(createShoe(8).map(c=>c.id)).size,416);
const deck=createDeck('52');
const hand=(...ids)=>evaluatePokerHand(ids.map(i=>deck[i]));
assert.equal(hand(8,9,10,11,12,15,16).category,'royal-flush');
assert.equal(hand(0,13,26,1,14,27,51).category,'full-house');
assert.ok(hand(1,2,3,4,5).score>hand(12,0,1,2,3).score);
const totals=Array(10).fill(0);
const ranks=new Set();
for(let a=0;a<48;a++)
 for(let b=a+1;b<49;b++)
  for(let c=b+1;c<50;c++)
   for(let d=c+1;d<51;d++)
    for(let e=d+1;e<52;e++){
      const v=evaluateFiveCards([deck[a],deck[b],deck[c],deck[d],deck[e]]);
      totals[v.categoryRank]++;
      ranks.add(v.score);
    }
assert.deepEqual(totals,[1302540,1098240,123552,54912,10200,5108,3744,624,36,4]);
assert.equal(ranks.size,7462);
console.log('PASS: 18 guides and covers, 400 shuffles, 8 decks, 7-card selection, '+totals.reduce((a,b)=>a+b)+' poker hands, '+ranks.size+' ranks.');
