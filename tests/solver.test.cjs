const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const html = fs.readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
const code = html.slice(html.indexOf('      function createSolverEngine() {'),html.indexOf('      // 初始化内联 Web Worker'));
const engine = vm.runInNewContext(code+'\ncreateSolverEngine()');
const counts = s => Array.from({length:26},(_,i)=>[...s.toLowerCase()].filter(c=>c===String.fromCharCode(97+i)).length);
const sig = s=>counts(s).join(',');
const request = (s, extra={})=>{const c=counts(s);return {poolCounts:c,poolMask:c.reduce((m,x,i)=>x?m|(1<<i):m,0),poolLen:c.reduce((a,b)=>a+b,0),minLen:3,allowSingle:true,noFallback:true,maxResults:100,budgetSteps:180000,...extra}};
const result = (s,opts)=>engine.solve(request(s,opts));
const words = 'school master the classroom a gentleman elegant man detectives detect thieves the morse code escorted home silent witness essential twins candid voice davinci code one perfect murder foment purer creed red deed deer reed see they i am death at in ant tan cat act tac dot dog god wax tax fox quirk'.split(' ');
engine.setDict([...new Set(words)].map(w=>({w,f:100,p:3})));
for(const [source, target] of [['school master','the classroom'],['a gentleman','elegant man'],['the detectives','detect thieves'],['one perfect murder','foment purer creed'],['davinci code','candid voice']]){
  const r=result(source,{wordCount:target.split(' ').length,excludeWords:source.split(' ')});
  assert(r.results.some(x=>x.words.join(' ')===target),source+' -> '+target);
  r.results.forEach(x=>assert.equal(sig(x.words.join(' ')),sig(source)));
}
for(const source of ['red deed','cat cat','cat dog','a cat','the eyes','the classroom','school master','one perfect murder']){
  for(let n=1;n<=5;n++){
    const r=result(source,{wordCount:n});
    for(const x of r.results){assert.equal(x.words.join(' ').split(/\s+/).length,n);assert.equal(sig(x.words.join(' ')),sig(source));}
    if(n<=3&&!r.incomplete.length){
      const eligible=[...new Set(words)].filter(w=>w.length>=3||w==='a'||w==='i').sort();
      const expected=new Set();
      function brute(path,start,rest){
        if(path.length===n){if(!rest.some(Boolean))expected.add(path.join(' '));return;}
        for(let i=start;i<eligible.length;i++){
          const c=counts(eligible[i]);if(c.some((x,j)=>x>rest[j]))continue;
          brute([...path,eligible[i]],i,rest.map((x,j)=>x-c[j]));
        }
      }
      brute([],0,counts(source));
      assert.equal(r.counts[n]||0,expected.size,source+' '+n);
    }
  }
}
const wild = result('ta',{wildcard:true,wordCount:1});
assert(wild.results.some(x=>x.words.includes('tax')&&x.wildcardLetter==='x'));
for(const x of wild.results)assert.equal(sig(x.words.join(' ')),sig('ta'+x.wildcardLetter));
const eq=Array.from({length:26},(_,i)=>i);eq[15]=3;
engine.setDict([{w:'pad',f:100,p:3},{w:'dad',f:100,p:3}]);
const projected=result('dad',{equivMap:eq,wordCount:1,excludeWords:['dad']});
assert(projected.results.some(x=>x.words.includes('pad')&&x.equivSubs.length));
engine.setDict([{w:'cat',f:100},{w:'dog',f:100}]);
assert.equal(engine.checkCandidates(request('catdog',{checkWords:['cat']})).cat,true);
assert.equal(engine.getProofs().cat.join(' '),'cat dog');
assert.equal(engine.checkCandidates(request('catdog',{checkWords:['cat'],excludeWords:['dog']})).cat,false);
console.log('All solver assertions passed');
// Imported phrases can supply exact expressions absent from the word corpus.
engine.setDict([{w:'cat',f:100}], [{phrase:'candid voice',freq:1500},{phrase:'voice candid',freq:1}]);
const fromCorpus=result('davinci code',{wordCount:2});
assert(fromCorpus.results.some(x=>x.words.join(' ')==='candid voice'&&x.phraseFrequency===1500));
assert(!result('davinci code',{wordCount:2,excludeWords:['voice']}).results.length);
console.log('Phrase corpus assertions passed');
engine.setDict([{w:'red',f:100}], [{phrase:'candid voice',freq:1500}]);
assert.equal(engine.checkCandidates(request('red davinci code',{checkWords:['red']})).red,true);
assert.equal(engine.getProofs().red.join(' '),'red candid voice');
engine.setDict([{w:'cat',f:20},{w:'fox',f:10}]);
assert.equal(engine.checkCandidates(request('catfo',{checkWords:['cat'],wildcard:true})).cat,true);
assert.equal(engine.checkCandidates(request('catfo',{checkWords:['fox'],wildcard:true})).fox,true);
