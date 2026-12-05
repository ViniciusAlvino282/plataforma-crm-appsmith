const {test,expect}=require('@playwright/test');
const {srcDoc}=require('../../pages/Dashboard/widgets/Custom1.json');

test('marcos: consulta horários e mostra somente a projeção retornada pelo servidor',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.context().setOffline(true);
  await page.setContent('<style>'+srcDoc.css+'</style>'+srcDoc.html);
  await page.evaluate(()=>{
    let onModelChange;
    const model={perfil:'operador',configPanel:{perfil:'operador'},dashboard:[],students:[],courses:[]};
    window.appsmith={
      model,
      onReady:callback=>callback(),
      onModelChange:callback=>{onModelChange=callback;},
      updateModel:async value=>Object.assign(model,value),
      triggerEvent:async name=>{
        if(name!=='onMarcoNotificacao')return;
        const {requestId,acao,dia}=model.marcoPedido;
        const resultado={requestId,acao,ok:true,mensagem:'Consulta concluída.'};
        if(acao==='horarios'){
          resultado.horarios={revisao:1,horario_padrao:'08:00:00',janela_inicio:'08:00:00',janela_fim:'20:00:00',janela_ativa:true};
        }
        if(acao==='simular'){
          resultado.dia=dia;
          resultado.previa=[{marco_nome:'D-2 sintético',horario:dia+'T11:00:00Z',dias_restantes:2,acessos:1,estado:'conflito',origem_modelo:'personalizado'}];
        }
        if(acao==='consultar-operacao'){
          resultado.dia=dia;
          resultado.operacao={modo:'marcos',oportunidades:[
            {marco_id:'marco-1',marco_nome:'D-2 confirmado',estado:'enviada',acessos:1,decisao:{considerados:[{marco_id:'marco-1'},{marco_id:'marco-2'}]}},
            {marco_id:'marco-2',estado:'encerrada',motivo:'janela_encerrada',acessos:2,decisao:{considerados:[{marco_id:'marco-2'}]}},
            {marco_id:'marco-3',estado:'resultado_indeterminado',acessos:1,decisao:{considerados:[{marco_id:'marco-3'}]}}
          ]};
        }
        model.magikaMarcoResult=resultado;
        onModelChange(model);
      }
    };
  });
  await page.addScriptTag({content:srcDoc.js});
  await page.evaluate(()=>go('settings-notifications'));
  const section=page.locator('.marco-section');
  await expect(section.getByText('Horários de envio')).toBeVisible();
  await expect(section.getByText('D-2 sintético')).toHaveCount(0);
  await section.getByRole('button',{name:'Consultar horários'}).click();
  await expect(section.getByLabel('Horário padrão')).toHaveValue('08:00');
  await expect(section.getByLabel('Aplicar janela de envio')).toBeChecked();
  await section.getByRole('button',{name:'Simular programação'}).click();
  await expect(section.getByText(/D-2 sintético/)).toBeVisible();
  await expect(section.getByText(/Conflito sem resolução/)).toBeVisible();
  await expect(section.getByText(/Mensagem personalizada/)).toBeVisible();
  await section.getByRole('button',{name:'Consultar operação'}).click();
  await expect(section.getByText('Geração por marcos ativa')).toBeVisible();
  await expect(section.getByText(/Conflito resolvido/)).toBeVisible();
  await expect(section.getByText(/Encerrada sem envio.*Janela encerrada/)).toBeVisible();
  await expect(section.getByText(/Resultado indeterminado/)).toBeVisible();
  await expect(section.getByText('D-2 sintético')).toBeVisible();
});
