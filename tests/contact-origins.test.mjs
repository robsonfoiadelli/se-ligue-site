import test from 'node:test';
import assert from 'node:assert/strict';
import {contactOriginLabel,contactOriginGroups} from '../server/contact-origins.mjs';
test('origens agrupadas por projeto e ano preservam fontes técnicas',()=>{
 for(const s of ['wp_df2026_formandos','wp_jet_cct_formatura_2026','alunos_formatura_2026','wp_df2026_autorizacoes','autorizacoes_formatura_2026']) assert.equal(contactOriginLabel('WordPress · '+s),'Formaturas 2026');
 assert.equal(contactOriginLabel('WordPress · autorizacoes_formatura_2025'),'Formaturas 2025');
 assert.equal(contactOriginLabel('WordPress · visitantes_fejef_2025'),'FEJEF 2025');
 assert.equal(contactOriginLabel('WordPress · voluntarios_fejef_2025'),'FEJEF 2025');
 assert.equal(contactOriginLabel('WordPress · inscricoes_eja_2026'),'EJA 2026');
 assert.equal(contactOriginLabel('WordPress · abaixo_assinado_cannabis'),'Abaixo-assinado · Cannabis');
 assert.equal(contactOriginLabel('WordPress · nova_tabela'),'WordPress · Outras origens');
 const row={origin:'WordPress · alunos_formatura_2026',sources:['WordPress · wp_df2026_formandos','WordPress · visitantes_fejef_2025']};
 const before=JSON.stringify(row);assert.deepEqual(contactOriginGroups(row),['Formaturas 2026','FEJEF 2025']);assert.equal(JSON.stringify(row),before);
});
import {Snapshot} from '../server/store.mjs';
import {dispatch} from '../server/api.mjs';
import '../server/operations.mjs';
test('filtro agrupa fontes antigas e CSV, incluindo origem secundária e anos separados',async()=>{
 const s=new Snapshot();
 for (const [name,origin,sources] of [['A','WordPress · wp_df2026_formandos',[]],['B','WordPress · alunos_formatura_2026',[]],['C','WordPress · visitantes_fejef_2025',['WordPress · autorizacoes_formatura_2026']],['D','WordPress · alunos_formatura_2025',[]]])s.add('contacts',{name,origin,sources:[origin,...sources]});
 const ctx={user:{id:1,role:'admin'},write:false,action:'directory_list'};
 const result=await dispatch('directory_list',s,ctx,{origin:'Formaturas 2026'});
 assert.equal(result.filtered,3);
 assert.deepEqual(result.origins,['FEJEF 2025','Formaturas 2025','Formaturas 2026']);
 const old=await dispatch('directory_list',s,ctx,{origin:'WordPress · alunos_formatura_2026'});assert.equal(old.filtered,1);
 assert.equal(s.all('contacts')[0].origin,'WordPress · wp_df2026_formandos');
});
