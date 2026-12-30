package com.solmare.crm;

import org.springframework.stereotype.Component;

/** Accepts everything and sends nothing. */
@Component
class MockCrmClient implements CrmClient {
    @Override
    public void push(CrmContact contact) {}
}
