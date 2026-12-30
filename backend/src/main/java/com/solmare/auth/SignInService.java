package com.solmare.auth;

import com.solmare.audit.AuditLog;
import com.solmare.common.security.Hashes;
import com.solmare.common.web.RuleException;
import com.solmare.staff.StaffMember;
import com.solmare.staff.StaffRepository;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.Optional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
class SignInService {
    static final int ACCOUNT_LIMIT = 5;
    static final int CLIENT_LIMIT = 30;
    private static final Logger log = LoggerFactory.getLogger(SignInService.class);

    static class TooManyAttempts extends RuntimeException {}

    private final JdbcClient db;
    private final StaffRepository staff;
    private final PasswordEncoder passwords;
    private final AuditLog audit;
    private final boolean approvalNeeded;
    /** Compared when the email is unknown, so both cases take the same time and reveal nothing. */
    private final String decoy;

    SignInService(JdbcClient db, StaffRepository staff, PasswordEncoder passwords, AuditLog audit, @Value("${solmare.sample-data}") String sampleData) {
        this.db = db;
        this.staff = staff;
        this.passwords = passwords;
        this.audit = audit;
        approvalNeeded = !sampleData.equals("daily");
        decoy = passwords.encode("no account has this password");
    }

    /** Not a transaction: a failed attempt must stay recorded. */
    Optional<StaffMember> signIn(String email, String password, String client) {
        String account = Hashes.sha256("account:" + email.strip().toLowerCase(Locale.ROOT));
        String address = Hashes.sha256("client:" + client);
        if (attempts("account_key", account) >= ACCOUNT_LIMIT || attempts("client_key", address) >= CLIENT_LIMIT) throw new TooManyAttempts();
        // Counted before the password is checked, so many requests at once cannot slip past the limit.
        db.sql("insert into sign_in_attempts (account_key, client_key) values (:account, :client)").param("account", account).param("client", address).update();
        if (attempts("account_key", account) > ACCOUNT_LIMIT) throw new TooManyAttempts();

        var found = staff.findCredentials(email.strip());
        boolean correct = fits(password) && passwords.matches(password, found.map(StaffRepository.Credentials::passwordHash).orElse(decoy));
        if (found.isEmpty() || !correct) {
            log.warn("Sign-in failed");
            return Optional.empty();
        }
        db.sql("delete from sign_in_attempts where account_key = :account or at < now() - interval '1 day'").param("account", account).update();
        var person = found.get();
        // Told only to someone who knows the password.
        if (person.awaitingApproval() && !approvalNeeded) staff.approve(person.id());
        else if (person.awaitingApproval()) throw new RuleException("Your account is waiting for an admin to approve it. Try again later.");
        staff.recordSignIn(person.id());
        audit.recordFor(person.id(), "Signed in", "Staff account " + person.name(), "");
        return Optional.of(new StaffMember(person.id(), person.name(), person.email(), person.role()));
    }

    @Transactional
    void setPassword(String token, String password) {
        requireGoodPassword(password);
        var id = staff.usePasswordLink(Hashes.sha256(token)).orElseThrow(() -> new RuleException("This link has expired or was already used. Ask an admin for a new one."));
        staff.setPassword(id, passwords.encode(password));
        audit.recordFor(id, "Set a new password", "Own account", "");
    }

    static void requireGoodPassword(String password) {
        if (password.length() < 12) throw new RuleException("password", "Use at least 12 characters.");
        if (!fits(password)) throw new RuleException("password", "Use a shorter password, up to 72 characters.");
    }

    /** BCrypt reads only the first 72 bytes. */
    private static boolean fits(String password) {
        return password.getBytes(StandardCharsets.UTF_8).length <= 72;
    }

    /** The column name is one of two constants above, never input. */
    private int attempts(String column, String key) {
        return db.sql("select count(*) from sign_in_attempts where " + column + " = :key and at > now() - interval '15 minutes'")
                .param("key", key).query(Integer.class).single();
    }
}
