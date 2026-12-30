package com.solmare.staff;

import com.solmare.audit.AuditLog;
import com.solmare.common.Text.Changes;
import com.solmare.common.security.Hashes;
import com.solmare.common.web.NotFoundException;
import com.solmare.common.web.RuleException;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
class StaffService {
    private final StaffRepository staff;
    private final StaffPolicy policy;
    private final AuditLog audit;
    private final SecureRandom random = new SecureRandom();

    StaffService(StaffRepository staff, StaffPolicy policy, AuditLog audit) {
        this.staff = staff;
        this.policy = policy;
        this.audit = audit;
    }

    List<StaffAccount> list() {
        policy.requireAdmin();
        return staff.findAll();
    }

    List<StaffController.Concierge> concierges() {
        return staff.findConcierges();
    }

    @Transactional
    StaffAccount save(UUID id, StaffController.Input input) {
        policy.requireAdmin();
        var before = id == null ? null : staff.find(id).orElseThrow(NotFoundException::new);
        var changed = new StaffAccount(id == null ? UUID.randomUUID() : id, input.name().strip(), input.email().strip(), input.role(), input.active(), null, false);
        if (staff.emailTaken(changed.email(), changed.id())) throw new RuleException("email", "Another account already uses this email.");
        policy.requireKeepsOwnAccess(changed);
        staff.save(changed);
        audit.record(before == null ? "Created" : "Updated", "Staff account " + changed.name(), before == null ? changed.role().name().toLowerCase()
                : new Changes().add("Name", before.name(), changed.name()).add("Email", before.email(), changed.email())
                        .add("Role", before.role(), changed.role()).add("Active", before.active(), changed.active()).toString());
        return staff.find(changed.id()).orElseThrow();
    }

    /** Makes a one-time code for setting a password. The admin passes it on, and never learns the password. */
    @Transactional
    String passwordLink(UUID id) {
        policy.requireAdmin();
        var account = staff.find(id).orElseThrow(NotFoundException::new);
        byte[] bytes = new byte[32];
        random.nextBytes(bytes);
        String token = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        staff.savePasswordLink(id, Hashes.sha256(token));
        audit.record("Made a password link", "Staff account " + account.name());
        return token;
    }
}
