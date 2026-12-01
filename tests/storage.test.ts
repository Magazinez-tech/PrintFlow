import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { createStore, del, get, set } from 'idb-keyval';
import { loadProjects, newProject, updateProjects } from '../apps/web/src/lib/projects';
import { readBackup } from '@printflow/shared';

const store = createStore('printflow-studio','projects');
beforeEach(async () => {await set('projects-v2',[],store); await del('projects-v1',store);});
describe('Browser project persistence', () => {
  it('retains a design across database reads and backup round trips', async () => {
    const project = newProject({name:'โปรโมชั่นหน้าร้าน',module:'graphic',width:10,height:12.5});
    project.document.elements.push({id:crypto.randomUUID(),kind:'text',x:10,y:20,width:300,height:60,scaleX:1,scaleY:1,angle:0,fill:'#112233',text:'สวัสดี PrintFlow',fontSize:48});
    await updateProjects(all => [...all,project]);
    const loaded = await loadProjects();
    expect(loaded[0]).toEqual(project);
    expect(loaded[0].unit).toBe('cm');
    expect(readBackup(JSON.parse(JSON.stringify({format:'printflow-project',version:2,project:loaded[0]})))).toEqual(project);
  });
  it('converts projects saved in pixels to centimetres once', async () => {
    const now = new Date().toISOString();
    await del('projects-v2',store);
    await set('projects-v1',[{id:crypto.randomUUID(),name:'งานเดิม',module:'graphic',status:'draft',width:1080,height:1350,createdAt:now,updatedAt:now,document:{version:1,background:'#ffffff',elements:[]}}],store);
    const loaded = await loadProjects();
    expect([loaded[0].width,loaded[0].height,loaded[0].unit]).toEqual([28.58,35.72,'cm']);
    expect(await get('projects-v2',store)).toEqual(loaded);
  });
  it('reads a legacy pixel backup as centimetres', () => {
    const now = new Date().toISOString();
    const project = readBackup({format:'printflow-project',version:1,project:{id:crypto.randomUUID(),name:'สำรองเดิม',module:'graphic',status:'draft',width:1600,height:900,createdAt:now,updatedAt:now,document:{version:1,background:'#ffffff',elements:[]}}});
    expect([project.width,project.height]).toEqual([42.33,23.81]);
  });
  it('merges concurrent creates atomically instead of overwriting another tab', async () => {
    const a = newProject({name:'A',module:'graphic',width:1,height:1});
    const b = newProject({name:'B',module:'graphic',width:1,height:1});
    await Promise.all([updateProjects(all => [...all,a]),updateProjects(all => [...all,b])]);
    expect((await loadProjects()).map(p => p.name).sort()).toEqual(['A','B']);
  });
  it('retains existing data if a save violates the document schema', async () => {
    const project = newProject({name:'Saved',module:'graphic',width:2,height:2});
    await updateProjects(() => [project]);
    await expect(updateProjects(all => all.map(p => ({...p,width:-1})))).rejects.toThrow();
    expect((await loadProjects())[0]).toEqual(project);
  });
  it('does not silently reset malformed stored data', async () => {
    await set('projects-v2',[{id:'damaged'}],store);
    await expect(loadProjects()).rejects.toThrow();
    await expect(updateProjects(() => [])).rejects.toThrow();
  });
});
