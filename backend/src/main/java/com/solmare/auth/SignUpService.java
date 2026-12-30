package com.solmare.auth;

import com.solmare.audit.AuditLog;
import com.solmare.common.security.Hashes;
import com.solmare.common.web.RuleException;
import com.solmare.notifications.EmailSender;
import com.solmare.staff.StaffRepository;
import java.security.SecureRandom;
import java.util.Locale;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.mail.MailAuthenticationException;
import org.springframework.mail.MailException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Asking for an account: prove the email with a code, then wait for an admin.
 * The name and password come with the code, so nobody else can choose them for that email.
 */
@Service
class SignUpService {
    static final int CODES_PER_EMAIL = 3;
    static final int CODES_PER_CLIENT = 10;
    /** Free email accounts may send only a few hundred messages a day. */
    static final int CODES_PER_DAY = 100;
    static final int TRIES_PER_CODE = 5;
    private static final Logger log = LoggerFactory.getLogger(SignUpService.class);

    private record Code(long id, String codeHash) {}

    private final JdbcClient db;
    private final StaffRepository staff;
    private final PasswordEncoder passwords;
    private final EmailSender email;
    private final AuditLog audit;
    private final TransactionTemplate transaction;
    private final SecureRandom random = new SecureRandom();

    SignUpService(JdbcClient db, StaffRepository staff, PasswordEncoder passwords, EmailSender email, AuditLog audit, TransactionTemplate transaction) {
        this.db = db;
        this.staff = staff;
        this.passwords = passwords;
        this.email = email;
        this.audit = audit;
        this.transaction = transaction;
    }

    boolean isAvailable() {
        return email.isReady();
    }

    /** Answers the same whether or not the email already has an account. Only the inbox shows the difference. */
    void sendCode(String address, String client) {
        if (!isAvailable()) throw new RuleException("New accounts can’t be made here yet. Ask an admin for one.");
        String to = address.strip();
        String emailKey = key(to);
        String clientKey = Hashes.sha256("sign-up-client:" + client);
        db.sql("delete from sign_up_codes where created_at < now() - interval '1 day'").update();
        if (sent("email_key = :key and created_at > now() - interval '15 minutes'", emailKey) >= CODES_PER_EMAIL
                || sent("client_key = :key and created_at > now() - interval '15 minutes'", clientKey) >= CODES_PER_CLIENT
                || sent(":key <> ''", "all") >= CODES_PER_DAY) throw new SignInService.TooManyAttempts();

        String code = "%06d".formatted(random.nextInt(1_000_000));
        db.sql("insert into sign_up_codes (email_key, client_key, code_hash) values (:email, :client, :code)")
                .param("email", emailKey).param("client", clientKey).param("code", passwords.encode(code)).update();
        try {
            if (staff.emailExists(to)) email.send(to, "You already have a Solmare account",
                    "Someone asked for a Solmare account with this email, but it already has one.\n\nSign in, or ask an admin for a new password link. If it wasn’t you, ignore this message.");
            else email.send(to, code + " is your Solmare code",
                    "Your code is " + code + "\n\nIt works for 15 minutes. Never share it.\nIf you didn’t ask for an account, ignore this message.");
        } catch (MailAuthenticationException e) {
            log.error("The email account refused MAIL_USER and MAIL_PASSWORD");
            throw new RuleException("Our email isn’t working right now. Ask an admin for an account.");
        } catch (MailException e) {
            // The message can name the address, so log only the type.
            log.error("Email not sent: {}", e.getClass().getSimpleName());
            throw new RuleException("email", "We couldn’t send the email. Check the address and try again.");
        }
    }

    /** Not one transaction: a wrong try must stay counted. */
    void confirm(String address, String code, String name, String password) {
        SignInService.requireGoodPassword(password);
        String emailKey = key(address);
        var found = db.sql("""
                update sign_up_codes set tries = tries + 1
                where tries < :most and id = (select id from sign_up_codes where email_key = :email and created_at > now() - interval '15 minutes' order by id desc limit 1)
                returning id, code_hash""").param("most", TRIES_PER_CODE).param("email", emailKey).query(Code.class).optional();
        if (found.isEmpty() || !passwords.matches(code.strip(), found.get().codeHash()) || staff.emailExists(address.strip()))
            throw new RuleException("code", "This code is wrong or too old. Check it, or ask for a new one.");
        transaction.executeWithoutResult(status -> {
            // Only one request can use the code.
            if (db.sql("delete from sign_up_codes where id = :id").param("id", found.get().id()).update() == 0)
                throw new RuleException("code", "This code was already used.");
            var id = UUID.randomUUID();
            staff.addRequest(id, name.strip(), address.strip(), passwords.encode(password));
            audit.recordFor(id, "Asked for an account", "Staff account " + name.strip(), "");
        });
    }

    private static String key(String address) {
        return Hashes.sha256("sign-up:" + address.strip().toLowerCase(Locale.ROOT));
    }

    /** The condition is one of the fixed texts above, never input. */
    private int sent(String condition, String key) {
        return db.sql("select count(*) from sign_up_codes where " + condition).param("key", key).query(Integer.class).single();
    }
}
