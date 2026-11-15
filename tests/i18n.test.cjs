const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../src/i18n.js'),'utf8');
const context=vm.createContext({document:{addEventListener(){}},localStorage:{getItem(){return null;}}});vm.runInContext(source+'\nthis.catalog=TRANSLATIONS;',context);const catalog=context.catalog;
test('every translation has EN/FR/ES and identical placeholders, without duplicate keys',()=>{
 for(const [key,values]of Object.entries(catalog)){assert.equal(values.length,3,key);assert(values.every(v=>typeof v==='string'&&v.trim()),key);const parameters=values.map(v=>[...v.matchAll(/\{(\w+)\}/g)].map(m=>m[1]).sort().join(','));assert.equal(new Set(parameters).size,1,key);}
 const keys=[...source.matchAll(/^\s*(?:['"]([^'"]+)['"]|([A-Za-z]\w*)):\s*\[/gm)].map(m=>m[1]??m[2]);assert.equal(new Set(keys).size,keys.length,'duplicate catalog keys');
});
test('HTML translation bindings and literal JavaScript translation keys exist',()=>{
 const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');for(const m of html.matchAll(/data-i18n(?:-aria|-title)?="([^"]+)"/g))assert(catalog[m[1]],m[1]);
 for(const file of fs.readdirSync(path.join(__dirname,'../src')).filter(f=>f.endsWith('.js'))){const text=fs.readFileSync(path.join(__dirname,'../src',file),'utf8');for(const m of text.matchAll(/I18n\.t\(['"]([^'"]+)['"]/g))assert(catalog[m[1]],`${file}: ${m[1]}`);}
});
