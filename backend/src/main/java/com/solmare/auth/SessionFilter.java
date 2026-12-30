package com.solmare.auth;

import com.solmare.staff.StaffMember;
import com.solmare.staff.StaffRepository;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Optional;
import java.util.UUID;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.AuthorityUtils;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * The session holds only a staff id. The person is read from the database on every request,
 * so a changed role or a closed account takes effect at once.
 */
class SessionFilter extends OncePerRequestFilter {
    static final String STAFF_ID = "staffId";
    private static final Duration LONGEST_SESSION = Duration.ofHours(12);
    private final StaffRepository staff;

    SessionFilter(StaffRepository staff) {
        this.staff = staff;
    }

    /** A fresh session every time, so an id planted before sign-in is worthless. */
    static void start(HttpServletRequest request, StaffMember person) {
        var old = request.getSession(false);
        if (old != null) old.invalidate();
        request.getSession(true).setAttribute(STAFF_ID, person.id().toString());
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain) throws ServletException, IOException {
        var session = request.getSession(false);
        if (session != null && session.getAttribute(STAFF_ID) instanceof String id) {
            var started = Instant.ofEpochMilli(session.getCreationTime());
            var person = started.isBefore(Instant.now().minus(LONGEST_SESSION)) ? Optional.<StaffMember>empty()
                    : staff.findForSession(UUID.fromString(id), started.atOffset(ZoneOffset.UTC));
            if (person.isEmpty()) session.invalidate();
            else {
                var context = SecurityContextHolder.createEmptyContext();
                context.setAuthentication(UsernamePasswordAuthenticationToken.authenticated(person.get(), null,
                        AuthorityUtils.createAuthorityList("ROLE_" + person.get().role())));
                SecurityContextHolder.setContext(context);
            }
        }
        chain.doFilter(request, response);
    }
}
