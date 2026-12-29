import { useState } from 'preact/hooks';
import { Head, Icon, Modal, toast } from '../components/ui';
import { instrument } from '../core/instruments';
import { pickFile } from '../core/platform';
import { addUser, peekUser, removeUser, renameUser, restore, userId, userName, users, useUser, type User } from '../core/store';
import { Face } from './Home';
import { tr } from '../i18n';

/** Usuarios del equipo, cada quien con sus avances. */
export function Users() {
  const [name, setName] = useState<User | null>(null), [del, setDel] = useState<User | null>(null), [text, setText] = useState('');
  const enter = (id: string) => { useUser(id); location.hash = '#/'; };
  async function bring() {
    const f = await pickFile('.json,application/json');
    if (!f) return;
    try { await restore(await f.text(), true); toast(tr`Listo: ${userName()} ya está en este equipo.`); location.hash = '#/'; } catch (e) { toast((e as Error).message); }
  }
  return <div class="view" style="max-width:860px"><Head title={tr('Usuarios')} back="#/">{tr('Cada quien guarda sus lecciones, tests de nivel, tomas, grabaciones y ajustes. Las partituras son de todos los que usan este equipo.')}</Head>
    <div class="stack lg"><div class="list">{users.value.map((u) => {
      const { settings: s, progress: p } = peekUser(u.id), on = u.id === userId.value, min = Math.round(Object.values(p.days).reduce((a, d) => a + Object.values(d).reduce((x, y) => x + y, 0), 0) / 60), n = Object.keys(p.lessons).length;
      return <div class="item" style="flex-wrap:wrap" aria-current={on ? 'true' : undefined}><Face name={u.name} big /><div class="t" style="min-width:150px"><b class="big">{userName(u)}{on && <span class="dim">{tr(' (en uso)')}</span>}</b><span>{instrument(s.instrument).name}{tr`. ${n === 1 ? tr('1 lección') : tr`${n} lecciones`}, ${min} minutos de práctica`}</span></div>
        <div class="row tight" style="margin-left:auto;flex-wrap:nowrap">{!on && <button class="btn main" onClick={() => enter(u.id)}>{tr('Entrar')}</button>}
        <button class="btn icon ghost" aria-label={tr`Cambiar el nombre de ${userName(u)}`} onClick={() => { setText(u.name); setName(u); }}><Icon n="editar" /></button>{users.value.length > 1 && <button class="btn icon ghost" aria-label={tr`Borrar a ${userName(u)}`} onClick={() => setDel(u)}><Icon n="borrar" /></button>}</div></div>;
    })}</div>
      <div class="row"><button class="btn main" onClick={() => { addUser(); location.hash = '#/'; }}><Icon n="mas" />{tr('Agregar un usuario')}</button><button class="btn" onClick={bring}><Icon n="abrir" />{tr('Traer uno desde una copia')}</button></div>
      <p class="sm dim">{tr('Todo queda en este equipo, sin cuentas ni internet. Para pasar tus avances del teléfono al computador, guarda una copia en Ajustes y tráela aquí.')}</p></div>
    {name && <Modal title={tr('Cambiar el nombre')} onClose={() => setName(null)}><form class="stack" onSubmit={(e) => { e.preventDefault(); renameUser(name.id, text.trim()); setName(null); }}><input type="text" maxLength={24} aria-label={tr('Nombre')} value={text} onInput={(e) => setText(e.currentTarget.value)} /><div class="row end"><button class="btn main">{tr('Guardar')}</button></div></form></Modal>}
    {del && <Modal title={tr`Borrar a ${userName(del)}`} onClose={() => setDel(null)}><p>{tr('Se borrarán sus lecciones, tests de nivel, tomas, grabaciones y ajustes. Las partituras se conservan. No se puede deshacer.')}</p><div class="row end"><button class="btn" onClick={() => setDel(null)}>{tr('Conservar')}</button><button class="btn danger" onClick={() => { void removeUser(del.id); setDel(null); }}>{tr('Borrar')}</button></div></Modal>}
  </div>;
}
