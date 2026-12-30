package com.solmare.crm;

import com.solmare.audit.AuditLog;
import com.solmare.flags.FeatureFlags;
import com.solmare.staff.StaffPolicy;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;

/** Sends contacts that changed since they were last accepted. Failures are logged and tried again next time. */
@Service
class CrmSync {
    record Entry(String id, OffsetDateTime at, String contactName, String result, String detail) {}

    private final JdbcClient db;
    private final CrmClient crm;
    private final StaffPolicy policy;
    private final FeatureFlags flags;
    private final AuditLog audit;

    CrmSync(JdbcClient db, CrmClient crm, StaffPolicy policy, FeatureFlags flags, AuditLog audit) {
        this.db = db;
        this.crm = crm;
        this.policy = policy;
        this.flags = flags;
        this.audit = audit;
    }

    List<Entry> log() {
        policy.requireAdmin();
        flags.require(FeatureFlags.CRM);
        return db.sql("select l.id::text as id, l.at, c.name as contact_name, l.result, l.detail from crm_sync_log l join contacts c on c.id = l.contact_id order by l.id desc limit 100")
                .query(Entry.class).list();
    }

    /** Not one transaction, so a slow CRM would not hold the database. */
    List<Entry> sync() {
        policy.requireAdmin();
        flags.require(FeatureFlags.CRM);
        var waiting = db.sql("""
                select id, name, email, phone, country from contacts c
                where not exists (select 1 from crm_sync_log l where l.contact_id = c.id and l.result = 'SYNCED' and l.at >= c.updated_at) order by name""")
                .query(CrmClient.CrmContact.class).list();
        int failed = 0;
        for (var contact : waiting) {
            try {
                crm.push(contact);
                write(contact.id(), "SYNCED", "Details sent");
            } catch (CrmClient.CrmUnavailable e) {
                failed++;
                write(contact.id(), "FAILED", "The CRM did not answer. It will be tried again at the next sync.");
            }
        }
        audit.record("Ran CRM sync", "CRM", (waiting.size() - failed) + " sent, " + failed + " failed");
        return log();
    }

    private void write(UUID contactId, String result, String detail) {
        db.sql("insert into crm_sync_log (contact_id, result, detail) values (:contact, :result, :detail)")
                .param("contact", contactId).param("result", result).param("detail", detail).update();
    }
}
