package com.solmare.crm;

import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/admin/crm")
class CrmController {
    private final CrmSync sync;

    CrmController(CrmSync sync) {
        this.sync = sync;
    }

    @GetMapping
    List<CrmSync.Entry> log() {
        return sync.log();
    }

    @PostMapping
    List<CrmSync.Entry> sync() {
        return sync.sync();
    }
}
