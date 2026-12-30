package com.solmare.auth;

import com.solmare.staff.StaffRepository;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.AuthenticationServiceException;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.CsrfConfigurer;
import org.springframework.security.config.annotation.web.configurers.RequestCacheConfigurer;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.AnonymousAuthenticationFilter;
import org.springframework.security.web.authentication.HttpStatusEntryPoint;
import org.springframework.security.web.context.RequestAttributeSecurityContextRepository;

/** Deny by default: an endpoint is private unless it is listed here. No CORS rules exist, so other sites get no access. */
@Configuration
class SecurityConfig {

    @Bean
    SecurityFilterChain apiSecurity(HttpSecurity http, StaffRepository staff) throws Exception {
        return http
                .authorizeHttpRequests(requests -> requests
                        .requestMatchers("/api/health/**").permitAll()
                        .requestMatchers("/api/session").permitAll()
                        .requestMatchers(HttpMethod.POST, "/api/password").permitAll()
                        .requestMatchers("/api/sign-up", "/api/sign-up/confirm").permitAll()
                        // The services check roles too. This is a second lock on the admin area.
                        .requestMatchers("/api/admin/**").hasRole("ADMIN")
                        .anyRequest().authenticated())
                // The browser app copies the CSRF cookie into a header, which other sites cannot do.
                .csrf(CsrfConfigurer::spa)
                .addFilterBefore(new SessionFilter(staff), AnonymousAuthenticationFilter.class)
                .securityContext(context -> context.securityContextRepository(new RequestAttributeSecurityContextRepository()))
                .requestCache(RequestCacheConfigurer::disable)
                .logout(logout -> logout.disable())
                // This is a JSON API, so answer 401 instead of redirecting to a login page.
                .exceptionHandling(errors -> errors
                        .authenticationEntryPoint(new HttpStatusEntryPoint(HttpStatus.UNAUTHORIZED))
                        // Set directly: sendError would go through /error, which is private, and turn into a 401.
                        .accessDeniedHandler((request, response, denied) -> response.setStatus(HttpStatus.FORBIDDEN.value())))
                .headers(headers -> headers
                        .referrerPolicy(referrer -> referrer.policy(org.springframework.security.web.header.writers.ReferrerPolicyHeaderWriter.ReferrerPolicy.NO_REFERRER))
                        .contentSecurityPolicy(csp -> csp
                                .policyDirectives("default-src 'none'; frame-ancestors 'none'")))
                .build();
    }

    @Bean
    PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    /** Sign-in is handled by SignInService. This stops Spring from creating a default account. */
    @Bean
    AuthenticationManager noDefaultAccounts() {
        return authentication -> {
            throw new AuthenticationServiceException("Not used");
        };
    }
}
