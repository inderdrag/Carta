import React from 'react';
import {create, act} from 'react-test-renderer';
import {build} from 'esbuild';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {runInThisContext} from 'node:vm';

// Exercise the real game timers and React state with a virtual table and no audio.
const {outputFiles} = await build({stdin:{contents:`
export {EconomyProvider,useEconomy} from './src/core/economy'
export {RussianClassicsGames} from './src/games/RussianClassicsGames'
`,resolveDir:process.cwd()},bundle:true,jsx:'automatic',write:false,platform:'node',format:'cjs',
external:['react','react/jsx-runtime'], plugins:[{name:'headless',setup(b){
 b.onResolve({filter:/audio$|\/Effects$|PlayingCard$|TableRealism$|Icons$|^framer-motion$/},a=>({path:a.path,namespace:'mock'}));
 b.onLoad({filter:/.*/,namespace:'mock'},()=>({contents:`
  export const foley=new Proxy({},{get:()=>()=>{}});
  export const useEffects=()=>({enabled:false});
  export const PlayingCard='card', LayoutGroup='group', AnimatePresence='group', motion={div:'div',span:'span'};
  export const OpponentAvatar='avatar', PhysicalDiscardPile='discard', VolumetricDeck='deck';
  export const IconDeck='i',IconRefresh='i', IconShield='i', IconTrophy='i', SuitPip='i';
 `}));
}}]});
const mod={exports:{}};
runInThisContext('(function(module,require){'+outputFiles[0].text+'})')(mod,createRequire(import.meta.url));
const {EconomyProvider,useEconomy,RussianClassicsGames}=mod.exports;
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
let saved, econ, root;
const tasks=new Map();
let serial=0;
globalThis.setTimeout=(fn)=>{tasks.set(++serial,fn);return serial};
globalThis.clearTimeout=id=>tasks.delete(id);
globalThis.window={setTimeout,clearTimeout};
globalThis.document={documentElement:{setAttribute(){}}};
Object.defineProperty(globalThis,'localStorage',{value:{getItem:()=>saved,setItem:(_,v)=>{saved=v}}});
function Monitor(){econ=useEconomy();return null}
function render(gameId,key){
 const scene=React.createElement(EconomyProvider,null,React.createElement(Monitor),
   gameId && React.createElement(RussianClassicsGames,{gameId,key,onOpenWallet(){}}));
 act(()=>{if(root)root.update(scene);else root=create(scene)});
}
function unmount(){act(()=>root.unmount());root=null}
saved='invalid JSON';
render();
const start=econ.state.rub;
assert.ok(start>0);
assert.equal(econ.placeWager(start+1,'test'),false);
for (const [rounds,prize] of [[[false],0],[[true,false],500],[[true,true,false],1800],[[true,true,true],null]]){
 const before=econ.state.rub;
 act(()=>{assert.ok(econ.enterSitGo(1000).ok)});
 assert.equal(econ.enterSitGo(1000).ok,false);
 for(const win of rounds) act(()=>econ.playSitGoMatch(win,'test'));
 assert.equal(econ.state.sitGo.active,false);
 const expected=before-1000+(prize??econ.state.sitGo.prizePoolRub);
 assert.equal(econ.state.rub,expected);
 act(()=>econ.playSitGoMatch(true,'test'));
 assert.equal(econ.state.rub,expected);
}
assert.equal(econ.state.cupsWon,1);
const persisted=JSON.parse(saved);
unmount();render();
assert.deepEqual(JSON.parse(JSON.stringify(econ.state)),persisted);
console.log('PASS: corrupt storage recovery, saved profile reload, balance limits, 4 tournament paths and duplicate payout prevention');
for(const id of ['durak-podkidnoy','durak-perevodnoy']){
 let moves=0;
 for(let i=0;i<25;i++){
  render(id,id+i);
  for(let n=0;;n++){
   assert.ok(n<700,'stuck game '+id);
   if(tasks.size){
    const [key,fn]=tasks.entries().next().value;
    tasks.delete(key);act(()=>{fn()});continue;
   }
   if(root.root.findAllByProps({className:'duel-result'}).length)break;
   const legal=root.root.findAllByType('card').filter(c=>c.props.playable);
   const button=root.root.findAllByType('button').find(b=>['Бито','Беру'].includes(b.props.children)&&!b.props.disabled);
   const action=legal[0]??button;
   assert.ok(action,'no legal action '+id);
   act(()=>action.props.onClick());
   moves++;
  }
 }
 console.log('PASS:',id,25,'games,',moves,'moves');
}
unmount();
