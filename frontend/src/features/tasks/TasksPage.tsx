import { useCallback, useState } from 'react';
import { api } from '../../api';
import { useToast } from '../../components/Toast';
import { Button, CheckField, Dialog, LoadError, Loading, PageHead, TextField, ui } from '../../components/ui';
import { useForm } from '../../components/useForm';
import { useLoad } from '../../components/useLoad';
import { TaskList } from '../dashboard/Tasks';

export function TasksPage() {
  const tasks = useLoad(useCallback(() => api.getTasks(), []));
  const { say, fail } = useToast();
  const [adding, setAdding] = useState(false);
  const close = useCallback(() => setAdding(false), []);

  async function toggle(id: string, done: boolean) {
    const mark = (value: boolean) => tasks.setData((list) => list && list.map((t) => (t.id === id ? { ...t, done: value } : t)));
    mark(done);
    try { await api.setTaskDone(id, done); } catch (error) { mark(!done); fail(error); }
  }

  const left = tasks.data?.filter((t) => !t.done).length;
  return (
    <>
      <PageHead title="Tasks" lead={tasks.data && (tasks.data.length === 0 ? 'No tasks for today.' : left === 0 ? 'Everything is done.' : `${left} still to do today.`)}>
        <Button tone="primary" onClick={() => setAdding(true)}>Add task</Button>
      </PageHead>
      {tasks.failed ? <LoadError what="the tasks" onRetry={tasks.reload} /> : !tasks.data ? <Loading what="tasks" />
        : <div style={{ maxWidth: 860 }}><TaskList tasks={tasks.data} onToggle={toggle} /></div>}
      <Dialog title="Add task" open={adding} onClose={close}>
        <TaskForm onDone={() => { close(); say('Task added'); tasks.reload(); }} />
      </Dialog>
    </>
  );
}

function TaskForm({ onDone }: { onDone: () => void }) {
  const { values, errors, busy, set, submit, form } = useForm({ title: '', detail: '', due: '17:00', urgent: false },
    (v) => ({ title: !v.title.trim() && 'Describe the task.', due: !v.due && 'Enter a time.' }),
    async (v) => { await api.addTask({ ...v, title: v.title.trim(), detail: v.detail.trim() }); onDone(); });
  return (
    <form ref={form} onSubmit={submit} noValidate>
      {errors.form && <p className={ui.formError} role="alert" tabIndex={-1}>{errors.form}</p>}
      <TextField label="Task" value={values.title} onChange={set('title')} error={errors.title} maxLength={120} />
      <TextField label="Villa or place" value={values.detail} onChange={set('detail')} maxLength={80} />
      <TextField label="Due today at" type="time" value={values.due} onChange={set('due')} error={errors.due} />
      <CheckField label="Urgent" checked={values.urgent} onChange={set('urgent')} />
      <div className={ui.dialogActions}><Button tone="primary" type="submit" disabled={busy}>Add task</Button></div>
    </form>
  );
}
