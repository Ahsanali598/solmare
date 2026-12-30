package com.solmare.finance;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.UUID;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
class FinanceController {
    record RuleInput(
            @NotBlank(message = "Enter a name guests will understand.") @Size(max = 60, message = "Use up to 60 characters.") String name,
            @NotNull(message = "Choose how it is charged.") FeeKind kind,
            @Min(value = 1, message = "Enter an amount above zero.") @Max(value = 10_000_000, message = "Enter up to €100,000.") long amount,
            boolean active) {}

    record PaymentInput(@NotNull UUID tripId, long cents, @NotNull PaymentGateway.TestOutcome outcome) {}

    private final FeeRules rules;
    private final PaymentService payments;

    FinanceController(FeeRules rules, PaymentService payments) {
        this.rules = rules;
        this.payments = payments;
    }

    @GetMapping("/api/fee-rules")
    List<FeeRule> rules() {
        return rules.list();
    }

    @PostMapping("/api/fee-rules")
    FeeRule createRule(@Valid @RequestBody RuleInput input) {
        return rules.save(null, input);
    }

    @PutMapping("/api/fee-rules/{id}")
    FeeRule updateRule(@PathVariable UUID id, @Valid @RequestBody RuleInput input) {
        return rules.save(id, input);
    }

    @GetMapping("/api/payments")
    List<Payment> payments(@RequestParam(required = false) UUID tripId) {
        return payments.list(tripId);
    }

    @PostMapping("/api/payments")
    Payment take(@Valid @RequestBody PaymentInput input) {
        return payments.take(input.tripId(), input.cents(), input.outcome());
    }

    @PostMapping("/api/payments/{id}/refund")
    Payment refund(@PathVariable UUID id) {
        return payments.refund(id);
    }
}
