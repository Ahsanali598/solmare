package com.solmare.finance;

import com.solmare.audit.AuditLog;
import com.solmare.common.Text;
import com.solmare.common.web.NotFoundException;
import com.solmare.common.web.RuleException;
import com.solmare.staff.StaffPolicy;
import java.util.List;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class FeeRules {
    private final JdbcClient db;
    private final StaffPolicy policy;
    private final AuditLog audit;

    FeeRules(JdbcClient db, StaffPolicy policy, AuditLog audit) {
        this.db = db;
        this.policy = policy;
        this.audit = audit;
    }

    /** For calculating a price, which every role needs. */
    public List<FeeRule> all() {
        return db.sql("select id, name, kind, amount, active from fee_rules order by active desc, kind, name").query(FeeRule.class).list();
    }

    List<FeeRule> list() {
        policy.requireOffice();
        return all();
    }

    @Transactional
    FeeRule save(UUID id, FinanceController.RuleInput in) {
        policy.requireAdmin();
        if (in.kind() == FeeKind.PERCENT && in.amount() > 10_000) throw new RuleException("amount", "A percentage can’t be more than 100.");
        var before = id == null ? null : all().stream().filter(r -> r.id().equals(id)).findFirst().orElseThrow(NotFoundException::new);
        var rule = new FeeRule(id == null ? UUID.randomUUID() : id, in.name().strip(), in.kind(), in.amount(), in.active());
        insert(rule);
        audit.record(before == null ? "Created" : "Updated", "Fee rule: " + rule.name(), before == null ? shown(rule) : new Text.Changes()
                .add("Name", before.name(), rule.name()).add("Amount", shown(before), shown(rule)).add("Active", before.active() ? "yes" : "no", rule.active() ? "yes" : "no").toString());
        return rule;
    }

    public void insert(FeeRule r) {
        db.sql("""
                insert into fee_rules values (:id, :name, :kind, :amount, :active)
                on conflict (id) do update set name = excluded.name, kind = excluded.kind, amount = excluded.amount, active = excluded.active""")
                .param("id", r.id()).param("name", r.name()).param("kind", r.kind().name()).param("amount", r.amount()).param("active", r.active()).update();
    }

    private static String shown(FeeRule rule) {
        return rule.kind() == FeeKind.PERCENT ? rule.amount() / 100.0 + "%" : Text.euros(rule.amount()) + " " + rule.kind().name().toLowerCase().replace('_', ' ');
    }
}
