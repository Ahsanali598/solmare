package com.solmare.tasks;

import com.solmare.common.web.NotFoundException;
import java.time.Clock;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;

/** A shared list for the day. Every role may read, add and tick off tasks. */
@Service
public class TaskService {
    private final JdbcClient db;
    private final Clock clock;

    TaskService(JdbcClient db, Clock clock) {
        this.db = db;
        this.clock = clock;
    }

    /** Today's tasks, plus anything unfinished from earlier days. */
    public List<Task> today() {
        return db.sql("""
                select id, title, detail, due_time as due, urgent, done from tasks
                where due_date = :today or (due_date < :today and not done) order by due_date, due_time, title""")
                .param("today", LocalDate.now(clock)).query(Task.class).list();
    }

    Task add(TaskController.Input in) {
        var task = new Task(UUID.randomUUID(), in.title().strip(), in.detail().strip(), in.due(), in.urgent(), false);
        db.sql("insert into tasks (id, title, detail, due_date, due_time, urgent) values (:id, :title, :detail, :date, :due, :urgent)")
                .param("id", task.id()).param("title", task.title()).param("detail", task.detail()).param("date", LocalDate.now(clock)).param("due", task.due()).param("urgent", task.urgent()).update();
        return task;
    }

    void setDone(UUID id, boolean done) {
        if (db.sql("update tasks set done = :done where id = :id").param("done", done).param("id", id).update() == 0) throw new NotFoundException();
    }
}
