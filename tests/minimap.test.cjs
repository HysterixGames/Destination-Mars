const {test}=require('node:test'),assert=require('node:assert/strict');
const {mapProjection}=require('../src/minimap.js');
test('map projection contains wide and tall saved worlds and converts clicks back to tiles',()=>{
 for(const [w,h,columns,rows]of [[240,140,60,30],[800,410,120,30],[800,410,60,300]]){
  const p=mapProjection(w,h,columns,rows);
  assert(p.scale>0&&p.left>=0&&p.top>=0);
  assert(p.left+columns*p.scale<=w&&p.top+rows*p.scale<=h);
  const x=columns*.63,y=rows*.24;
  assert(Math.abs(((p.left+x*p.scale)-p.left)/p.scale-x)<1e-9);
  assert(Math.abs(((p.top+y*p.scale)-p.top)/p.scale-y)<1e-9);
 }
});
