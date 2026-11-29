const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.join(__dirname,'..');
const app=JSON.parse(fs.readFileSync(path.join(root,'application.json'),'utf8'));
const widget=JSON.parse(fs.readFileSync(path.join(root,'pages/Dashboard/widgets/Custom1.json'),'utf8'));
test('Appsmith usa canvas desktop, não restringe aplicativo à largura mobile',()=>{
  assert.equal(app.appLayout?.type,'DESKTOP');
  assert.equal(app.unpublishedAppLayout?.type,'DESKTOP');
  assert.equal(app.applicationDetail?.themeSetting?.appMaxWidth,'UNLIMITED');
  assert.equal(app.unpublishedApplicationDetail?.themeSetting?.appMaxWidth,'UNLIMITED');
});
test('Custom Widget usa todas as colunas desktop e mobile do Appsmith',()=>{
  assert.equal(widget.leftColumn,0);
  assert.equal(widget.rightColumn,64);
  assert.equal(widget.mobileLeftColumn,0);
  assert.equal(widget.mobileRightColumn,24);
});
test('CSS interno do Custom Widget preserva breakpoints de dispositivo',()=>{
  assert.match(widget.srcDoc.css,/@media\s*\(max-width:\s*1100px\)/);
  assert.match(widget.srcDoc.css,/@media\s*\(max-width:\s*720px\)/);
  assert.match(widget.srcDoc.css,/grid-template-columns:\s*248px\s+1fr/);
});
