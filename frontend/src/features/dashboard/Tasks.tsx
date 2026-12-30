import { Check } from 'lucide-react';
import type { Task } from '../../api/types';
import { Photo } from '../../components/Photo';
import styles from './Tasks.module.css';

interface Props { tasks: Task[]; onToggle: (id: string, done: boolean) => void }

export function Tasks({ tasks, onToggle }: Props) {
  const left = tasks.filter((t) => !t.done).length;
  return (
    <section className={styles.section} aria-labelledby="tasks-title">
      <div>
        <h2 id="tasks-title">To do before evening</h2>
        <p className={styles.lead} role="status">
          {tasks.length === 0 ? 'No tasks for today.' : left === 0 ? 'Everything is done. Well looked after.' : `${left} of ${tasks.length} still to do.`}
        </p>
        <TaskList tasks={tasks} onToggle={onToggle} />
      </div>
      <div className={styles.photo}><Photo name="tuscan-dusk" alt="A farmhouse among cypress trees at dusk" sizes="(min-width: 1000px) 36vw, 100vw" /></div>
    </section>
  );
}

export function TaskList({ tasks, onToggle }: Props) {
  return (
    <ul className={styles.list}>
      {tasks.map((task) => (
        <li key={task.id}>
          <label className={styles.task} data-done={task.done}>
            <input type="checkbox" checked={task.done} onChange={(e) => onToggle(task.id, e.target.checked)} />
            <span className={styles.box} aria-hidden="true"><Check size={16} strokeWidth={2.5} /></span>
            <span className={styles.words}><span className={styles.title}>{task.title}</span><span className={styles.detail}>{task.detail}</span></span>
            <span className={styles.due}>{task.urgent && !task.done && <em>Urgent</em>}<time>{task.due}</time></span>
          </label>
        </li>
      ))}
    </ul>
  );
}
