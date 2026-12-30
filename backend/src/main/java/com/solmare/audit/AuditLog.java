package com.solmare.audit;

import com.solmare.staff.CurrentStaff;
import com.solmare.staff.StaffPolicy;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;

/** Who did what, and when. The database refuses to change or delete entries. */
@Service
public class AuditLog {
    public record Entry(String id, OffsetDateTime at, String who, String action, String subject, String detail) {}

    private final JdbcClient db;
    private final CurrentStaff current;
    private final StaffPolicy policy;

    AuditLog(JdbcClient db, CurrentStaff current, StaffPolicy policy) {
        this.db = db;
        this.current = current;
        this.policy = policy;
    }

    public void record(String action, String subject) {
        record(action, subject, "");
    }

    /** Runs in the caller's transaction, so a change and its entry are saved together or not at all. */
    public void record(String action, String subject, String detail) {
        recordFor(current.get().id(), action, subject, detail);
    }

    public void recordFor(UUID staffId, String action, String subject, String detail) {
        db.sql("insert into audit_log (staff_id, action, subject, detail) values (:staff, :action, :subject, :detail)")
                .param("staff", staffId).param("action", action).param("subject", subject).param("detail", detail).update();
    }

    List<Entry> search(String words) {
        policy.requireAdmin();
        return db.sql("""
                select a.id::text as id, a.at, coalesce(s.name, 'System') as who, a.action, a.subject, a.detail
                from audit_log a left join staff s on s.id = a.staff_id
                where position(lower(:words) in lower(concat_ws(' ', s.name, a.action, a.subject, a.detail))) > 0
                order by a.id desc limit 200""")
                .param("words", words.strip()).query(Entry.class).list();
    }
}
