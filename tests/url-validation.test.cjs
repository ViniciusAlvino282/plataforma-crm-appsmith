const test=require('node:test');
const assert=require('node:assert/strict');
const {validateMagikaAppsmithUrl}=require('./e2e/appsmith-url.cjs');
const base='https://vinicius-alvino.appsmith.com/app/magika-crm/dashboard-6afa7f75524496b7e04efa6a';
test('aceita URL exata informada pelo usuário',()=>{
 const url=base+'?branch=feature%252Fdashboard-rpc-seguro&environment=production';
 assert.equal(validateMagikaAppsmithUrl(url),url);
});
test('aceita branch codificada uma vez sem ampliar destino',()=>{
 const url=base+'?branch=feature%2Fdashboard-rpc-seguro&environment=production';
 assert.equal(validateMagikaAppsmithUrl(url),url);
});
test('aceita Dashboard publicado na master com ambiente explícito',()=>{
 const url=base+'?branch=master&environment=production';
 assert.equal(validateMagikaAppsmithUrl(url),url);
});
test('recusa destinos, ambientes, branches e parâmetros não autorizados',()=>{
 const invalid=[
  'http://vinicius-alvino.appsmith.com'+new URL(base).pathname+'?branch=feature%252Fdashboard-rpc-seguro&environment=production',
  base+'?branch=main&environment=production',
  base+'?branch=feature%252Fdashboard-rpc-seguro&environment=development',
  base+'?branch=feature%252Fdashboard-rpc-seguro&environment=production&redirect=evil',
  base+'?branch=feature%252Fdashboard-rpc-seguro&branch=feature%252Fdashboard-rpc-seguro&environment=production',
  base+'?branch=feature%252Fdashboard-rpc-seguro&environment=production#token',
  base.replace('dashboard-6afa7f75524496b7e04efa6a','outro-dashboard')+'?branch=feature%252Fdashboard-rpc-seguro&environment=production',
  base.replace('vinicius-alvino.appsmith.com','evil.example')+'?branch=feature%252Fdashboard-rpc-seguro&environment=production',
  base+'?environment=production'
 ];
 for(const url of invalid)assert.throws(()=>validateMagikaAppsmithUrl(url));
});
