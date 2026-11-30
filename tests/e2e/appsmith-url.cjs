'use strict';

/** Allow only the exact published Magika CRM route and the approved branch/environment.
 * No arbitrary query parameters, credentials, ports, redirects or fragments.
 */
function validateMagikaAppsmithUrl(value){
  const url=new URL(value);
  if(url.protocol!=='https:' ||
     url.hostname!=='vinicius-alvino.appsmith.com' ||
     url.port || url.username || url.password || url.hash ||
     url.pathname!=='/app/magika-crm/dashboard-6afa7f75524496b7e04efa6a')
     throw new Error('URL não corresponde à aplicação Magika CRM publicada e autorizada');
  const params=Array.from(url.searchParams.keys());
  if(params.length!==2 ||
     params.some(key=>!['branch','environment'].includes(key)) ||
     new Set(params).size!==2 ||
     url.searchParams.get('environment')!=='production')
    throw new Error('Parâmetros de ambiente e branch não autorizados');
  let branch=url.searchParams.get('branch');
  // A URL compartilhada pelo Appsmith usa branch=feature%252Fdashboard-rpc-seguro.
  // URLSearchParams decodifica uma camada; a segunda é validada contra nome literal.
  try { branch=decodeURIComponent(branch); } catch { throw new Error('Branch inválida'); }
  if(!['master','feature/dashboard-rpc-seguro','fix/cursos-carregamento-rota-20261129'].includes(branch))
    throw new Error('Somente a branch aprovada é permitida');
  return url.toString();
}
module.exports={validateMagikaAppsmithUrl};
