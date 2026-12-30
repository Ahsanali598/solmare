package com.solmare.flags;

import com.solmare.audit.AuditLog;
import com.solmare.common.web.NotFoundException;
import com.solmare.common.web.RuleException;
import com.solmare.staff.StaffPolicy;
import java.util.List;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class FeatureFlags {
    public static final String TRANSFERS = "transfers";
    public static final String PAYMENTS = "payments";
    public static final String CRM = "crm-sync";

    public record Flag(String key, String name, String description, boolean on) {}

    private final JdbcClient db;
    private final StaffPolicy policy;
    private final AuditLog audit;

    FeatureFlags(JdbcClient db, StaffPolicy policy, AuditLog audit) {
        this.db = db;
        this.policy = policy;
        this.audit = audit;
    }

    List<Flag> list() {
        return db.sql("select key, name, description, is_on as \"on\" from feature_flags order by position").query(Flag.class).list();
    }

    /** Stops work on a feature an admin has turned off. */
    public void require(String key) {
        boolean on = db.sql("select is_on from feature_flags where key = :key").param("key", key).query(Boolean.class).single();
        if (!on) throw new RuleException("This feature is turned off.");
    }

    @Transactional
    List<Flag> set(String key, boolean on) {
        policy.requireAdmin();
        String name = db.sql("update feature_flags set is_on = :on where key = :key returning name").param("on", on).param("key", key)
                .query(String.class).optional().orElseThrow(NotFoundException::new);
        audit.record(on ? "Turned on" : "Turned off", "Feature: " + name);
        return list();
    }
}
