package com.solmare.staff;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class StaffRepository {
    public record Credentials(UUID id, String name, String email, Role role, String passwordHash, boolean awaitingApproval) {}

    private static final String ACCOUNT = "select id, name, email, role, active, last_sign_in, awaiting_approval from staff ";
    private final JdbcClient db;

    StaffRepository(JdbcClient db) {
        this.db = db;
    }

    /** Null-safe lookup for a session: only active staff, and only sessions newer than the last password change. */
    public Optional<StaffMember> findForSession(UUID id, OffsetDateTime sessionStart) {
        return db.sql("select id, name, email, role from staff where id = :id and active and sessions_valid_from <= :start")
                .param("id", id).param("start", sessionStart).query(StaffMember.class).optional();
    }

    public Optional<Credentials> findCredentials(String email) {
        return db.sql("select id, name, email, role, password_hash, awaiting_approval from staff where lower(email) = lower(:email) and (active or awaiting_approval) and password_hash is not null")
                .param("email", email).query(Credentials.class).optional();
    }

    public void recordSignIn(UUID id) {
        db.sql("update staff set last_sign_in = now() where id = :id").param("id", id).update();
    }

    public void setPassword(UUID id, String hash) {
        db.sql("update staff set password_hash = :hash, sessions_valid_from = now() where id = :id").param("id", id).param("hash", hash).update();
    }

    List<StaffAccount> findAll() {
        return db.sql(ACCOUNT + "order by awaiting_approval desc, active desc, name").query(StaffAccount.class).list();
    }

    public Optional<StaffAccount> find(UUID id) {
        return db.sql(ACCOUNT + "where id = :id").param("id", id).query(StaffAccount.class).optional();
    }

    List<StaffController.Concierge> findConcierges() {
        return db.sql("select id, name from staff where active and role = 'CONCIERGE' order by name").query(StaffController.Concierge.class).list();
    }

    boolean emailTaken(String email, UUID except) {
        return db.sql("select exists (select 1 from staff where lower(email) = lower(:email) and id <> :except)")
                .param("email", email).param("except", except).query(Boolean.class).single();
    }

    void save(StaffAccount s) {
        db.sql("""
                insert into staff (id, name, email, role, active) values (:id, :name, :email, :role, :active)
                on conflict (id) do update set name = excluded.name, email = excluded.email, role = excluded.role, active = excluded.active,
                    awaiting_approval = staff.awaiting_approval and not excluded.active""")
                .param("id", s.id()).param("name", s.name()).param("email", s.email()).param("role", s.role().name()).param("active", s.active()).update();
    }

    public boolean emailExists(String email) {
        return db.sql("select exists (select 1 from staff where lower(email) = lower(:email))").param("email", email).query(Boolean.class).single();
    }

    /**
     * Someone who proved their email. If they are waiting, they cannot sign in until an admin turns the account on.
     * sessions_valid_from is set early, because the clocks of the app and the database can differ and a new account has no old sessions.
     */
    public void addSignUp(UUID id, String name, String email, String passwordHash, boolean waiting) {
        db.sql("""
                insert into staff (id, name, email, role, password_hash, active, awaiting_approval, last_sign_in, sessions_valid_from)
                values (:id, :name, :email, 'CONCIERGE', :hash, not :waiting, :waiting, case when :waiting then null else now() end, now() - interval '1 hour')""")
                .param("id", id).param("name", name).param("email", email).param("hash", passwordHash).param("waiting", waiting).update();
    }

    /** Lets in someone who proved their email while approval was still needed. */
    public void approve(UUID id) {
        db.sql("update staff set active = true, awaiting_approval = false where id = :id").param("id", id).update();
    }

    void savePasswordLink(UUID staffId, String tokenHash) {
        db.sql("delete from password_links where staff_id = :id or expires_at < now()").param("id", staffId).update();
        db.sql("insert into password_links values (:hash, :id, now() + interval '48 hours')").param("hash", tokenHash).param("id", staffId).update();
    }

    /** Returns whose link it was and removes it, so it works once. */
    public Optional<UUID> usePasswordLink(String tokenHash) {
        return db.sql("delete from password_links where token_hash = :hash and expires_at > now() returning staff_id")
                .param("hash", tokenHash).query(UUID.class).optional();
    }
}
